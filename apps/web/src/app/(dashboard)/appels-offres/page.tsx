'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, CheckSquare, Copy, ExternalLink, Mail, Phone, RefreshCw, Search } from 'lucide-react';
import { OperationBtpSummary, StatutCandidature } from '@crm/shared';
import { AtelierDcePanel } from '@/components/dce/atelier-dce-panel';
import { apiFetch } from '@/lib/api-client';

const CANDIDATURE_BADGE: Record<StatutCandidature, { label: string; classes: string }> = {
  [StatutCandidature.A_ETUDIER]: { label: 'À étudier', classes: 'bg-slate-100 text-slate-700 border-slate-300' },
  [StatutCandidature.EN_CHIFFRAGE]: { label: 'En chiffrage', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  [StatutCandidature.DEPOSEE]: { label: 'Offre déposée', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  [StatutCandidature.ABANDONNEE]: { label: 'Abandonnée', classes: 'bg-red-50 text-red-700 border-red-200' },
};

const METIER_OPTIONS = [
  { key: '', label: 'Tous les métiers' },
  { key: 'PLOMBERIE_CVC', label: 'Plomberie / CVC' },
  { key: 'ELECTRICITE', label: 'Électricité' },
  { key: 'CARRELAGE_SOLS', label: 'Carrelage / Sols' },
  { key: 'PEINTURE', label: 'Peinture' },
  { key: 'MENUISERIE', label: 'Menuiserie' },
  { key: 'MACONNERIE', label: 'Maçonnerie' },
  { key: 'COUVERTURE', label: 'Couverture' },
  { key: 'VRD_TP', label: 'VRD / TP' },
] as const;

function getCountdownBadge(dateStr: string | null): { label: string; classes: string } | null {
  if (!dateStr) return null;
  const diffDays = Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Expiré', classes: 'bg-slate-100 text-slate-500 border-slate-200' };
  if (diffDays <= 5) return { label: `J-${diffDays}`, classes: 'bg-red-50 text-red-700 border-red-200' };
  if (diffDays <= 14) return { label: `J-${diffDays}`, classes: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: `J-${diffDays}`, classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

export default function AppelsOffresMapaPage() {
  const [items, setItems] = useState<OperationBtpSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [metier, setMetier] = useState('');
  const [codeDepartement, setCodeDepartement] = useState('');
  const [search, setSearch] = useState('');
  const [includeExpired, setIncludeExpired] = useState(false);
  const [onlyMyCandidatures, setOnlyMyCandidatures] = useState(false);
  const [selected, setSelected] = useState<OperationBtpSummary | null>(null);
  const [candStatut, setCandStatut] = useState<StatutCandidature>(StatutCandidature.A_ETUDIER);
  const [candNote, setCandNote] = useState('');
  const [savingCand, setSavingCand] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadConsultations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (metier) params.set('metier', metier);
      if (codeDepartement.trim()) params.set('codeDepartement', codeDepartement.trim());
      if (search.trim()) params.set('search', search.trim());
      if (includeExpired) params.set('includeExpired', 'true');
      if (onlyMyCandidatures) params.set('onlyMyCandidatures', 'true');

      const data = await apiFetch<{ items: OperationBtpSummary[]; total: number; page: number; pageSize: number }>(
        `/operations/open-mapa?${params.toString()}`,
      );
      setItems(data.items);
      setTotal(data.total);
      setSelected((prev) => (prev && data.items.some((i) => i.id === prev.id) ? prev : (data.items[0] ?? null)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors du chargement des appels d'offres");
    } finally {
      setLoading(false);
    }
  }, [page, metier, codeDepartement, search, includeExpired, onlyMyCandidatures]);

  useEffect(() => {
    setCandStatut(selected?.candidature?.statut ?? StatutCandidature.A_ETUDIER);
    setCandNote(selected?.candidature?.note ?? '');
  }, [selected]);

  async function handleSaveCandidature() {
    if (!selected) return;
    setSavingCand(true);
    setError(null);
    try {
      const saved = await apiFetch<{
        id: string;
        operationId: string;
        statut: StatutCandidature;
        note: string | null;
        updatedAt: string;
      }>(`/operations/${selected.id}/candidature`, {
        method: 'PUT',
        body: JSON.stringify({ statut: candStatut, note: candNote }),
      });
      setItems((prev) => prev.map((op) => (op.id === selected.id ? { ...op, candidature: saved } : op)));
      setSelected((prev) => (prev ? { ...prev, candidature: saved } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde de la candidature');
    } finally {
      setSavingCand(false);
    }
  }

  useEffect(() => {
    loadConsultations();
  }, [loadConsultations]);

  async function handleSyncOpenMapa() {
    setSyncing(true);
    setError(null);
    try {
      await apiFetch('/ingestion/boamp/sync-open', { method: 'POST' });
      setPage(1);
      await loadConsultations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la synchronisation BOAMP < 90 k€');
    } finally {
      setSyncing(false);
    }
  }

  async function handleCopyRef(value: string, opId: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(opId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:grid-cols-[260px_1fr_360px]">
      <aside className="border-r border-slate-200 bg-white p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Marchés PME &lt; 90 k€</h2>
          <span className="font-mono-tabular text-xs font-semibold text-slate-700">{total} ouverts</span>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Corps de métier</label>
          <div className="flex flex-wrap gap-1.5">
            {METIER_OPTIONS.map((opt) => (
              <button
                key={opt.key || 'ALL'}
                type="button"
                onClick={() => {
                  setPage(1);
                  setMetier(opt.key);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  metier === opt.key
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Recherche</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Objet, commune, acheteur..."
              className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Département</label>
          <input
            value={codeDepartement}
            onChange={(e) => {
              setPage(1);
              setCodeDepartement(e.target.value);
            }}
            placeholder="Ex: 33, 69, 75..."
            className="font-mono-tabular w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
          />
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyMyCandidatures}
              onChange={(e) => {
                setPage(1);
                setOnlyMyCandidatures(e.target.checked);
              }}
            />
            Mes candidatures suivies
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeExpired}
              onChange={(e) => {
                setPage(1);
                setIncludeExpired(e.target.checked);
              }}
            />
            Inclure consultations expirées
          </label>
        </div>

        <button
          onClick={handleSyncOpenMapa}
          disabled={syncing}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation...' : "Synchroniser Appels d'offres < 90 k€"}
        </button>
      </aside>

      <section className="space-y-3 p-5">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {loading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Chargement des appels d&apos;offres &lt; 90 k€...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Aucune consultation ouverte trouvée. Cliquez sur « Synchroniser Appels d&apos;offres &lt; 90 k€ » pour récupérer les avis BOAMP en cours.
          </div>
        ) : (
          <>
            {items.map((op) => {
              const countdown = getCountdownBadge(op.dateLimiteReponse);
              const isSelected = selected?.id === op.id;
              return (
                <div
                  key={op.id}
                  onClick={() => setSelected(op)}
                  className={`cursor-pointer rounded-lg border bg-white p-4 transition ${
                    isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        MAPA &lt; 90 k€
                      </span>
                      {countdown && (
                        <span className={`font-mono-tabular rounded-full border px-2 py-0.5 text-[10px] font-bold ${countdown.classes}`}>
                          {countdown.label}
                        </span>
                      )}
                      {op.candidature && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CANDIDATURE_BADGE[op.candidature.statut].classes}`}
                        >
                          {CANDIDATURE_BADGE[op.candidature.statut].label}
                        </span>
                      )}
                    </div>
                    {op.dateLimiteReponse && (
                      <span className="font-mono-tabular text-xs text-slate-500">
                        Limite : {new Date(op.dateLimiteReponse).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{op.objet}</h3>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>{op.nomAcheteur}</span>
                    {op.codeDepartement && <span className="font-mono-tabular">Dépt {op.codeDepartement}</span>}
                    {op.lieuExecution && <span>{op.lieuExecution}</span>}
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
              <span className="font-mono-tabular">
                Page {page} / {Math.max(1, Math.ceil(total / pageSize))} ({total} résultats)
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-40"
                >
                  ← Précédent
                </button>
                <button
                  onClick={() => setPage((p) => (p * pageSize < total ? p + 1 : p))}
                  disabled={page * pageSize >= total}
                  className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold hover:bg-slate-50 disabled:opacity-40"
                >
                  Suivant →
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <aside className="border-l border-slate-200 bg-white p-5">
        {selected ? (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                Préparer la candidature
              </div>
              <h3 className="mt-1 text-base font-bold text-slate-900">{selected.objet}</h3>
              <p className="mt-1 text-xs text-slate-500">{selected.nomAcheteur}</p>
            </div>

            {(selected.urlProfilAcheteur || selected.urlAvis) && (
              <a
                href={selected.urlProfilAcheteur ?? selected.urlAvis ?? '#'}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Accéder au DCE &amp; Déposer l&apos;offre
              </a>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleCopyRef(selected.id, selected.id)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedId === selected.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === selected.id ? 'Copié !' : 'Copier réf.'}
              </button>
              {selected.contactEmail && (
                <a
                  href={`mailto:${selected.contactEmail}?subject=${encodeURIComponent(`Demande de renseignements — ${selected.objet}`)}`}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Contacter
                </a>
              )}
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
              {selected.dateLimiteReponse && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Date limite</span>
                  <span className="font-mono-tabular font-semibold text-amber-700">
                    {new Date(selected.dateLimiteReponse).toLocaleString('fr-FR')}
                  </span>
                </div>
              )}
              {selected.lieuExecution && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Lieu</span>
                  <span className="text-right text-slate-800">{selected.lieuExecution}</span>
                </div>
              )}
              {selected.contactNom && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Acheteur</span>
                  <span className="text-right text-slate-800">{selected.contactNom}</span>
                </div>
              )}
              {selected.contactTelephone && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Téléphone</span>
                  <a href={`tel:${selected.contactTelephone}`} className="inline-flex items-center gap-1 font-mono-tabular text-blue-600 hover:underline">
                    <Phone className="h-3 w-3" />
                    {selected.contactTelephone}
                  </a>
                </div>
              )}
            </div>

            {selected.justifications.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <CheckSquare className="h-3.5 w-3.5 text-blue-600" />
                  Pièces exigées
                </div>
                <ul className="space-y-1 text-xs text-slate-700">
                  {selected.justifications.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {selected.descripteurLibelles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selected.descripteurLibelles.map((lib) => (
                  <span key={lib} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700">
                    {lib}
                  </span>
                ))}
              </div>
            )}

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Suivi de candidature
              </div>
              <select
                value={candStatut}
                onChange={(e) => setCandStatut(e.target.value as StatutCandidature)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
              >
                {Object.values(StatutCandidature).map((s) => (
                  <option key={s} value={s}>
                    {CANDIDATURE_BADGE[s].label}
                  </option>
                ))}
              </select>
              <textarea
                value={candNote}
                onChange={(e) => setCandNote(e.target.value)}
                rows={2}
                placeholder="Note interne (montant estimé, contact, relance...)"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleSaveCandidature}
                disabled={savingCand}
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                {savingCand ? 'Enregistrement...' : 'Enregistrer le suivi'}
              </button>
            </div>

            {selected.candidature ? (
              <AtelierDcePanel candidatureId={selected.candidature.id} />
            ) : (
              <div className="rounded-md border border-dashed border-slate-300 p-3 text-[11px] text-slate-500">
                Enregistrez d&apos;abord le suivi de candidature ci-dessus pour activer l&apos;Atelier Dossier IA (upload &amp; analyse DCE).
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-slate-400">Sélectionnez une consultation pour préparer votre candidature.</div>
        )}
      </aside>
    </div>
  );
}
