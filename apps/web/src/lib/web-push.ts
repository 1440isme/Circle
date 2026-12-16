'use client';

import type { DevicePlatform } from '@circle/types';
import { apiRequest } from './api';

const DEVICE_ID_STORAGE_KEY = 'circle_web_push_device_id';
const SW_PATH = '/sw.js';

export type WebPushState =
  | 'unsupported'
  | 'ios-needs-pwa'
  | 'unavailable'
  | 'denied'
  | 'prompt'
  | 'subscribed';

function createSecureRandomSuffix(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint32Array(2);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(36)).join('');
  }
  return Date.now().toString(36);
}

function getOrCreateWebDeviceId(): string {
  if (typeof window === 'undefined') return 'web-ssr';
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `web-${crypto.randomUUID()}`
        : `web-${Date.now()}-${createSecureRandomSuffix()}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `web-ephemeral-${Date.now()}`;
  }
}

function isIosBrowserNotStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return !isStandalone;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function fetchWebPushKey(): Promise<{ enabled: boolean; publicKey: string | null }> {
  try {
    const res = await apiRequest<{ enabled: boolean; publicKey: string | null }>('/devices/web-push-key');
    return {
      enabled: Boolean(res.data?.enabled && res.data?.publicKey),
      publicKey: res.data?.publicKey ?? null,
    };
  } catch {
    return { enabled: false, publicKey: null };
  }
}

export async function getWebPushState(): Promise<WebPushState> {
  if (isIosBrowserNotStandalone()) return 'ios-needs-pwa';
  if (!isWebPushSupported()) return 'unsupported';

  const keyInfo = await fetchWebPushKey();
  if (!keyInfo.enabled) return 'unavailable';

  if (Notification.permission === 'denied') return 'denied';

  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
    if (registration) {
      const existing = await registration.pushManager.getSubscription();
      if (existing) return 'subscribed';
    }
  } catch {
    // Ignore registration lookup failures
  }

  return 'prompt';
}

export async function enableWebPush(): Promise<WebPushState> {
  if (isIosBrowserNotStandalone()) return 'ios-needs-pwa';
  if (!isWebPushSupported()) return 'unsupported';

  const keyInfo = await fetchWebPushKey();
  if (!keyInfo.enabled || !keyInfo.publicKey) return 'unavailable';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return permission === 'denied' ? 'denied' : 'prompt';
  }

  const registration = await navigator.serviceWorker.register(SW_PATH, { scope: '/' });
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey),
    });
  }

  const deviceId = getOrCreateWebDeviceId();
  await apiRequest('/devices/push-token', {
    method: 'POST',
    body: JSON.stringify({
      deviceId,
      platform: 'WEB' as DevicePlatform,
      token: JSON.stringify(subscription.toJSON()),
    }),
  });

  return 'subscribed';
}

export async function disableWebPush(): Promise<WebPushState> {
  if (typeof window === 'undefined') return 'unsupported';
  const deviceId = localStorage.getItem(DEVICE_ID_STORAGE_KEY);

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await subscription.unsubscribe();
      }
    }
  } catch {
    // Best-effort browser unsubscribe
  }

  if (deviceId) {
    try {
      await apiRequest('/devices/push-token', {
        method: 'DELETE',
        body: JSON.stringify({ deviceId }),
      });
    } catch {
      // Best-effort server revoke
    }
  }

  return isWebPushSupported() ? 'prompt' : 'unsupported';
}

export async function revokeWebPushOnLogout(): Promise<void> {
  if (typeof window === 'undefined') return;
  const deviceId = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (!deviceId) return;
  await disableWebPush();
}
