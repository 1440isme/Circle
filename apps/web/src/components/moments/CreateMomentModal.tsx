'use client';

import NextImage from 'next/image';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Camera,
  Video,
  FlipHorizontal,
  Send,
  AlertTriangle,
  CheckSquare,
  RefreshCw,
  MessageCircle,
} from 'lucide-react';
import { useLanguageStore } from '@/stores/language.store';
import { useCircleStore } from '@/stores/circle.store';
import { useMyCirclesQuery } from '@/hooks/use-circle-queries';
import { useCreateMomentMutation } from '@/hooks/use-moment-queries';
import { buildMomentCaption } from '@circle/shared';
import { useUploadMedia } from '@/hooks/use-upload-media';

interface CreateMomentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished?: (momentId: string) => void;
  circleId?: string;
  replyingToAuthor?: string | null;
  onClearReplyingToAuthor?: () => void;
}

type CaptureMode = 'PHOTO' | 'VIDEO';

const MAX_RECORDING_SECONDS = 5;

export const CreateMomentModal: React.FC<CreateMomentModalProps> = ({
  isOpen,
  onClose,
  onPublished,
  circleId,
  replyingToAuthor,
  onClearReplyingToAuthor,
}) => {
  const t = useLanguageStore((s) => s.t);
  const activeCircle = useCircleStore((s) => s.activeCircle);
  const { data: myCircles = [] } = useMyCirclesQuery();
  const createMomentMutation = useCreateMomentMutation();
  const { uploadMedia, isUploading, progress } = useUploadMedia();

  const effectiveCircle =
    myCircles.find((c) => c.id === circleId) || activeCircle;

  // Mode & Capture state
  const [mode, setMode] = useState<CaptureMode>('PHOTO');
  const [capturedMedia, setCapturedMedia] = useState<{
    blob: Blob;
    previewUrl: string;
    type: 'IMAGE' | 'VIDEO';
  } | null>(null);

  // Camera & Stream refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);

  // Camera states
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMirrored, setIsMirrored] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);

  // Video recording timer & photo capture state
  const [isRecording, setIsRecording] = useState(false);
  const [isTakingPhoto, setIsTakingPhoto] = useState(false);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wasOpenRef = useRef(false);

  // Form states
  const [caption, setCaption] = useState('');
  const [selectedCircleIds, setSelectedCircleIds] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCirclePicker, setShowCirclePicker] = useState(false);

  // Geolocation & reverse geocoded address
  const [locationData, setLocationData] = useState<{
    latitude?: number;
    longitude?: number;
    locationName?: string;
    address?: string;
  } | null>(null);

  // Sync selected circles & fetch geolocation only on open transition
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    if (effectiveCircle) {
      setSelectedCircleIds([effectiveCircle.id]);
    } else if (myCircles.length > 0) {
      setSelectedCircleIds(myCircles.map((c) => c.id));
    }
    setCapturedMedia(null);
    setCaption('');
    setErrorMessage(null);
    setCameraError(null);
    setMode('PHOTO');
    setFacingMode('user');
    setIsMirrored(true);
    setShowCirclePicker(false);

    setLocationData(null);

    // Auto capture user's geolocation and reverse geocode via internal 4-tier fallback API
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const coordsFallback = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          try {
            const res = await fetch(`/api/locations/reverse?lat=${lat}&lon=${lng}`);
            if (res.ok) {
              const data = await res.json();
              const locationName = data.name?.trim() || t.moments.capturedLocation;
              const fullAddress = data.address?.trim() || coordsFallback;
              setLocationData({
                latitude: lat,
                longitude: lng,
                locationName,
                address: fullAddress,
              });
            } else {
              setLocationData({
                latitude: lat,
                longitude: lng,
                locationName: t.moments.capturedLocation,
                address: coordsFallback,
              });
            }
          } catch {
            setLocationData({
              latitude: lat,
              longitude: lng,
              locationName: t.moments.capturedLocation,
              address: coordsFallback,
            });
          }
        },
        (err) => {
          console.warn('Geolocation access ignored or denied:', err);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
      );
    }
  }, [isOpen, effectiveCircle, myCircles, t.moments.capturedLocation]);

  // Stop camera tracks helper
  const stopCameraStream = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (canvasStreamRef.current) {
      canvasStreamRef.current.getTracks().forEach((track) => track.stop());
      canvasStreamRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraReady(false);
    setIsTakingPhoto(false);
    setIsRecording(false);
  }, []);

  // Initialize camera stream
  const startCamera = useCallback(async () => {
    stopCameraStream();
    setCameraError(null);
    setIsCameraReady(false);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(t.moments.noCameraFound);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
          setIsCameraReady(true);
        };
      }
    } catch (err: any) {
      console.warn('Camera access error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError(t.moments.cameraPermissionDenied);
      } else {
        setCameraError(t.moments.noCameraFound);
      }
    }
  }, [facingMode, stopCameraStream, t.moments]);

  // Mount/Unmount camera based on modal open and captured status
  useEffect(() => {
    if (isOpen && !capturedMedia) {
      void startCamera();
    } else {
      stopCameraStream();
    }

    return () => {
      stopCameraStream();
      if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    };
  }, [isOpen, capturedMedia, startCamera, stopCameraStream]);

  // Cleanly close modal, release camera and any object URL
  const handleClose = useCallback(() => {
    if (capturedMedia?.previewUrl) {
      URL.revokeObjectURL(capturedMedia.previewUrl);
    }
    stopCameraStream();
    onClose();
  }, [capturedMedia, stopCameraStream, onClose]);

  // Escape key closes modal safely
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  // Toggle Mirroring manually
  const handleToggleMirror = () => {
    setIsMirrored((prev) => !prev);
  };

  // =========================================================================
  // CAPTURE ACTIONS
  // =========================================================================

  // 1. Take Snapshot Photo (Cropped 1:1 Square)
  const handleTakePhoto = () => {
    const video = videoRef.current;
    if (!video || !isCameraReady || isTakingPhoto || isRecording) return;

    setIsTakingPhoto(true);
    try {
      const vw = video.videoWidth || 720;
      const vh = video.videoHeight || 720;
      const size = Math.min(vw, vh);
      const sx = (vw - size) / 2;
      const sy = (vh - size) / 2;

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsTakingPhoto(false);
        return;
      }

      // Flip horizontal if isMirrored
      if (isMirrored) {
        ctx.translate(size, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
      canvas.toBlob(
        (blob) => {
          setIsTakingPhoto(false);
          if (!blob) return;
          const previewUrl = URL.createObjectURL(blob);
          stopCameraStream();
          setCapturedMedia({
            blob,
            previewUrl,
            type: 'IMAGE',
          });
        },
        'image/jpeg',
        0.88,
      );
    } catch {
      setIsTakingPhoto(false);
    }
  };

  // 2. Start Video Recording (Cropped 1:1 Square)
  const handleStartRecording = () => {
    const stream = streamRef.current;
    const video = videoRef.current;
    if (!stream || isRecording) return;

    recordedChunksRef.current = [];
    const mimeType = ['video/mp4;codecs=avc1.42001f', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm']
      .find((candidate) => MediaRecorder.isTypeSupported(candidate));

    try {
      let streamToRecord = stream;

      // Center-crop video stream to 1:1 square canvas stream so recorded video is strictly 1:1 square
      if (video) {
        const vw = video.videoWidth || 720;
        const vh = video.videoHeight || 720;
        const size = Math.min(vw, vh);
        const sx = (vw - size) / 2;
        const sy = (vh - size) / 2;

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        if (ctx && typeof canvas.captureStream === 'function') {
          const fps = 30;
          const canvasStream = canvas.captureStream(fps);
          canvasStreamRef.current = canvasStream;

          const drawLoop = () => {
            if (ctx && video) {
              ctx.save();
              if (isMirrored) {
                ctx.translate(size, 0);
                ctx.scale(-1, 1);
              }
              ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);
              ctx.restore();
            }
            animFrameRef.current = requestAnimationFrame(drawLoop);
          };
          animFrameRef.current = requestAnimationFrame(drawLoop);

          streamToRecord = canvasStream;
        }
      }

      const recorderOptions: MediaRecorderOptions = {
        videoBitsPerSecond: 1000000, // 1 Mbps for ultra-lightweight 5s short video
      };
      if (mimeType) {
        recorderOptions.mimeType = mimeType;
      }

      const recorder = new MediaRecorder(streamToRecord, recorderOptions);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (animFrameRef.current) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }
        if (canvasStreamRef.current) {
          canvasStreamRef.current.getTracks().forEach((track) => track.stop());
          canvasStreamRef.current = null;
        }

        const actualType = recordedChunksRef.current[0]?.type || recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(recordedChunksRef.current, { type: actualType });
        const previewUrl = URL.createObjectURL(blob);
        stopCameraStream();
        setCapturedMedia({
          blob,
          previewUrl,
          type: 'VIDEO',
        });
      };

      recorder.start(100);
      setIsRecording(true);
      recordingTimerRef.current = setTimeout(handleStopRecording, MAX_RECORDING_SECONDS * 1000);
    } catch (e) {
      console.error('Failed to start MediaRecorder:', e);
    }
  };

  // 3. Stop Video Recording
  const handleStopRecording = () => {
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  // 4. Retake (Discard and reopen camera)
  const handleRetake = () => {
    if (capturedMedia?.previewUrl) {
      URL.revokeObjectURL(capturedMedia.previewUrl);
    }
    setCapturedMedia(null);
    setCaption('');
    setErrorMessage(null);
    void startCamera();
  };

  // 5. Flip captured photo horizontally
  const handleFlipPhoto = () => {
    if (!capturedMedia || capturedMedia.type !== 'IMAGE') return;

    const img = new Image();
    img.src = capturedMedia.previewUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (!blob) return;
        URL.revokeObjectURL(capturedMedia.previewUrl);
        setCapturedMedia({
          ...capturedMedia,
          blob,
          previewUrl: URL.createObjectURL(blob),
        });
      }, 'image/jpeg', 0.88);
    };
  };

  // Toggle circle selection
  const handleToggleCircle = (circleId: string) => {
    setSelectedCircleIds((prev) =>
      prev.includes(circleId) ? prev.filter((id) => id !== circleId) : [...prev, circleId],
    );
  };

  const handleSelectAllCircles = () => {
    if (selectedCircleIds.length === myCircles.length) {
      setSelectedCircleIds([]);
    } else {
      setSelectedCircleIds(myCircles.map((c) => c.id));
    }
  };

  // 5. Submit Moment
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedMedia) return;

    if (selectedCircleIds.length === 0) {
      setErrorMessage(t.validation.momentCirclesRequired);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      // 1. Upload media to cloud/storage service
      const extension = capturedMedia.type === 'VIDEO'
        ? (capturedMedia.blob.type.startsWith('video/mp4') ? 'mp4' : 'webm')
        : 'jpg';
      const fileName = `moment_${Date.now()}.${extension}`;

      const uploadRes = await uploadMedia({
        folder: 'moments',
        file: capturedMedia.blob,
        fileName,
      });

      // 2. Submit moment with clean public URL
      const finalCaption = buildMomentCaption(caption, replyingToAuthor, t.moments);

      const publishedMoment = await createMomentMutation.mutateAsync({
        photoUrl: uploadRes.publicUrl,
        mediaType: capturedMedia.type,
        caption: finalCaption,
        circleIds: selectedCircleIds,
        latitude: locationData?.latitude,
        longitude: locationData?.longitude,
        locationName: locationData?.locationName,
        address: locationData?.address,
      });

      if (capturedMedia.previewUrl) {
        URL.revokeObjectURL(capturedMedia.previewUrl);
      }
      stopCameraStream();
      onPublished?.(publishedMoment.id);
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || t.common.unknownError);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.moments?.createTitle || t.moments?.momentWidgetTitle}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      {/* Style for 5s circular video recording progress */}
      <style>{`
        @keyframes momentCircularProgress {
          from { stroke-dashoffset: 238.76; }
          to { stroke-dashoffset: 0; }
        }
      `}</style>

      {/* VIEW 1: CAMERA VIEWFINDER - Seamless Square 1:1 Card, Matching Feed Dimensions */}
      {!capturedMedia ? (
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          style={{ maxWidth: 'min(100%, calc(100vh - 170px))' }}
          className="relative w-full max-w-lg aspect-square bg-black rounded-3xl overflow-hidden shadow-2xl flex flex-col items-center justify-center animate-scale-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Live Camera Video Feed */}
          <video
            ref={videoRef}
            playsInline
            autoPlay
            muted
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              isCameraReady ? 'opacity-100' : 'opacity-0'
            } ${isMirrored ? 'scale-x-[-1]' : ''}`}
          />

          {/* Top Floating Glass Bar: Reply Badge, Mode Switcher & Controls */}
          <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between pointer-events-none">
            {/* Left: Replying Badge if active */}
            <div className="flex items-center min-w-0">
              {replyingToAuthor ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-circle-warning/90 dark:bg-circle-dark-warning/90 border border-circle-warning/50 text-white dark:text-circle-dark-canvas rounded-full text-xs font-semibold backdrop-blur-md shadow-md pointer-events-auto truncate">
                  <MessageCircle className="h-3.5 w-3.5 text-white dark:text-circle-dark-canvas shrink-0" />
                  <span className="truncate">{t.moments.replyToAuthorPrefix.replace('{author}', replyingToAuthor)}</span>
                  {onClearReplyingToAuthor && (
                    <button
                      type="button"
                      onClick={onClearReplyingToAuthor}
                      className="p-0.5 hover:bg-white/20 rounded-full ml-1 transition-colors shrink-0"
                      title={t.moments.cancelReply}
                      aria-label={t.moments.cancelReply}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-9" />
              )}
            </div>

            {/* Center: Mode Switcher Tabs (Hidden during capture or recording) */}
            {!(isRecording || isTakingPhoto) ? (
              <div className="flex items-center gap-1 bg-black/40 backdrop-blur-md p-1 rounded-full border border-white/20 shadow-lg pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setMode('PHOTO')}
                  disabled={isRecording || isTakingPhoto}
                  aria-label={t.moments.modePhoto}
                  title={t.moments.modePhoto}
                  className={`h-8 w-8 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                    mode === 'PHOTO'
                      ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMode('VIDEO')}
                  disabled={isRecording || isTakingPhoto}
                  aria-label={t.moments.modeVideo}
                  title={t.moments.modeVideo}
                  className={`h-8 w-8 rounded-full flex items-center justify-center transition-all active:scale-90 ${
                    mode === 'VIDEO'
                      ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-sm'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Video className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div />
            )}

            {/* Right: Mirror Toggle & Close Buttons (Mirror hidden during capture or recording) */}
            <div className="flex items-center gap-2 pointer-events-auto">
              {isCameraReady && !cameraError && !(isRecording || isTakingPhoto) && (
                <button
                  type="button"
                  onClick={handleToggleMirror}
                  className={`h-9 w-9 rounded-full flex items-center justify-center backdrop-blur-md border border-white/20 transition-all active:scale-95 shadow-md ${
                    isMirrored
                      ? 'bg-circle-primary text-circle-charcoal dark:text-circle-dark-canvas shadow-sm'
                      : 'bg-black/40 text-white hover:bg-black/60'
                  }`}
                  title={t.moments.flipHorizontal}
                  aria-label={t.moments.flipHorizontal}
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>
              )}

              {!(isRecording || isTakingPhoto) && (
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label={t.common.close}
                  title={t.common.close}
                  className="h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-md border border-white/20 transition-all active:scale-95 shadow-md"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Camera Permission / Error Fallback */}
          {cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-black/90 z-20">
              <AlertTriangle className="h-9 w-9 text-circle-warning" />
              <p className="text-xs text-white/90 max-w-xs leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={startCamera}
                className="flex items-center gap-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white px-4 py-2 text-xs font-semibold transition-colors mt-2"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.moments.retryCamera}</span>
              </button>
            </div>
          )}

          {/* Bottom Shutter Controls - Unified: Ring 1 (System Green #10B981) and Ring 2 (White), exactly equal dimensions */}
          {isCameraReady && !cameraError && (
            <div className="absolute bottom-6 inset-x-0 flex items-center justify-center z-20">
              {mode === 'PHOTO' ? (
                <button
                  type="button"
                  onClick={handleTakePhoto}
                  aria-label={t.moments.takePhoto}
                  title={t.moments.takePhoto}
                  className="relative h-20 w-20 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform group cursor-pointer"
                >
                  {/* Outer Ring 1: System Green Ring (identical 80x80 size with 4px border) */}
                  <svg
                    className="absolute inset-0 h-full w-full pointer-events-none"
                    viewBox="0 0 80 80"
                  >
                    <circle
                      cx="40"
                      cy="40"
                      r="38"
                      fill="none"
                      stroke="var(--circle-primary, currentColor)"
                      strokeWidth="4"
                      className="text-circle-primary dark:text-circle-dark-primary stroke-current"
                    />
                  </svg>
                  <div className="absolute inset-0 rounded-full bg-circle-primary/10 dark:bg-circle-dark-primary/10 pointer-events-none" />

                  {/* Inner Ring 2: White circle (identical h-13 w-13 size) */}
                  <div className="h-13 w-13 rounded-full bg-white group-hover:bg-white/90 shadow-md transition-colors z-10" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={isRecording ? handleStopRecording : handleStartRecording}
                  aria-label={isRecording ? t.moments.stopRecording : t.moments.startRecording}
                  title={isRecording ? t.moments.stopRecording : t.moments.startRecording}
                  className="relative h-20 w-20 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
                >
                  {/* Outer Ring 1: System Green Circular Progress Ring (identical 80x80 size with 4px border) */}
                  <svg
                    className="absolute inset-0 h-full w-full -rotate-90 pointer-events-none"
                    viewBox="0 0 80 80"
                  >
                    {/* Base track */}
                    <circle
                      cx="40"
                      cy="40"
                      r="38"
                      fill="none"
                      stroke="var(--circle-primary, currentColor)"
                      strokeWidth="4"
                      opacity={isRecording ? 0.3 : 1}
                      className="text-circle-primary dark:text-circle-dark-primary stroke-current"
                    />
                    {/* 5s Circular Progress when recording */}
                    {isRecording && (
                      <circle
                        cx="40"
                        cy="40"
                        r="38"
                        fill="none"
                        stroke="var(--circle-primary, currentColor)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeDasharray="238.76"
                        style={{
                          strokeDashoffset: '238.76',
                          animation: `momentCircularProgress ${MAX_RECORDING_SECONDS}s linear forwards`,
                        }}
                        className="text-circle-primary dark:text-circle-dark-primary stroke-current"
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 rounded-full bg-circle-primary/10 dark:bg-circle-dark-primary/10 pointer-events-none" />

                  {/* Inner Ring 2: White Shutter Indicator (identical h-13 w-13 size) */}
                  <div
                    className={`transition-all duration-200 flex items-center justify-center z-10 ${
                      isRecording
                        ? 'h-6 w-6 rounded-md bg-white shadow-md animate-pulse'
                        : 'h-13 w-13 rounded-full bg-white hover:bg-white/90 shadow-md'
                    }`}
                  />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* VIEW 2: CAPTURED MEDIA REVIEW & SUBMIT - Frameless 1:1 Canvas, Controls Directly On Photo */
        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
          style={{ maxWidth: 'min(100%, calc(100vh - 170px))' }}
          className="relative w-full max-w-lg aspect-square bg-black rounded-3xl overflow-hidden shadow-2xl flex flex-col items-center justify-center animate-scale-in select-none"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Media Preview (Photo or Video) */}
          {capturedMedia.type === 'IMAGE' ? (
            <NextImage unoptimized width={960} height={960}
              src={capturedMedia.previewUrl}
              alt={t.moments.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <video
              src={capturedMedia.previewUrl}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          )}

          {/* Top Floating Controls Bar */}
          <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between pointer-events-none">
            {/* Left: Retake & Flip Photo buttons (Bare icons only) */}
            <div className="flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={handleRetake}
                aria-label={t.moments.retake}
                title={t.moments.retake}
                className="h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-md transition-all active:scale-95 shadow-md cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
              </button>

              {capturedMedia.type === 'IMAGE' && (
                <button
                  type="button"
                  onClick={handleFlipPhoto}
                  aria-label={t.moments.flipHorizontal}
                  title={t.moments.flipHorizontal}
                  className="h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-md transition-all active:scale-95 shadow-md cursor-pointer"
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Center: Replying Badge if active */}
            {replyingToAuthor && (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-circle-warning/90 dark:bg-circle-dark-warning/90 text-white dark:text-circle-dark-canvas rounded-full text-xs font-semibold backdrop-blur-md shadow-md pointer-events-auto">
                <MessageCircle className="h-3.5 w-3.5 text-white dark:text-circle-dark-canvas shrink-0" />
                <span className="truncate max-w-[150px]">{t.moments.replyToAuthorPrefix.replace('{author}', replyingToAuthor)}</span>
                {onClearReplyingToAuthor && (
                  <button
                    type="button"
                    onClick={onClearReplyingToAuthor}
                    className="p-0.5 hover:bg-white/20 rounded-full ml-1 transition-colors shrink-0"
                    title={t.moments.cancelReply}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Right: Floating Close Button (Dấu X) */}
            <button
              type="button"
              onClick={handleClose}
              className="h-9 w-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center backdrop-blur-md transition-all active:scale-95 shadow-md pointer-events-auto cursor-pointer"
              aria-label={t.common.close}
              title={t.common.close}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Gradient Overlay for Text Readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none z-10" />

          {/* Floating Circle Picker (if on Hub with multiple circles) */}
          {!effectiveCircle && myCircles.length > 1 && (
            <div className="absolute bottom-16 inset-x-4 z-20 flex justify-start pointer-events-auto">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCirclePicker((prev) => !prev)}
                  className="flex items-center gap-1.5 px-3 py-1 bg-black/50 hover:bg-black/70 text-white rounded-full text-xs font-semibold backdrop-blur-md shadow-md cursor-pointer"
                >
                  <CheckSquare className="h-3 w-3 text-circle-primary" />
                  <span>
                    {selectedCircleIds.length === myCircles.length
                      ? t.moments.selectAll
                      : `${selectedCircleIds.length}/${myCircles.length}`}
                  </span>
                </button>

                {showCirclePicker && (
                  <div className="absolute bottom-full mb-2 left-0 w-64 max-h-48 overflow-y-auto bg-black/90 backdrop-blur-md rounded-2xl p-2 shadow-2xl space-y-1 z-30 custom-scrollbar border border-white/10">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-white/70">
                      <span>{t.moments.selectCirclesLabel}</span>
                      <button
                        type="button"
                        onClick={handleSelectAllCircles}
                        className="text-circle-primary hover:underline text-[10px]"
                      >
                        {selectedCircleIds.length === myCircles.length
                          ? t.moments.deselectAll
                          : t.moments.selectAll}
                      </button>
                    </div>
                    {myCircles.map((circle) => {
                      const isChecked = selectedCircleIds.includes(circle.id);
                      return (
                        <div role="button" tabIndex={0} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.currentTarget.click(); } }}
                          key={circle.id}
                          onClick={() => handleToggleCircle(circle.id)}
                          className={`flex items-center justify-between p-2 rounded-xl cursor-pointer text-xs transition-colors ${
                            isChecked ? 'bg-circle-primary/20 text-circle-charcoal' : 'text-white/70 hover:bg-white/10'
                          }`}
                        >
                          <span className="truncate">{circle.name}</span>
                          {isChecked && <CheckSquare className="h-3.5 w-3.5 text-circle-primary shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Floating Error Toast */}
          {errorMessage && (
            <div className="absolute top-16 inset-x-4 z-30 flex justify-center pointer-events-none animate-fade-in">
              <div className="flex items-center gap-2 rounded-2xl bg-circle-danger/90 text-white px-4 py-2 text-xs font-medium shadow-xl backdrop-blur-md">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {/* Bottom Floating Bar on Photo: Caption Input + Send Button Icon */}
          <div className="absolute bottom-4 inset-x-4 z-20 pointer-events-auto space-y-2">
            {(isUploading || isSubmitting || createMomentMutation.isPending) && (
              <div className="rounded-2xl bg-black/75 border border-white/15 px-3.5 py-2 text-white backdrop-blur-md space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="truncate text-circle-primary">
                    {t.storage.uploading.replace('{percent}', String(progress))}
                  </span>
                  <span className="text-[11px] font-bold text-circle-primary shrink-0">{progress}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-circle-primary transition-all duration-200"
                    style={{ width: `${Math.max(5, Math.min(100, progress))}%` }}
                  />
                </div>
                <p className="text-[11px] text-white/80">{t.storage.loadingStayNotice}</p>
              </div>
            )}
            <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full">
              {/* Caption Input Pill */}
              <div className="flex-1 bg-black/50 hover:bg-black/65 focus-within:bg-black/80 backdrop-blur-md rounded-full px-4 py-2.5 shadow-xl transition-all flex items-center gap-2 border border-white/10 focus-within:border-circle-primary">
                <input
                  id="caption"
                  type="text"
                  maxLength={80}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value.slice(0, 80))}
                  placeholder={t.moments.captionPlaceholder}
                  className="w-full bg-transparent text-xs sm:text-sm font-semibold text-white placeholder:text-white/60 focus:outline-none"
                />
                {caption.length > 0 && (
                  <span className="text-[10px] text-white/50 shrink-0 font-mono">
                    {caption.length}/80
                  </span>
                )}
              </div>

              {/* Send Button (Only Icon, placed directly on photo) */}
              <button
                type="submit"
                disabled={isSubmitting || isUploading || createMomentMutation.isPending || selectedCircleIds.length === 0}
                aria-label={t.moments.submitShare}
                title={t.moments.submitShare}
                className="h-10 w-10 rounded-full bg-circle-primary hover:bg-circle-sage text-circle-charcoal dark:text-circle-dark-canvas hover:text-circle-charcoal flex items-center justify-center shadow-xl transition-all active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {isSubmitting || isUploading || createMomentMutation.isPending ? (
                  <RefreshCw className="h-4 w-4 animate-spin text-white" />
                ) : (
                  <Send className="h-4 w-4 ml-0.5" />
                )}
              </button>
            </form>
          </div>
        </div>
        )}
      </div>
  );
};
