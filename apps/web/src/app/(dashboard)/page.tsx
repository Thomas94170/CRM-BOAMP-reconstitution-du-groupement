'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Search } from 'lucide-react';
import { estimateOperationPotential, formatMontantEur, OperationBtpSummary, StadeOperation } from '@crm/shared';
import { apiFetch } from '@/lib/api-client';

const STADE_BADGE: Record<StadeOperation, { label: string; classes: string }> = {
  [StadeOperation.CONSULTATION_OUVERTE]: { label: 'CONSULTATION_OUVERTE', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  [StadeOperation.CONCOURS]: { label: 'CONCOURS', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  [StadeOperation.MOE_ATTRIBUE]: { label: 'MOE_ATTRIBUE', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  [StadeOperation.MOEX_ATTRIBUE]: { label: 'MOEX_ATTRIBUE', classes: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  [StadeOperation.TRAVAUX_ATTRIBUES]: { label: 'TRAVAUX_ATTRIBUES', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  [StadeOperation.CONCEPTION_REALISATION]: { label: 'CONCEPTION_REALISATION', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const POTENTIAL_BADGE = {
  POTENTIEL_5M: { label: 'Potentiel > 5 M€', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
  TRANCHE_FNS: { label: '90 k€ – Seuil UE', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
} as const;

const RADAR_STORAGE_KEY = 'crm_radar_filters_v1';

interface RadarFiltersState {
  page: number;
  search: string;
  codeDepartement: string;
  stade: string;
  famille: string;
  year: string;
  month: string;
  only5m: boolean;
  includeUnknownAmount: boolean;
}

const DEFAULT_FILTERS: RadarFiltersState = {
  page: 1,
  search: '',
  codeDepartement: '',
  stade: '',
  famille: '',
  year: '',
  month: '',
  only5m: false,
  includeUnknownAmount: false,
};

const MONTH_OPTIONS = [
  { value: '1', label: 'Janvier' },
  { value: '2', label: 'Février' },
  { value: '3', label: 'Mars' },
  { value: '4', label: 'Avril' },
  { value: '5', label: 'Mai' },
  { value: '6', label: 'Juin' },
  { value: '7', label: 'Juillet' },
  { value: '8', label: 'Août' },
  { value: '9', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' },
];

const YEAR_OPTIONS = ['2026', '2025', '2024'];

function loadSavedFilters(): RadarFiltersState {
  if (typeof window === 'undefined') return DEFAULT_FILTERS;
  try {
    const raw = window.localStorage.getItem(RADAR_STORAGE_KEY);
    if (!raw) return DEFAULT_FILTERS;
    const parsed = JSON.parse(raw) as Partial<RadarFiltersState>;
    return {
      page: typeof parsed.page === 'number' && parsed.page >= 1 ? parsed.page : 1,
      search: typeof parsed.search === 'string' ? parsed.search : '',
      codeDepartement: typeof parsed.codeDepartement === 'string' ? parsed.codeDepartement : '',
      stade: typeof parsed.stade === 'string' ? parsed.stade : '',
      famille: typeof parsed.famille === 'string' ? parsed.famille : '',
      year: typeof parsed.year === 'string' ? parsed.year : '',
      month: typeof parsed.month === 'string' ? parsed.month : '',
      only5m: typeof parsed.only5m === 'boolean' ? parsed.only5m : false,
      includeUnknownAmount:
        typeof parsed.includeUnknownAmount === 'boolean' ? parsed.includeUnknownAmount : false,
    };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export default function RadarPage() {
  const [items, setItems] = useState<OperationBtpSummary[]>([]);
  const [total, setTotal] = useState(0);
  const pageSize = 5;
  const [selected, setSelected] = useState<OperationBtpSummary | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [page, setPage] = useState(DEFAULT_FILTERS.page);
  const [search, setSearch] = useState(DEFAULT_FILTERS.search);
  const [codeDepartement, setCodeDepartement] = useState(DEFAULT_FILTERS.codeDepartement);
  const [stade, setStade] = useState(DEFAULT_FILTERS.stade);
  const [famille, setFamille] = useState(DEFAULT_FILTERS.famille);
  const [year, setYear] = useState(DEFAULT_FILTERS.year);
  const [month, setMonth] = useState(DEFAULT_FILTERS.month);
  const [only5m, setOnly5m] = useState(DEFAULT_FILTERS.only5m);
  const [includeUnknownAmount, setIncludeUnknownAmount] = useState(DEFAULT_FILTERS.includeUnknownAmount);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = loadSavedFilters();
    setPage(saved.page);
    setSearch(saved.search);
    setCodeDepartement(saved.codeDepartement);
    setStade(saved.stade);
    setFamille(saved.famille);
    setYear(saved.year);
    setMonth(saved.month);
    setOnly5m(saved.only5m);
    setIncludeUnknownAmount(saved.includeUnknownAmount);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: RadarFiltersState = {
        page,
        search,
        codeDepartement,
        stade,
        famille,
        year,
        month,
        only5m,
        includeUnknownAmount,
      };
      window.localStorage.setItem(RADAR_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, page, search, codeDepartement, stade, famille, year, month, only5m, includeUnknownAmount]);

  const loadOperations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (search.trim()) params.set('search', search.trim());
      if (codeDepartement.trim()) params.set('codeDepartement', codeDepartement.trim());
      if (stade) params.set('stade', stade);
      if (famille) params.set('famille', famille);
      if (year) params.set('year', year);
      if (month) params.set('month', month);
      params.set('only5m', String(only5m));
      if (includeUnknownAmount) params.set('includeUnknownAmount', 'true');

      const query = `/operations?${params.toString()}`;
      console.info('[Radar] Lancement recherche:', query);
      const data = await apiFetch<{ items: OperationBtpSummary[]; total: number; page: number; pageSize: number }>(
        query,
      );
      console.info('[Radar] Réponse API complète:', data);
      setItems(data.items);
      setTotal(data.total);
      setSelected((prev) => (prev && data.items.some((i) => i.id === prev.id) ? prev : (data.items[0] ?? null)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors du chargement des opérations';
      console.error('[Radar] Échec chargement opérations:', err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [page, search, codeDepartement, stade, famille, year, month, only5m, includeUnknownAmount]);

  useEffect(() => {
    if (!hydrated) return;
    loadOperations();
  }, [hydrated, loadOperations]);

  async function handleSyncBoamp() {
    setSyncing(true);
    setError(null);
    console.info('[Radar] Clic Synchroniser BOAMP (limit=25)');
    try {
      const res = await apiFetch<{ fetched: number; created: number; skipped: number }>(
        '/ingestion/boamp/sync?limit=25',
        { method: 'POST' },
      );
      console.info('[Radar] Résultat sync BOAMP:', res);
      await loadOperations();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la synchronisation BOAMP';
      console.error('[Radar] Échec sync BOAMP:', err);
      setError(msg);
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:grid-cols-[240px_1fr_340px]">
      {/* Sidebar Filtres (Prop 2B) */}
      <aside className="border-r border-slate-200 bg-white p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Filtres Radar</h2>
          <span className="font-mono-tabular text-xs font-semibold text-slate-700">{total} ops</span>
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
              placeholder="Objet, acheteur, ville..."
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
            placeholder="Ex: 21, 69, 75..."
            className="font-mono-tabular w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Stade</label>
          <select
            value={stade}
            onChange={(e) => {
              setPage(1);
              setStade(e.target.value);
            }}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
          >
            <option value="">Tous les stades</option>
            {Object.values(StadeOperation).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">Famille BOAMP</label>
          <select
            value={famille}
            onChange={(e) => {
              setPage(1);
              setFamille(e.target.value);
            }}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-600"
          >
            <option value="">Toutes les familles</option>
            <option value="JOUE">JOUE (Marchés européens)</option>
            <option value="FNS">FNS (90 k€ à seuil UE)</option>
            <option value="MAPA">MAPA (&lt; 90 k€)</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Année</label>
            <select
              aria-label="Filtrer par année"
              value={year}
              onChange={(e) => {
                const nextYear = e.target.value;
                setPage(1);
                setYear(nextYear);
                if (!nextYear) setMonth('');
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-blue-600"
            >
              <option value="">Toutes</option>
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Mois</label>
            <select
              aria-label="Filtrer par mois"
              value={month}
              onChange={(e) => {
                const nextMonth = e.target.value;
                setPage(1);
                setMonth(nextMonth);
                if (nextMonth && !year) {
                  setYear(String(new Date().getUTCFullYear()));
                }
              }}
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-blue-600"
            >
              <option value="">Tous</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-4">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={only5m}
              onChange={(e) => {
                setPage(1);
                setOnly5m(e.target.checked);
              }}
            />
            Uniquement &gt; 5 M€
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={includeUnknownAmount}
              onChange={(e) => {
                setPage(1);
                setIncludeUnknownAmount(e.target.checked);
              }}
            />
            Inclure montants inconnus
          </label>
        </div>

        <button
          onClick={() => loadOperations()}
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <Search className="h-3.5 w-3.5" />
          Rechercher
        </button>

        <button
          onClick={handleSyncBoamp}
          disabled={syncing}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation...' : 'Synchroniser BOAMP'}
        </button>
      </aside>

      {/* Liste centrale des OperationBTP */}
      <section className="space-y-3 p-5">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        {loading ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Chargement des opérations BTP...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Aucune opération trouvée pour ces filtres.
            {only5m && !includeUnknownAmount && (
              <span className="mt-1 block text-xs text-slate-400">
                Astuce : cochez « Inclure montants inconnus » pour voir les avis BOAMP sans montant avant croisement DECP.
              </span>
            )}
          </div>
        ) : (
          <>
            {items.map((op) => {
              const badge = STADE_BADGE[op.stade];
              const isSelected = selected?.id === op.id;
              const potential = estimateOperationPotential(op);
              return (
                <div
                  key={op.id}
                  onClick={() => setSelected(op)}
                  className={`cursor-pointer rounded-lg border bg-white p-4 transition ${
                    isSelected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.classes}`}>
                        {badge.label}
                      </span>
                      {op.famille && (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {op.famille}
                        </span>
                      )}
                      {potential && (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${POTENTIAL_BADGE[potential].classes}`}
                        >
                          {POTENTIAL_BADGE[potential].label}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-slate-900">
                      {formatMontantEur(op.montantTotal)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{op.objet}</h3>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>{op.nomAcheteur}</span>
                    {op.codeDepartement && <span className="font-mono-tabular">Dépt {op.codeDepartement}</span>}
                    {op.dateLimiteReponse && (
                      <span className="font-mono-tabular text-amber-700">
                        Limite {new Date(op.dateLimiteReponse).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                    <span className="font-mono-tabular">{op.lotsCount} lots</span>
                    <span className="font-mono-tabular">{op.avisCount} avis</span>
                  </div>
                </div>
              );
            })}

            {/* Pagination par 5 résultats */}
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

      {/* Split Drawer Aperçu latéral (Prop 2B) */}
      <aside className="border-l border-slate-200 bg-white p-5">
        {selected ? (
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Aperçu Rapide</div>
              <h3 className="mt-1 text-base font-bold text-slate-900">{selected.objet}</h3>
              <p className="mt-1 text-xs text-slate-500">{selected.nomAcheteur}</p>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Montant</span>
                <span className="font-mono-tabular font-semibold">{formatMontantEur(selected.montantTotal)}</span>
              </div>
              {(() => {
                const potential = estimateOperationPotential(selected);
                if (!potential) return null;
                return (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Potentiel estimé</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${POTENTIAL_BADGE[potential].classes}`}
                    >
                      {POTENTIAL_BADGE[potential].label}
                    </span>
                  </div>
                );
              })()}
              <div className="flex justify-between">
                <span className="text-slate-500">Département</span>
                <span className="font-mono-tabular">{selected.codeDepartement ?? 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">CPV</span>
                <span className="font-mono-tabular">{selected.cpvCodes.join(', ') || 'N/A'}</span>
              </div>
              {(selected.familleLibelle || selected.famille) && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Famille</span>
                  <span className="text-right font-medium text-slate-800">
                    {selected.familleLibelle ?? selected.famille}
                  </span>
                </div>
              )}
              {selected.procedureLibelle && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Procédure</span>
                  <span className="text-right text-slate-800">{selected.procedureLibelle}</span>
                </div>
              )}
              {selected.dateLimiteReponse && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Date limite</span>
                  <span className="font-mono-tabular font-semibold text-amber-700">
                    {new Date(selected.dateLimiteReponse).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              )}
              {selected.contactNom && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Contact</span>
                  <span className="text-right text-slate-800">{selected.contactNom}</span>
                </div>
              )}
              {selected.contactEmail && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Email</span>
                  <span className="truncate text-right text-slate-800">{selected.contactEmail}</span>
                </div>
              )}
            </div>

            {(selected.urlAvis || selected.urlProfilAcheteur) && (
              <div className="flex flex-wrap gap-2 text-xs">
                {selected.urlAvis && (
                  <a
                    href={selected.urlAvis}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Avis BOAMP ↗
                  </a>
                )}
                {selected.urlProfilAcheteur && (
                  <a
                    href={selected.urlProfilAcheteur}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    DCE / Acheteur ↗
                  </a>
                )}
              </div>
            )}

            <Link
              href={`/operations/${selected.id}`}
              className="block w-full rounded-md bg-blue-600 py-2 text-center text-xs font-semibold text-white hover:bg-blue-700"
            >
              Ouvrir Fiche 360° →
            </Link>
          </div>
        ) : (
          <div className="text-xs text-slate-400">Sélectionnez une opération pour afficher son aperçu.</div>
        )}
      </aside>
    </div>
  );
}
