'use client';

import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { RapprochementCandidatSummary } from '@crm/shared';
import { apiFetch } from '@/lib/api-client';

export default function ValidationPage() {
  const [items, setItems] = useState<RapprochementCandidatSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ items: RapprochementCandidatSummary[]; total: number }>('/validation')
      .then((res) => setItems(res.items))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur lors du chargement'))
      .finally(() => setLoading(false));
  }, []);

  async function handleAction(id: string, action: 'merge' | 'reject') {
    setBusyId(id);
    setError(null);
    try {
      await apiFetch(`/validation/${id}/${action}`, { method: 'POST' });
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la validation');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Rapprochements à confirmer ({items.length})</h1>
          <p className="text-xs text-slate-500">
            Scores hybrides intermédiaires MOE ↔ Travaux (entre 0.50 et 0.75).
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Chargement de la file de validation...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Aucun rapprochement incertain en attente.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {items.map((cand) => (
            <div
              key={cand.id}
              className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-4 py-3 last:border-b-0 hover:bg-amber-50/40"
            >
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular font-bold text-amber-700">
                    [{cand.scoreHybride.toFixed(2)}]
                  </span>
                  <span className="font-semibold text-slate-900">{cand.sourceOperation.nomAcheteur}</span>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    pg_trgm: {cand.scoreTrgm.toFixed(2)}
                    {cand.scoreVector !== null ? ` · pgvector: ${cand.scoreVector.toFixed(2)}` : ''}
                  </span>
                </div>
                <div className="text-slate-700">
                  <strong>{cand.sourceOperation.objet}</strong> ↔ {cand.targetOperation.objet}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAction(cand.id, 'merge')}
                  disabled={busyId === cand.id}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  Fusionner
                </button>
                <button
                  onClick={() => handleAction(cand.id, 'reject')}
                  disabled={busyId === cand.id}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Rejeter
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
