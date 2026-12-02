'use client';

import { useEffect, useState } from 'react';
import { UserSession } from '@crm/shared';
import { TopNav } from '@/components/layout/top-nav';
import { apiFetch } from '@/lib/api-client';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);

  useEffect(() => {
    apiFetch<{ user: UserSession }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => undefined);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <TopNav userEmail={user?.email} />
      <main className="flex-1">{children}</main>
    </div>
  );
}
