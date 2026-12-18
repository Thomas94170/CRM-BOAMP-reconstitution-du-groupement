'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { UserSession } from '@crm/shared';
import { TopNav } from '@/components/layout/top-nav';
import { apiFetch } from '@/lib/api-client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserSession | null>(null);
  const [validationCount, setValidationCount] = useState<number>(0);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState<number>(0);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);

  useEffect(() => {
    apiFetch<{ user: UserSession }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => undefined);
    apiFetch<{ total: number }>('/validation')
      .then((res) => setValidationCount(res.total))
      .catch(() => undefined);
    apiFetch<{ unreadCount: number }>('/watchlists/alerts?unreadOnly=true')
      .then((res) => setUnreadAlertsCount(res.unreadCount))
      .catch(() => undefined);
    apiFetch<{ profil: { onboardingComplete?: boolean } | null }>('/profil-activite')
      .then((res) => setNeedsOnboarding(!res.profil?.onboardingComplete))
      .catch(() => undefined);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <TopNav
        userEmail={user?.email}
        validationCount={validationCount}
        unreadAlertsCount={unreadAlertsCount}
      />
      {needsOnboarding && pathname !== '/profil' && (
        <div className="border-b border-blue-200 bg-blue-50 px-6 py-2.5 text-xs text-blue-900">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Configurez votre profil d&apos;activité (30 s)</strong> pour recevoir automatiquement les marchés BOAMP, permis Sitadel et DPE adaptés à votre métier.
            </span>
            <Link
              href="/profil"
              className="rounded-md bg-blue-600 px-3 py-1 font-semibold text-white hover:bg-blue-700"
            >
              Configurer mon profil
            </Link>
          </div>
        </div>
      )}
      <main className="flex-1">{children}</main>
    </div>
  );
}
