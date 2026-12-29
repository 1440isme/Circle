'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Header } from '@/components/header/Header';
import { AddCircleModal } from '@/components/circle/AddCircleModal';
import { CreateCircleModal } from '@/components/circle/CreateCircleModal';
import { JoinCircleModal } from '@/components/circle/JoinCircleModal';
import { IncomingCallDialog } from '@/components/call/IncomingCallDialog';
import { useCircleStore } from '@/stores/circle.store';

const ModalSkeleton = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-circle-primary border-t-transparent" />
  </div>
);

const CircleManagementModal = dynamic(
  () => import('@/components/circle/CircleManagementModal').then((m) => m.CircleManagementModal),
  { ssr: false, loading: ModalSkeleton },
);

const CallStageModal = dynamic(
  () => import('@/components/call/CallStageModal').then((m) => m.CallStageModal),
  { ssr: false, loading: ModalSkeleton },
);

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const isManageModalOpen = useCircleStore((s) => s.isManageModalOpen);
  const activeCallStageSession = useCircleStore((s) => s.activeCallStageSession);
  const setActiveCallStageSession = useCircleStore((s) => s.setActiveCallStageSession);

  return (
    <AuthGuard mode="require-auth">
      <div className="h-[100dvh] w-full flex flex-col bg-white dark:bg-circle-dark-surface text-circle-charcoal dark:text-circle-dark-text overflow-hidden transition-colors relative">
        <Header />
        <div className="flex-1 flex w-full h-full min-h-0 overflow-hidden">
          {children}
        </div>
        <AddCircleModal />
        <CreateCircleModal />
        <JoinCircleModal />
        {isManageModalOpen && <CircleManagementModal />}
        <IncomingCallDialog />
        {activeCallStageSession && (
          <CallStageModal
            key={activeCallStageSession.id}
            callSession={activeCallStageSession}
            onClose={() => setActiveCallStageSession(null)}
          />
        )}
      </div>
    </AuthGuard>
  );
};
