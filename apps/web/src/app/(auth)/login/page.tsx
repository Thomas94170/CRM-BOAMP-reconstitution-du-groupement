'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building2, Lock, Mail } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api-client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur de connexion');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      {/* Colonne gauche sombre BTP (Prop 1B) */}
      <div className="hidden flex-col justify-between bg-slate-900 p-12 text-slate-50 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
            <Building2 className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight">CRM GOAMP BTP</span>
        </div>

        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Chaque chantier &gt; 5 M€, son équipe complète et ses décideurs locaux.
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Croisement automatique BOAMP + DECP, rapprochement temporel Loi MOP (-24 mois) et résolution
            d&apos;agence locale via INSEE Sirene.
          </p>
        </div>

        <div className="flex gap-10 border-t border-slate-800 pt-6">
          <div>
            <div className="font-mono-tabular text-xl font-bold text-orange-500">&gt; 5 M€</div>
            <div className="text-xs text-slate-400">France entière</div>
          </div>
          <div>
            <div className="font-mono-tabular text-xl font-bold text-emerald-400">3 Étages</div>
            <div className="text-xs text-slate-400">Équipe · Agence · Décideurs</div>
          </div>
        </div>
      </div>

      {/* Colonne droite formulaire email/mot de passe */}
      <div className="flex items-center justify-center bg-white p-8">
        <div className="w-full max-w-sm space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Connexion</h2>
            <p className="mt-1 text-sm text-slate-500">Accès équipe interne (compte partagé V1)</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email professionnel</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="equipe@entreprise-btp.fr"
                  className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="flex items-center justify-end">
              <Link href="/forgot-password" className="text-xs font-medium text-blue-600 hover:underline">
                Mot de passe oublié ?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? 'Connexion...' : 'Accéder au Radar'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
