'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BellRing, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

type MissionSource = 'BOAMP' | 'SITADEL' | 'DPE';

interface MissionRecommandee {
  id: string;
  source: MissionSource;
  sourceId: string;
  titre: string;
  sousTitre: string;
  departement: string | null;
  commune: string | null;
  metriqueLabel: string;
  dateLabel: string | null;
  score: number;
  reasons: string[];
  urlDetail: string;
}

interface RecommendedResponse {
  onboardingComplete: boolean;
  missions: MissionRecommandee[];
  counts: Record<MissionSource, number>;
}

const SOURCE_BADGES: Record<MissionSource, string> = {
  BOAMP: 'bg-blue-100 text-blue-800',
  SITADEL: 'bg-indigo-100 text-indigo-800',
  DPE: 'bg-orange-100 text-orange-800',
};

export default function MissionsPourVousPage() {
  const [data, setData] = useState<RecommendedResponse | null>(null);
  const [source, setSource] = useState<MissionSource | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RecommendedResponse>(
        `/missions/recommandees?source=${source}&limit=50`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement missions');
    } finally {
      setLoading(false);
    }
  }, [source]);

  useEffect(() => {
    void loadMissions();
  }, [loadMissions]);

  async function handleScanAlerts() {
    setScanning(true);
    setScanMsg(null);
    try {
      const res = await apiFetch<{ alertsTriggered: number }>('/missions/recommandees/scan', {
        method: 'POST',
      });
      setScanMsg(
        `${res.alertsTriggered} nouvelle(s) alerte(s) Watchlist générée(s) à partir de votre profil.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur scan alertes');
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-blue-600" />
            Missions pour vous
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Opportunités BOAMP, permis Sitadel et passoires thermiques ADEME scorées selon votre profil d&apos;activité.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/profil"
            className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Ajuster mon profil
          </Link>
          <button
            onClick={handleScanAlerts}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <BellRing className="h-3.5 w-3.5" />
            {scanning ? 'Scan en cours...' : 'Scanner mes alertes'}
          </button>
        </div>
      </div>

      {scanMsg && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {scanMsg}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">Recherche des missions pertinentes...</div>
      ) : data && !data.onboardingComplete ? (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-6 text-center">
          <h2 className="text-sm font-bold text-blue-950">
            Configurez votre profil d&apos;activité pour activer les recommandations
          </h2>
          <p className="mt-1 text-xs text-blue-800">
            Renseignez votre SIREN, vos corps d&apos;état et votre zone géographique en 30 secondes.
          </p>
          <Link
            href="/profil"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Configurer mon profil <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'ALL', label: 'Toutes sources' },
                { key: 'BOAMP', label: `BOAMP (${data?.counts.BOAMP ?? 0})` },
                { key: 'SITADEL', label: `Sitadel (${data?.counts.SITADEL ?? 0})` },
                { key: 'DPE', label: `DPE ADEME (${data?.counts.DPE ?? 0})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setSource(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  source === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {data && data.missions.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Aucune mission correspondante trouvée pour le moment. Essayez de synchroniser BOAMP, Sitadel ou DPE ADEME, ou d&apos;élargir votre zone dans Mon Profil.
            </div>
          ) : (
            <div className="space-y-3">
              {data?.missions.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 transition hover:border-blue-300 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${SOURCE_BADGES[m.source]}`}
                      >
                        {m.source}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        Match {m.score} %
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {m.departement ? `Dép. ${m.departement}` : ''}{' '}
                        {m.commune ? `· ${m.commune}` : ''}
                      </span>
                    </div>

                    <h2 className="text-sm font-bold text-slate-900">{m.titre}</h2>
                    <p className="text-xs text-slate-600">{m.sousTitre}</p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.reasons.map((reason, idx) => (
                        <span
                          key={`${reason}-${idx}`}
                          className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                    <div className="text-xs font-bold text-slate-900">{m.metriqueLabel}</div>
                    {m.dateLabel && <div className="text-[11px] text-slate-500">{m.dateLabel}</div>}
                    <Link
                      href={m.urlDetail}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                    >
                      Ouvrir <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
