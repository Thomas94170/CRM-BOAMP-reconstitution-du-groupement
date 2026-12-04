'use client';

import { useEffect, useState } from 'react';
import { UserSession } from '@crm/shared';
import { TopNav } from '@/components/layout/top-nav';
import { apiFetch } from '@/lib/api-client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [validationCount, setValidationCount] = useState<number>(0);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState<number>(0);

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
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <TopNav
        userEmail={user?.email}
        validationCount={validationCount}
        unreadAlertsCount={unreadAlertsCount}
      />
      <main className="flex-1">{children}</main>
    </div>
  );
}
