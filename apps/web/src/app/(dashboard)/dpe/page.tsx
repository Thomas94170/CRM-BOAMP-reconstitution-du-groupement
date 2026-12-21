'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Flame, MapPin, RefreshCw, Search, X } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface BienDpeItem {
  id: string;
  numeroDpe: string;
  categorie: string;
  etiquetteDpe: string;
  etiquetteGes: string | null;
  typeBatiment: string | null;
  secteurActivite: string | null;
  surface: number;
  anneeConstruction: number | null;
  energieChauffage: string | null;
  consoKwhEpM2An: number | null;
  codeDepartement: string;
  codePostal: string | null;
  commune: string | null;
  adresse: string | null;
  dateEtablissement: string | null;
}

interface BienDpeDetail extends BienDpeItem {
  donneesBrutes: Record<string, unknown> | null;
  details: {
    isolation: {
      enveloppe: string | null;
      murs: string | null;
      menuiseries: string | null;
      plancherBas: string | null;
    };
    deperditions: {
      murs: number | null;
      planchersBas: number | null;
      planchersHauts: number | null;
      baiesVitrees: number | null;
    };
    coutsAnnuels: {
      total5Usages: number | null;
      chauffage: number | null;
    };
    geopoint: string | null;
    periodeConstruction: string | null;
    methodeDpe: string | null;
  };
  entreprisesAdresse: Array<{
    siren: string;
    nomComplet: string;
    naf: string | null;
    adresse: string | null;
    dirigeants: string[];
  }>;
  totalEntreprisesAdresse: number;
}

interface DpeListResponse {
  data: BienDpeItem[];
  total: number;
  page: number;
  limit: number;
}

const DPE_BADGES: Record<string, string> = {
  G: 'bg-red-600 text-white',
  F: 'bg-orange-500 text-white',
  E: 'bg-amber-400 text-slate-900',
};

export default function DpeRenovationPage() {
  const [items, setItems] = useState<BienDpeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [departement, setDepartement] = useState('');
  const [etiquetteDpe, setEtiquetteDpe] = useState('');
  const [categorie, setCategorie] = useState('');
  const [energie, setEnergie] = useState('');
  const [surfaceMin, setSurfaceMin] = useState('');
  const [search, setSearch] = useState('');

  const [selectedDetail, setSelectedDetail] = useState<BienDpeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  const fetchDpe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25' });
      if (departement.trim()) params.set('departement', departement.trim());
      if (etiquetteDpe) params.set('etiquetteDpe', etiquetteDpe);
      if (categorie) params.set('categorie', categorie);
      if (energie.trim()) params.set('energie', energie.trim());
      if (surfaceMin.trim()) params.set('surfaceMin', surfaceMin.trim());
      if (search.trim()) params.set('search', search.trim());

      const payload = await apiFetch<DpeListResponse>(`/dpe-ademe?${params.toString()}`);
      setItems(payload.data);
      setTotal(payload.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement des DPE');
    } finally {
      setLoading(false);
    }
  }, [page, departement, etiquetteDpe, categorie, energie, surfaceMin, search]);

  useEffect(() => {
    void fetchDpe();
  }, [fetchDpe]);

  async function handleSync() {
    setSyncing(true);
    setSyncMessage(null);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (departement.trim()) params.set('departement', departement.trim());
      if (etiquetteDpe) params.set('etiquettes', etiquetteDpe);
      if (categorie) params.set('categorie', categorie);

      const result = await apiFetch<{
        fetched: number;
        created: number;
        updated: number;
      }>(`/ingestion/dpe-ademe/sync?${params.toString()}`, {
        method: 'POST',
      });
      setSyncMessage(
        `ADEME DPE : ${result.fetched} lus, ${result.created} créés, ${result.updated} mis à jour.`,
      );
      setPage(1);
      await fetchDpe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la synchronisation ADEME');
    } finally {
      setSyncing(false);
    }
  }

  async function openDetail(id: string) {
    setDetailLoading(true);
    setShowRawJson(false);
    try {
      const detail = await apiFetch<BienDpeDetail>(`/dpe-ademe/${id}`);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger la fiche DPE');
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Flame className="h-5 w-5 text-orange-600" />
            Rénovation énergétique (DPE ADEME)
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Open Data ADEME — Passoires thermiques (E, F, G) en logements et bâtiments tertiaires. Cliquez sur une ligne pour voir l&apos;isolation et les déperditions.
          </p>
        </div>

        <button
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronisation...' : 'Synchroniser DPE ADEME'}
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

      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Département</label>
          <input
            type="text"
            placeholder="ex: 75, 92..."
            value={departement}
            onChange={(e) => {
              setPage(1);
              setDepartement(e.target.value);
            }}
            className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Catégorie</label>
          <select
            value={categorie}
            onChange={(e) => {
              setPage(1);
              setCategorie(e.target.value);
            }}
            className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
          >
            <option value="">Logement & Tertiaire</option>
            <option value="TERTIAIRE">Tertiaire (bureaux, ERP...)</option>
            <option value="LOGEMENT">Logement</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Étiquette DPE</label>
          <select
            value={etiquetteDpe}
            onChange={(e) => {
              setPage(1);
              setEtiquetteDpe(e.target.value);
            }}
            className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
          >
            <option value="">E, F et G</option>
            <option value="G">G uniquement</option>
            <option value="F">F uniquement</option>
            <option value="F,G">F et G (passoires)</option>
            <option value="E">E uniquement</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Énergie chauffage</label>
          <input
            type="text"
            placeholder="Gaz, Fioul, Élec..."
            value={energie}
            onChange={(e) => {
              setPage(1);
              setEnergie(e.target.value);
            }}
            className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Surface min (m²)</label>
          <input
            type="number"
            min={0}
            placeholder="ex: 300"
            value={surfaceMin}
            onChange={(e) => {
              setPage(1);
              setSurfaceMin(e.target.value);
            }}
            className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">Recherche</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Commune, adresse, N°..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          <span>
            <strong>{total}</strong> bien(s) détecté(s)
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
          <div className="p-8 text-center text-xs text-slate-500">Chargement des diagnostics DPE...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Aucun bien DPE trouvé. Cliquez sur « Synchroniser DPE ADEME » pour importer des données.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">DPE / GES</th>
                  <th className="px-4 py-2.5">Type / Secteur</th>
                  <th className="px-4 py-2.5">Surface & Conso</th>
                  <th className="px-4 py-2.5">Énergie</th>
                  <th className="px-4 py-2.5">Localisation</th>
                  <th className="px-4 py-2.5">Date DPE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => void openDetail(item.id)}
                    className="cursor-pointer transition hover:bg-orange-50/40"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded font-bold ${
                            DPE_BADGES[item.etiquetteDpe] ?? 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {item.etiquetteDpe}
                        </span>
                        {item.etiquetteGes && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            GES {item.etiquetteGes}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">{item.numeroDpe}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-medium capitalize">
                        {item.categorie === 'TERTIAIRE' ? 'Tertiaire' : item.typeBatiment ?? 'Logement'}
                      </div>
                      {item.secteurActivite && (
                        <div className="text-[11px] text-slate-500">{item.secteurActivite}</div>
                      )}
                      {item.anneeConstruction && (
                        <div className="text-[10px] text-slate-400">Construit : {item.anneeConstruction}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {item.surface.toLocaleString('fr-FR')} m²
                      {item.consoKwhEpM2An !== null && (
                        <div className="text-[11px] font-normal text-slate-500">
                          {item.consoKwhEpM2An} kWhEP/m²/an
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.energieChauffage ?? 'NC'}</td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-medium">
                        {item.codeDepartement} — {item.commune ?? 'Commune NC'}
                      </div>
                      {item.adresse && <div className="text-[11px] text-slate-500">{item.adresse}</div>}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {item.dateEtablissement
                        ? new Date(item.dateEtablissement).toLocaleDateString('fr-FR')
                        : '—'}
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
                  {selectedDetail ? `DPE ${selectedDetail.numeroDpe}` : 'Chargement...'}
                </h2>
                {selectedDetail && (
                  <p className="text-xs text-slate-500">
                    Étiquette {selectedDetail.etiquetteDpe} · {selectedDetail.surface.toLocaleString('fr-FR')} m² ·{' '}
                    {selectedDetail.commune ?? ''}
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
              <div className="p-8 text-center text-xs text-slate-500">Chargement de la fiche DPE...</div>
            ) : (
              selectedDetail && (
                <div className="space-y-6 p-6 text-xs">
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Qualité d&apos;isolation & Travaux potentiels
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: 'Enveloppe globale', val: selectedDetail.details.isolation.enveloppe },
                        { label: 'Murs (ITE/ITI)', val: selectedDetail.details.isolation.murs },
                        { label: 'Menuiseries / Fenêtres', val: selectedDetail.details.isolation.menuiseries },
                        { label: 'Plancher bas', val: selectedDetail.details.isolation.plancherBas },
                      ].map((row) => (
                        <div key={row.label} className="rounded-md border border-slate-200 p-2.5">
                          <div className="text-[10px] text-slate-500">{row.label}</div>
                          <div className="mt-0.5 font-semibold capitalize text-slate-900">
                            {row.val ?? 'Non renseigné'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {(selectedDetail.details.coutsAnnuels.total5Usages !== null ||
                    selectedDetail.details.coutsAnnuels.chauffage !== null) && (
                    <section className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Coûts énergétiques annuels estimés
                      </h3>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-md border border-orange-200 bg-orange-50/50 p-3">
                          <div className="text-[10px] text-slate-600">Total 5 usages / an</div>
                          <div className="mt-0.5 text-sm font-bold text-slate-900">
                            {selectedDetail.details.coutsAnnuels.total5Usages !== null
                              ? `${selectedDetail.details.coutsAnnuels.total5Usages.toLocaleString('fr-FR')} €`
                              : '—'}
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-200 p-3">
                          <div className="text-[10px] text-slate-600">Chauffage / an</div>
                          <div className="mt-0.5 text-sm font-bold text-slate-900">
                            {selectedDetail.details.coutsAnnuels.chauffage !== null
                              ? `${selectedDetail.details.coutsAnnuels.chauffage.toLocaleString('fr-FR')} €`
                              : '—'}
                          </div>
                        </div>
                      </div>
                    </section>
                  )}

                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Localisation
                    </h3>
                    <div className="rounded-md border border-slate-200 p-3">
                      <div className="flex items-start gap-2 text-slate-800">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
                        <div>
                          <div className="font-medium">
                            {selectedDetail.adresse ?? 'Adresse NC'} — {selectedDetail.codePostal ?? ''}{' '}
                            {selectedDetail.commune ?? ''}
                          </div>
                          {selectedDetail.details.periodeConstruction && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Période : {selectedDetail.details.periodeConstruction}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            selectedDetail.details.geopoint ||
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
                      </div>
                    </div>
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Entreprises / Décideurs à cette adresse
                      {selectedDetail.entreprisesAdresse.length > 0 && (
                        <span className="ml-1.5 font-normal text-slate-400">
                          ({selectedDetail.entreprisesAdresse.length}
                          {selectedDetail.totalEntreprisesAdresse > selectedDetail.entreprisesAdresse.length
                            ? ` sur ${selectedDetail.totalEntreprisesAdresse}`
                            : ''})
                        </span>
                      )}
                    </h3>
                    {selectedDetail.categorie === 'TERTIAIRE' ||
                    selectedDetail.typeBatiment?.toLowerCase() === 'immeuble' ? (
                      selectedDetail.entreprisesAdresse.length > 0 ? (
                        <div className="space-y-2">
                          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                            {selectedDetail.entreprisesAdresse.map((ent) => (
                              <div key={ent.siren} className="rounded-md border border-slate-200 p-3">
                                <div className="font-semibold text-slate-900">{ent.nomComplet}</div>
                                <div className="font-mono text-[11px] text-slate-600">
                                  SIREN : {ent.siren}
                                  {ent.naf ? ` · NAF ${ent.naf}` : ''}
                                </div>
                                {ent.adresse && (
                                  <div className="mt-0.5 text-[11px] text-slate-500">{ent.adresse}</div>
                                )}
                                {ent.dirigeants.length > 0 && (
                                  <ul className="mt-1 list-disc pl-4 text-[11px] text-slate-700">
                                    {ent.dirigeants.map((d, idx) => (
                                      <li key={`${d}-${idx}`}>{d}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </div>
                          {selectedDetail.totalEntreprisesAdresse > selectedDetail.entreprisesAdresse.length && (
                            <a
                              href={`https://annuaire-entreprises.data.gouv.fr/rechercher?terme=${encodeURIComponent(
                                [selectedDetail.adresse, selectedDetail.codePostal, selectedDetail.commune]
                                  .filter(Boolean)
                                  .join(' '),
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                            >
                              Voir les {selectedDetail.totalEntreprisesAdresse} résultats sur l&apos;Annuaire des Entreprises
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ) : (
                        <div className="rounded-md border border-slate-200 p-3 text-slate-500">
                          Aucune entreprise ou SCI identifiée à cette adresse exacte dans la base Sirene.
                        </div>
                      )
                    ) : (
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-slate-600">
                        Bien résidentiel individuel (particulier) : aucune identité nominative communiquée (RGPD).
                        Exploitable pour du ciblage géographique / boîtage local.
                      </div>
                    )}
                  </section>

                  <section className="space-y-2">
                    <button
                      onClick={() => setShowRawJson((v) => !v)}
                      className="text-[11px] font-semibold text-orange-600 hover:underline"
                    >
                      {showRawJson ? 'Masquer le JSON brut ADEME' : 'Inspecter le JSON brut ADEME'}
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
