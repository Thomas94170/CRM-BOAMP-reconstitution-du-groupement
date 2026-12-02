'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  AlertTriangle,
  Building2,
  Copy,
  Download,
  ExternalLink,
  Lock,
  MapPin,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { buildLinkedInBooleanQuery, formatMontantEur, OperationBtpDetail } from '@crm/shared';
import { apiFetch } from '@/lib/api-client';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

type TabKey = 'equipe' | 'lots' | 'timeline';

const ROLE_BADGE: Record<string, string> = {
  MANDATAIRE: 'bg-blue-50 text-blue-700 border-blue-200',
  COTRAITANT_ARCHI: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  BET: 'bg-slate-100 text-slate-700 border-slate-300',
  MOEX: 'bg-purple-50 text-purple-700 border-purple-200',
  ACHETEUR: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export default function OperationDetailPage() {
  const params = useParams<{ id: string }>();
  const [operation, setOperation] = useState<OperationBtpDetail | null>(null);
  const [tab, setTab] = useState<TabKey>('equipe');
  const [loading, setLoading] = useState(true);
  const [resolvingAgences, setResolvingAgences] = useState(false);
  const [copiedIntervenantId, setCopiedIntervenantId] = useState<string | null>(null);
  const [contactNom, setContactNom] = useState('');
  const [contactPoste, setContactPoste] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTel, setContactTel] = useState('');
  const [contactLinkedin, setContactLinkedin] = useState('');
  const [contactAgenceId, setContactAgenceId] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const loadOperation = useCallback(async (id: string) => {
    const data = await apiFetch<OperationBtpDetail>(`/operations/${id}`);
    setOperation(data);
  }, []);

  useEffect(() => {
    if (!params?.id) return;
    setLoading(true);
    loadOperation(params.id).finally(() => setLoading(false));
  }, [params?.id, loadOperation]);

  const handleResolveAgences = async () => {
    if (!operation) return;
    setResolvingAgences(true);
    try {
      await apiFetch(`/operations/${operation.id}/resolve-agences`, { method: 'POST' });
      await loadOperation(operation.id);
    } finally {
      setResolvingAgences(false);
    }
  };

  const handleAssignAgence = async (intervenantId: string, agenceLocaleId: string) => {
    if (!operation || !agenceLocaleId) return;
    await apiFetch(`/operations/intervenants/${intervenantId}/agence`, {
      method: 'PATCH',
      body: JSON.stringify({ agenceLocaleId }),
    });
    await loadOperation(operation.id);
  };

  const handleCopyLinkedin = async (intervenantId: string, query: string) => {
    await navigator.clipboard?.writeText(query);
    setCopiedIntervenantId(intervenantId);
    setTimeout(() => setCopiedIntervenantId((prev) => (prev === intervenantId ? null : prev)), 2000);
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operation || !contactNom.trim()) return;
    setSavingContact(true);
    try {
      await apiFetch('/contacts', {
        method: 'POST',
        body: JSON.stringify({
          operationId: operation.id,
          agenceLocaleId: contactAgenceId || undefined,
          nomComplet: contactNom.trim(),
          poste: contactPoste.trim() || undefined,
          email: contactEmail.trim() || undefined,
          telephone: contactTel.trim() || undefined,
          linkedinUrl: contactLinkedin.trim() || undefined,
        }),
      });
      setContactNom('');
      setContactPoste('');
      setContactEmail('');
      setContactTel('');
      setContactLinkedin('');
      await loadOperation(operation.id);
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    if (!operation) return;
    await apiFetch(`/contacts/${contactId}`, { method: 'DELETE' });
    await loadOperation(operation.id);
  };

  const handleExportCsv = async () => {
    if (!operation) return;
    const response = await fetch(`${API_URL}/operations/${operation.id}/contacts/export.csv`, {
      credentials: 'include',
    });
    if (!response.ok) return;
    const csvText = await response.text();
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `contacts-${operation.id}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Chargement de la Fiche Chantier 360°...</div>;
  }

  if (!operation) {
    return <div className="p-8 text-sm text-red-600">Opération introuvable.</div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" />
        Retour au Radar
      </Link>

      {/* En-tête KPI + Onglets (Prop 3B) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                {operation.stade}
              </span>
              {(operation.familleLibelle || operation.famille) && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {operation.familleLibelle ?? operation.famille}
                </span>
              )}
              {operation.procedureLibelle && (
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
                  {operation.procedureLibelle}
                </span>
              )}
              {operation.codeDepartement && (
                <span className="font-mono-tabular text-xs text-slate-500">
                  Dépt {operation.codeDepartement} · {operation.lieuExecution ?? ''}
                </span>
              )}
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{operation.objet}</h1>
            <p className="text-xs text-slate-500">{operation.nomAcheteur}</p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-600">
              {operation.dateLimiteReponse && (
                <span className="font-mono-tabular font-semibold text-amber-700">
                  Date limite : {new Date(operation.dateLimiteReponse).toLocaleString('fr-FR')}
                </span>
              )}
              {operation.dureeMois && <span className="font-mono-tabular">Durée : {operation.dureeMois} mois</span>}
              {operation.urlAvis && (
                <a
                  href={operation.urlAvis}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Voir avis BOAMP ↗
                </a>
              )}
              {operation.urlProfilAcheteur && (
                <a
                  href={operation.urlProfilAcheteur}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Profil acheteur / DCE ↗
                </a>
              )}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase text-slate-500">Montant Cumulé</div>
            <div className="font-mono-tabular text-2xl font-bold text-slate-900">
              {formatMontantEur(operation.montantTotal)}
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-6 border-t border-slate-100 pt-3">
          <button
            onClick={() => setTab('equipe')}
            className={`border-b-2 pb-2 text-xs font-semibold transition ${
              tab === 'equipe' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Équipe &amp; Décideurs ({operation.intervenants.length})
          </button>
          <button
            onClick={() => setTab('lots')}
            className={`border-b-2 pb-2 text-xs font-semibold transition ${
              tab === 'lots' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Lots &amp; Montants DECP ({operation.lots.length})
          </button>
          <button
            onClick={() => setTab('timeline')}
            className={`border-b-2 pb-2 text-xs font-semibold transition ${
              tab === 'timeline' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Timeline Avis BOAMP ({operation.avis.length})
          </button>
        </div>
      </div>

      {(operation.contactNom ||
        operation.contactEmail ||
        operation.contactTelephone ||
        (operation.descripteurLibelles?.length ?? 0) > 0 ||
        operation.caracteristiques) && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-2">
          {(operation.contactNom || operation.contactEmail || operation.contactTelephone) && (
            <div className="space-y-1 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Contact Acheteur (PRM)
              </div>
              {operation.contactNom && <div className="font-semibold text-slate-900">{operation.contactNom}</div>}
              {operation.contactFonction && <div className="text-slate-600">{operation.contactFonction}</div>}
              <div className="flex flex-wrap gap-3 pt-1 text-slate-700">
                {operation.contactEmail && <span>{operation.contactEmail}</span>}
                {operation.contactTelephone && <span className="font-mono-tabular">{operation.contactTelephone}</span>}
              </div>
            </div>
          )}

          {((operation.descripteurLibelles?.length ?? 0) > 0 || operation.caracteristiques) && (
            <div className="space-y-1.5 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Descripteurs &amp; Périmètre
              </div>
              {(operation.descripteurLibelles?.length ?? 0) > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {operation.descripteurLibelles!.map((lib) => (
                    <span
                      key={lib}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {lib}
                    </span>
                  ))}
                </div>
              )}
              {operation.caracteristiques && (
                <p className="line-clamp-4 whitespace-pre-line text-slate-600">{operation.caracteristiques}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Contenu Onglet 1 : Grille 3 colonnes Intervenants (Prop 3B) */}
      {tab === 'equipe' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Agences locales résolues via SIREN &amp; proximité chantier (&le; 80 km).
            </p>
            <button
              type="button"
              onClick={handleResolveAgences}
              disabled={resolvingAgences}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              <Building2 className="h-3.5 w-3.5" />
              {resolvingAgences ? 'Résolution en cours...' : 'Résoudre agences locales'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {operation.intervenants.length === 0 ? (
              <div className="col-span-full rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
                Aucun intervenant extrait pour cette opération.
              </div>
            ) : (
              operation.intervenants.map((intervenant) => (
                <div key={intervenant.id} className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        ROLE_BADGE[intervenant.role] ?? 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {intervenant.role}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {intervenant.isSiegeParDefaut && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          SIEGE_PAR_DEFAUT
                        </span>
                      )}
                      {intervenant.verrouilleManuel && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <Lock className="h-2.5 w-2.5" />
                          Verrouillé
                        </span>
                      )}
                      {intervenant.statutVerification === 'A_VERIFIER' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          A_VERIFIER
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-sm font-bold text-slate-900">{intervenant.nomSociete}</div>

                  <div className="font-mono-tabular text-[11px] text-slate-500">
                    {intervenant.siret ? `SIRET ${intervenant.siret}` : 'SIRET non renseigné'}
                  </div>

                  {intervenant.agenceLocale && (
                    <div className="space-y-1 rounded-md border border-slate-100 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                      <div className="font-semibold text-slate-900">
                        {intervenant.agenceLocale.nomCommercial ??
                          intervenant.agenceLocale.commune ??
                          'Agence locale'}
                      </div>
                      {intervenant.agenceLocale.adresse && (
                        <div className="text-slate-600">{intervenant.agenceLocale.adresse}</div>
                      )}
                      {intervenant.distanceKm != null && (
                        <div className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-blue-700">
                          <MapPin className="h-3 w-3" />
                          {intervenant.distanceKm} km du chantier
                        </div>
                      )}
                    </div>
                  )}

                  {intervenant.availableAgences && intervenant.availableAgences.length > 1 && (
                    <div className="pt-1">
                      <select
                        aria-label={`Agence locale pour ${intervenant.nomSociete}`}
                        value={intervenant.agenceLocale?.id ?? ''}
                        onChange={(e) => handleAssignAgence(intervenant.id, e.target.value)}
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                      >
                        {intervenant.availableAgences.map((agence) => (
                          <option key={agence.id} value={agence.id}>
                            {agence.nomCommercial ?? agence.commune ?? agence.siret} ({agence.codeDepartement ?? '—'})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="font-mono-tabular text-[11px] text-slate-400">
                    Confiance : {Math.round(intervenant.confiance * 100)}%
                  </div>

                  {(() => {
                    const linkedin = buildLinkedInBooleanQuery({
                      nomSociete: intervenant.nomSociete,
                      role: intervenant.role,
                      commune: intervenant.agenceLocale?.commune ?? operation.lieuExecution,
                      codeDepartement:
                        intervenant.agenceLocale?.codeDepartement ?? operation.codeDepartement,
                    });
                    return (
                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
                        <button
                          type="button"
                          onClick={() => handleCopyLinkedin(intervenant.id, linkedin.query)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Copy className="h-3 w-3" />
                          {copiedIntervenantId === intervenant.id ? 'Copié !' : 'Copier requête LinkedIn'}
                        </button>
                        <a
                          href={linkedin.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                        >
                          Ouvrir LinkedIn
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    );
                  })()}
                </div>
              ))
            )}
          </div>

          {/* Contacts identifiés & Export CSV (Ticket 07) */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Contacts identifiés ({operation.contacts?.length ?? 0})
                </h2>
                <p className="text-xs text-slate-500">
                  Rattachement par agence locale (dédupliqués par LinkedIn / email) et export CSV avec contexte chantier.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Exporter CSV
              </button>
            </div>

            <form onSubmit={handleCreateContact} className="grid grid-cols-1 gap-2 md:grid-cols-6">
              <input
                type="text"
                required
                placeholder="Nom complet *"
                value={contactNom}
                onChange={(e) => setContactNom(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Poste (ex. Directeur d'agence)"
                value={contactPoste}
                onChange={(e) => setContactPoste(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="email"
                placeholder="Email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder="Téléphone"
                value={contactTel}
                onChange={(e) => setContactTel(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <input
                type="url"
                placeholder="URL LinkedIn"
                value={contactLinkedin}
                onChange={(e) => setContactLinkedin(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs"
              />
              <div className="flex gap-1.5">
                <select
                  aria-label="Agence associée"
                  value={contactAgenceId}
                  onChange={(e) => setContactAgenceId(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">Agence (optionnel)</option>
                  {operation.intervenants
                    .filter((i) => i.agenceLocale)
                    .map((i) => (
                      <option key={i.agenceLocale!.id} value={i.agenceLocale!.id}>
                        {i.agenceLocale!.nomCommercial ?? i.nomSociete}
                      </option>
                    ))}
                </select>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Enregistrer contact
                </button>
              </div>
            </form>

            {(operation.contacts?.length ?? 0) === 0 ? (
              <p className="text-xs text-slate-400">Aucun contact enregistré pour ce chantier.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {operation.contacts!.map((contact) => (
                  <div key={contact.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        {contact.nomComplet}
                        {contact.poste && <span className="ml-2 font-normal text-slate-500">· {contact.poste}</span>}
                      </div>
                      <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                        {contact.agenceLocale && (
                          <span className="font-medium text-blue-700">
                            {contact.agenceLocale.nomCommercial ?? contact.agenceLocale.commune}
                          </span>
                        )}
                        {contact.email && <span>{contact.email}</span>}
                        {contact.telephone && <span className="font-mono-tabular">{contact.telephone}</span>}
                        {contact.linkedinUrl && (
                          <a
                            href={contact.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            Profil LinkedIn ↗
                          </a>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(contact.id)}
                      aria-label={`Supprimer ${contact.nomComplet}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Contenu Onglet 2 : Lots DECP */}
      {tab === 'lots' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5">N° Lot</th>
                <th className="px-4 py-2.5">Intitulé</th>
                <th className="px-4 py-2.5">Titulaire</th>
                <th className="px-4 py-2.5">Montant</th>
              </tr>
            </thead>
            <tbody>
              {operation.lots.map((lot) => (
                <tr key={lot.id} className="border-b border-slate-100">
                  <td className="font-mono-tabular px-4 py-2.5 font-semibold">{lot.numeroLot ?? '—'}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{lot.intitule}</td>
                  <td className="px-4 py-2.5 text-slate-600">{lot.titulaireNom ?? '—'}</td>
                  <td className="font-mono-tabular px-4 py-2.5 font-semibold">{formatMontantEur(lot.montant)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Contenu Onglet 3 : Timeline Avis BOAMP */}
      {tab === 'timeline' && (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          {operation.avis.map((avis) => (
            <div key={avis.id} className="border-l-2 border-blue-600 pl-4 py-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono-tabular font-semibold text-blue-600">{avis.idweb}</span>
                <span className="font-semibold text-slate-900">{avis.nature}</span>
                {avis.famille && (
                  <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {avis.famille}
                  </span>
                )}
                {avis.numeroConsultation && (
                  <span className="font-mono-tabular text-slate-500">N° {avis.numeroConsultation}</span>
                )}
                <span className="font-mono-tabular text-slate-400">
                  {new Date(avis.datePublication).toLocaleDateString('fr-FR')}
                </span>
                {avis.urlAvis && (
                  <a
                    href={avis.urlAvis}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    BOAMP ↗
                  </a>
                )}
              </div>
              <div className="mt-1 text-xs text-slate-600">{avis.objet}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
