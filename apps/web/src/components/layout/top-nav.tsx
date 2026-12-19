'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, LogOut } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

const NAV_ITEMS = [
  { href: '/', label: 'Radar Chantiers' },
  { href: '/missions', label: 'Missions pour vous' },
  { href: '/appels-offres', label: "Appels d'offres < 90 k€" },
  { href: '/permis', label: 'Permis de construire' },
  { href: '/dpe', label: 'Rénovation DPE' },
  { href: '/coffre-fort', label: 'Coffre-fort' },
  { href: '/validation', label: 'Validation' },
  { href: '/watchlists', label: 'Watchlists' },
  { href: '/profil', label: 'Mon Profil' },
];

export function TopNav({
  userEmail,
  validationCount,
  unreadAlertsCount,
}: {
  userEmail?: string;
  validationCount?: number;
  unreadAlertsCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6">
      <div className="flex items-center gap-8">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="text-sm tracking-tight">GOAMP BTP</span>
        </Link>

        <nav className="flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`border-b-2 py-4 text-xs font-semibold transition ${
                  active
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {item.href === '/validation' && typeof validationCount === 'number' && validationCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    {validationCount}
                  </span>
                )}
                {item.href === '/watchlists' && typeof unreadAlertsCount === 'number' && unreadAlertsCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                    {unreadAlertsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-4">
        {userEmail && (
          <Link href="/security" className="text-xs text-slate-500 hover:text-slate-900">
            {userEmail}
          </Link>
        )}
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Déconnexion
        </button>
      </div>
    </header>
  );
}
