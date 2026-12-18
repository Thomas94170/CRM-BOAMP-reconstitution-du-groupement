'use client';

import Link from 'next/link';
import { Building2 } from 'lucide-react';

export function LandingHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6 sm:px-10">
        <div className="flex items-center gap-2.5 font-bold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="text-base tracking-tight">GOAMP BTP</span>
        </div>

        <Link
          href="/login"
          className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          Connexion
        </Link>
      </div>
    </header>
  );
}
