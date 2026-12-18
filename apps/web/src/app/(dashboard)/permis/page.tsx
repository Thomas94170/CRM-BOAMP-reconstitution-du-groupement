'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, ExternalLink, MapPin, RefreshCw, Search, UserCheck, X } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface PermisSitadelItem {
  id: string;
  numDau: string;
  typeDau: string;
  statut: string;
  natureProjet: string;
  surfaceCreee: number;
  nbLogements: number;
  codeDepartement: string;
  departement: string | null;
  commune: string | null;
  codePostal: string | null;
  adresse: string | null;
  sirenDemandeur: string | null;
  denominationDemandeur: string | null;
  dateDepot: string | null;
  dateAutorisation: string | null;
}

interface PermisSitadelDetail extends PermisSitadelItem {
  donneesBrutes: Record<string, unknown> | null;
  details: {
    surfaces: {
      habitation: number;
      bureaux: number;
      commerce: number;
      industrie: number;
      entrepot: number;
      hebergement: number;
      servicePublic: number;
    };
    travaux: {
      extension: boolean;
      surelevation: boolean;
      niveauxSupp: boolean;
      nbNiveauxMax: number;
      recoursArchitecte: boolean;
      superficieTerrain: number;
    };
    cadastre: string | null;
    jalons: {
      depot: string | null;
      autorisation: string | null;
      ouvertureChantierDoc: string | null;
      achevementDaact: string | null;
    };
  };
  entrepriseInfo: {
    nomComplet: string | null;
    naf: string | null;
    adresseSiege: string | null;
    dirigeants: string[];
  } | null;
}

interface SitadelListResponse {
  data: PermisSitadelItem[];
  total: number;
  page: number;
  limit: number;
}

const STATUT_BADGES: Record<string, string> = {
  DEPOSE: 'bg-amber-100 text-amber-800',
  AUTORISE: 'bg-emerald-100 text-emerald-800',
  COMMENCE: 'bg-blue-100 text-blue-800',
  ACHEVE: 'bg-slate-100 text-slate-700',
  AUTRE: 'bg-slate-100 text-slate-600',
};

const SURFACE_LABELS: Array<{ key: keyof PermisSitadelDetail['details']['surfaces']; label: string }> = [
  { key: 'habitation', label: 'Habitation' },
  { key: 'bureaux', label: 'Bureaux' },
  { key: 'commerce', label: 'Commerce' },
  { key: 'industrie', label: 'Industrie' },
  { key: 'entrepot', label: 'Entrepôt' },
  { key: 'hebergement', label: 'Hébergement / Hôtel' },
  { key: 'servicePublic', label: 'Service public' },
];

export default function PermisSitadelPage() {
  const [items, setItems] = useState<PermisSitadelItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [departement, setDepartement] = useState('');
  const [statut, setStatut] = useState('');
  const [natureProjet, setNatureProjet] = useState('');
  const [surfaceMin, setSurfaceMin] = useState('');
  const [onlyWithSiren, setOnlyWithSiren] = useState(false);
  const [search, setSearch] = useState('');

  const [selectedDetail, setSelectedDetail] = useState<PermisSitadelDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  const fetchPermis = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (departement.trim()) params.set('departement', departement.trim());
      if (statut) params.set('statut', statut);
      if (natureProjet) params.set('natureProjet', natureProjet);
      if (surfaceMin.trim()) params.set('surfaceMin', surfaceMin.trim());
      if (onlyWithSiren) params.set('onlyWithSiren', 'true');
      if (search.trim()) params.set('search', search.trim());

      const payload = await apiFetch<SitadelListResponse>(`/sitadel?${params.toString()}`);
      setItems(payload.data);
      setTotal(payload.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des permis');
    } finally {
      setLoading(false);
    }
  }, [page, departement, statut, natureProjet, surfaceMin, onlyWithSiren, search]);

  useEffect(() => {
    void fetchPermis();
  }, [fetchPermis]);

  async function handleSync() {
    setSyncing(true);
    setSyncMessage(null);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (departement.trim()) params.set('departement', departement.trim());
      const result = await apiFetch<{
        fetched: number;
        created: number;
        updated: number;
        millesime: string;
      }>(`/ingestion/sitadel/sync?${params.toString()}`, {
        method: 'POST',
      });
      setSyncMessage(
        `Sitadel (${result.millesime}) : ${result.fetched} lus, ${result.created} créés, ${result.updated} mis à jour.`,
      );
      setPage(1);
      await fetchPermis();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la synchronisation Sitadel');
    } finally {
      setSyncing(false);
    }
  }

  async function openDetail(id: string) {
    setDetailLoading(true);
    setShowRawJson(false);
    try {
      const detail = await apiFetch<PermisSitadelDetail>(`/sitadel/${id}`);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger le détail du permis');
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Building2 className="h-5 w-5 text-blue-600" />
            Permis de construire (Sitadel)
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Open Data SDES / DiDo — Cliquez sur un permis pour explorer ses surfaces détaillées, jalons et demandeur.
          </p>
        </div>

        <button
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation...' : 'Synchroniser Sitadel'}
        </button>
      </div>

      {syncMessage && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {syncMessage}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Département</label>
            <input
              type="text"
              placeholder="ex: 75, 69..."
              value={departement}
              onChange={(e) => {
                setPage(1);
                setDepartement(e.target.value);
              }}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Nature projet</label>
            <select
              value={natureProjet}
              onChange={(e) => {
                setPage(1);
                setNatureProjet(e.target.value);
              }}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            >
              <option value="">Toutes natures</option>
              <option value="NON_RESIDENTIEL">Locaux non résidentiels</option>
              <option value="LOGEMENT">Logements</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Statut</label>
            <select
              value={statut}
              onChange={(e) => {
                setPage(1);
                setStatut(e.target.value);
              }}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            >
              <option value="">Tous statuts</option>
              <option value="DEPOSE">Déposé</option>
              <option value="AUTORISE">Autorisé</option>
              <option value="COMMENCE">Commencé</option>
              <option value="ACHEVE">Achevé</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Surface min (m²)</label>
            <input
              type="number"
              min={0}
              placeholder="ex: 500"
              value={surfaceMin}
              onChange={(e) => {
                setPage(1);
                setSurfaceMin(e.target.value);
              }}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Recherche</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Commune, N° DAU, demandeur..."
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={onlyWithSiren}
            onChange={(e) => {
              setPage(1);
              setOnlyWithSiren(e.target.checked);
            }}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <UserCheck className="h-3.5 w-3.5 text-blue-600" />
          Uniquement les demandeurs identifiés (SIREN / personnes morales)
        </label>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>
            <strong>{total}</strong> permis trouvé(s)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-200 px-2 py-1 text-xs disabled:opacity-40"
            >
              Précédent
            </button>
            <span>Page {page}</span>
            <button
              disabled={page * 25 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-200 px-2 py-1 text-xs disabled:opacity-40"
            >
              Suivant
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Chargement des permis Sitadel...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucun permis trouvé. Cliquez sur « Synchroniser Sitadel » pour importer des données.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">N° Permis</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-4 py-2.5">Nature</th>
                  <th className="px-4 py-2.5">Surface / Lots</th>
                  <th className="px-4 py-2.5">Localisation</th>
                  <th className="px-4 py-2.5">Demandeur</th>
                  <th className="px-4 py-2.5">Dates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => void openDetail(item.id)}
                    className="cursor-pointer transition hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold text-blue-700">
                      {item.numDau}
                      <div className="text-[10px] font-normal text-slate-500">{item.typeDau}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          STATUT_BADGES[item.statut] ?? STATUT_BADGES.AUTRE
                        }`}
                      >
                        {item.statut}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.natureProjet === 'NON_RESIDENTIEL' ? 'Non résidentiel' : 'Logement'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.surfaceCreee.toLocaleString('fr-FR')} m²
                      {item.nbLogements > 0 && (
                        <div className="text-[10px] font-normal text-slate-500">
                          {item.nbLogements} logement(s)
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-medium">
                        {item.codeDepartement} — {item.commune ?? 'Commune NC'}
                      </div>
                      {item.adresse && <div className="text-[11px] text-slate-500">{item.adresse}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.denominationDemandeur ?? (
                        <span className="text-slate-400">Particulier / NC</span>
                      )}
                      {item.sirenDemandeur && (
                        <div className="font-mono text-[10px] text-slate-500">
                          SIREN {item.sirenDemandeur}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      {item.dateAutorisation && (
                        <div>Autorisé : {new Date(item.dateAutorisation).toLocaleDateString('fr-FR')}</div>
                      )}
                      {item.dateDepot && (
                        <div className="text-slate-400">
                          Dépôt : {new Date(item.dateDepot).toLocaleDateString('fr-FR')}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(detailLoading || selectedDetail) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
          <div className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="font-mono text-sm font-bold text-slate-900">
                  {selectedDetail ? `${selectedDetail.typeDau} ${selectedDetail.numDau}` : 'Chargement...'}
                </h2>
                {selectedDetail && (
                  <p className="text-xs text-slate-500">
                    {selectedDetail.codeDepartement} — {selectedDetail.commune ?? 'Commune NC'}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSelectedDetail(null)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading && !selectedDetail ? (
              <div className="p-8 text-center text-xs text-slate-500">Chargement des détails...</div>
            ) : (
              selectedDetail && (
                <div className="space-y-6 p-6 text-xs">
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Jalons du chantier
                    </h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {[
                        { label: 'Dépôt', val: selectedDetail.details.jalons.depot },
                        { label: 'Autorisation', val: selectedDetail.details.jalons.autorisation },
                        { label: 'Ouverture (DOC)', val: selectedDetail.details.jalons.ouvertureChantierDoc },
                        { label: 'Achèvement (DAACT)', val: selectedDetail.details.jalons.achevementDaact },
                      ].map((step) => (
                        <div key={step.label} className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                          <div className="text-[10px] text-slate-500">{step.label}</div>
                          <div className="mt-0.5 font-semibold text-slate-900">
                            {step.val ? new Date(step.val).toLocaleDateString('fr-FR') : '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Surfaces créées par destination ({selectedDetail.surfaceCreee.toLocaleString('fr-FR')} m² total)
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {SURFACE_LABELS.map(({ key, label }) => {
                        const val = selectedDetail.details.surfaces[key];
                        return (
                          <div
                            key={key}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                              val > 0 ? 'border-blue-200 bg-blue-50/50' : 'border-slate-100 bg-white text-slate-400'
                            }`}
                          >
                            <span>{label}</span>
                            <span className="font-semibold">{val.toLocaleString('fr-FR')} m²</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedDetail.details.travaux.recoursArchitecte && (
                        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800">
                          Architecte requis
                        </span>
                      )}
                      {selectedDetail.details.travaux.extension && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                          Extension
                        </span>
                      )}
                      {selectedDetail.details.travaux.surelevation && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                          Surélévation
                        </span>
                      )}
                      {selectedDetail.details.travaux.nbNiveauxMax > 0 && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          {selectedDetail.details.travaux.nbNiveauxMax} niveau(x)
                        </span>
                      )}
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Localisation & Cadastre
                    </h3>
                    <div className="rounded-md border border-slate-200 p-3">
                      <div className="flex items-start gap-2 text-slate-800">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                        <div>
                          <div className="font-medium">
                            {selectedDetail.adresse ?? 'Adresse précise NC'} — {selectedDetail.codePostal ?? ''}{' '}
                            {selectedDetail.commune ?? ''}
                          </div>
                          {selectedDetail.details.cadastre && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Parcelle cadastrale : {selectedDetail.details.cadastre}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            [selectedDetail.adresse, selectedDetail.codePostal, selectedDetail.commune]
                              .filter(Boolean)
                              .join(' '),
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={`https://www.geoportail.gouv.fr/carte?c=${encodeURIComponent(
                            [selectedDetail.adresse, selectedDetail.commune].filter(Boolean).join(' '),
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Géoportail <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Demandeur / Maître d&apos;ouvrage
                    </h3>
                    <div className="rounded-md border border-slate-200 p-3">
                      {selectedDetail.sirenDemandeur || selectedDetail.denominationDemandeur ? (
                        <div className="space-y-1">
                          <div className="font-semibold text-slate-900">
                            {selectedDetail.entrepriseInfo?.nomComplet ??
                              selectedDetail.denominationDemandeur ??
                              'Entreprise'}
                          </div>
                          {selectedDetail.sirenDemandeur && (
                            <div className="font-mono text-[11px] text-slate-600">
                              SIREN : {selectedDetail.sirenDemandeur}
                              {selectedDetail.entrepriseInfo?.naf ? ` · NAF ${selectedDetail.entrepriseInfo.naf}` : ''}
                            </div>
                          )}
                          {selectedDetail.entrepriseInfo?.adresseSiege && (
                            <div className="text-[11px] text-slate-500">
                              Siège : {selectedDetail.entrepriseInfo.adresseSiege}
                            </div>
                          )}
                          {selectedDetail.entrepriseInfo && selectedDetail.entrepriseInfo.dirigeants.length > 0 && (
                            <div className="pt-1">
                              <div className="text-[10px] font-semibold uppercase text-slate-500">Dirigeants</div>
                              <ul className="mt-0.5 list-disc pl-4 text-[11px] text-slate-700">
                                {selectedDetail.entrepriseInfo.dirigeants.map((d, idx) => (
                                  <li key={`${d}-${idx}`}>{d}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-slate-500">
                          Particulier ou demandeur non communiqué dans l&apos;Open Data Sitadel (RGPD).
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="space-y-2">
                    <button
                      onClick={() => setShowRawJson((v) => !v)}
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      {showRawJson ? 'Masquer le JSON brut Sitadel' : 'Inspecter le JSON brut Sitadel'}
                    </button>
                    {showRawJson && (
                      <pre className="max-h-72 overflow-auto rounded-md bg-slate-900 p-3 text-[10px] text-slate-100">
                        {JSON.stringify(selectedDetail.donneesBrutes, null, 2)}
                      </pre>
                    )}
                  </section>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
