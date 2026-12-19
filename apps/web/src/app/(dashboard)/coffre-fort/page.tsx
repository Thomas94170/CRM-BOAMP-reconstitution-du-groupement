'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Download,
  FileCheck2,
  FolderLock,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

type CategorieDocument =
  | 'KBIS'
  | 'URSSAF'
  | 'ATTESTATION_FISCALE'
  | 'ASSURANCE_DECENNALE'
  | 'QUALIFICATION'
  | 'CV_MOYENS'
  | 'AUTRE';

type StatutValidite = 'VALIDE' | 'EXPIRE_BIENTOT' | 'EXPIRE' | 'SANS_EXPIRATION';

interface DocumentItem {
  id: string;
  categorie: CategorieDocument;
  titre: string;
  nomFichier: string;
  tailleOctets: number;
  dateEmission: string | null;
  dateValidite: string | null;
  statutValidite: StatutValidite;
  joursRestants: number | null;
}

interface DocumentsResponse {
  documents: DocumentItem[];
  summary: {
    total: number;
    valide: number;
    expireBientot: number;
    expire: number;
    sansExpiration: number;
  };
}

interface ReferenceChantierItem {
  id: string;
  titre: string;
  maitreOuvrage: string;
  montant: number | null;
  annee: number | null;
  corpsEtat: string[];
  description: string | null;
}

const CATEGORIES: Array<{ value: CategorieDocument; label: string; requiresExpiry: boolean }> = [
  { value: 'KBIS', label: 'Extrait Kbis (< 3 mois)', requiresExpiry: true },
  { value: 'URSSAF', label: 'Attestation URSSAF / Vigilance', requiresExpiry: true },
  { value: 'ATTESTATION_FISCALE', label: 'Attestation fiscale', requiresExpiry: true },
  { value: 'ASSURANCE_DECENNALE', label: 'Assurance RC Pro / Décennale', requiresExpiry: true },
  { value: 'QUALIFICATION', label: 'Qualification (Qualibat, RGE...)', requiresExpiry: false },
  { value: 'CV_MOYENS', label: 'CV / Moyens humains & matériels', requiresExpiry: false },
  { value: 'AUTRE', label: 'Autre pièce', requiresExpiry: false },
];

const VALIDITY_BADGES: Record<StatutValidite, string> = {
  VALIDE: 'bg-emerald-100 text-emerald-800',
  EXPIRE_BIENTOT: 'bg-amber-100 text-amber-800',
  EXPIRE: 'bg-red-100 text-red-800',
  SANS_EXPIRATION: 'bg-slate-100 text-slate-700',
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';

export default function CoffreFortPage() {
  const [docsData, setDocsData] = useState<DocumentsResponse | null>(null);
  const [references, setReferences] = useState<ReferenceChantierItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Upload form
  const [file, setFile] = useState<File | null>(null);
  const [categorie, setCategorie] = useState<CategorieDocument>('URSSAF');
  const [titre, setTitre] = useState('');
  const [dateEmission, setDateEmission] = useState('');
  const [dateValidite, setDateValidite] = useState('');
  const [uploading, setUploading] = useState(false);

  // Renewal inline state
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [renewDate, setRenewDate] = useState('');

  // Reference form
  const [refTitre, setRefTitre] = useState('');
  const [refMaitreOuvrage, setRefMaitreOuvrage] = useState('');
  const [refMontant, setRefMontant] = useState('');
  const [refAnnee, setRefAnnee] = useState('');
  const [refDescription, setRefDescription] = useState('');
  const [savingRef, setSavingRef] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docs, refs] = await Promise.all([
        apiFetch<DocumentsResponse>('/coffre-fort/documents'),
        apiFetch<ReferenceChantierItem[]>('/coffre-fort/references'),
      ]);
      setDocsData(docs);
      setReferences(refs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement du coffre-fort');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedCategoryMeta = CATEGORIES.find((c) => c.value === categorie);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Veuillez sélectionner un fichier.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('categorie', categorie);
      formData.append('titre', titre.trim() || file.name);
      if (dateEmission) formData.append('dateEmission', dateEmission);
      if (dateValidite) formData.append('dateValidite', dateValidite);

      await apiFetch('/coffre-fort/documents', {
        method: 'POST',
        body: formData,
      });

      setFile(null);
      setTitre('');
      setDateEmission('');
      setDateValidite('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'upload");
    } finally {
      setUploading(false);
    }
  }

  async function handleRenewDate(id: string) {
    if (!renewDate) return;
    setError(null);
    try {
      await apiFetch(`/coffre-fort/documents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ dateValidite: renewDate }),
      });
      setEditingDocId(null);
      setRenewDate('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur mise à jour validité');
    }
  }

  async function handleDeleteDoc(id: string) {
    setError(null);
    try {
      await apiFetch(`/coffre-fort/documents/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur suppression document');
    }
  }

  async function handleAddReference(e: React.FormEvent) {
    e.preventDefault();
    setSavingRef(true);
    setError(null);
    try {
      await apiFetch('/coffre-fort/references', {
        method: 'POST',
        body: JSON.stringify({
          titre: refTitre.trim(),
          maitreOuvrage: refMaitreOuvrage.trim(),
          montant: refMontant ? Number(refMontant) : undefined,
          annee: refAnnee ? Number(refAnnee) : undefined,
          description: refDescription.trim() || undefined,
        }),
      });
      setRefTitre('');
      setRefMaitreOuvrage('');
      setRefMontant('');
      setRefAnnee('');
      setRefDescription('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur ajout référence');
    } finally {
      setSavingRef(false);
    }
  }

  async function handleDeleteRef(id: string) {
    setError(null);
    try {
      await apiFetch(`/coffre-fort/references/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur suppression référence');
    }
  }

  function formatValidityLabel(doc: DocumentItem) {
    if (doc.statutValidite === 'SANS_EXPIRATION') return 'Sans expiration';
    if (doc.statutValidite === 'EXPIRE') {
      return `Expiré (${Math.abs(doc.joursRestants ?? 0)} j)`;
    }
    if (doc.statutValidite === 'EXPIRE_BIENTOT') {
      return `Expire dans ${doc.joursRestants} j`;
    }
    return `Valide (${doc.joursRestants} j)`;
  }

  const alertCount = (docsData?.summary.expire ?? 0) + (docsData?.summary.expireBientot ?? 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <FolderLock className="h-5 w-5 text-blue-600" />
          Coffre-fort Entreprise & Contrôle de Validité
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Stockez vos pièces administratives permanentes avec leur date limite de validité et vos références chantiers pour les dossiers d&apos;appels d&apos;offres.
        </p>
      </div>

      {alertCount > 0 && (
        <div className="flex items-center gap-2.5 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Attention validité :</strong> {docsData?.summary.expire ?? 0} document(s) expiré(s) et{' '}
            {docsData?.summary.expireBientot ?? 0} expirant dans moins de 30 jours.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
          <Upload className="h-3.5 w-3.5 text-blue-600" />
          Ajouter un document au coffre-fort
        </h2>
        <form onSubmit={handleUpload} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Catégorie</label>
            <select
              value={categorie}
              onChange={(e) => setCategorie(e.target.value as CategorieDocument)}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Titre du document</label>
            <input
              type="text"
              required
              placeholder="ex: Attestation URSSAF T4"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Date d&apos;émission (optionnel)
            </label>
            <input
              type="date"
              value={dateEmission}
              onChange={(e) => setDateEmission(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Date limite de validité {selectedCategoryMeta?.requiresExpiry ? '*' : '(optionnel)'}
            </label>
            <input
              type="date"
              required={selectedCategoryMeta?.requiresExpiry}
              value={dateValidite}
              onChange={(e) => setDateValidite(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">Fichier (PDF, image...)</label>
            <input
              type="file"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-[11px] text-slate-600 file:mr-2 file:rounded file:border-0 file:bg-blue-50 file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-blue-700"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Envoi...' : 'Enregistrer dans le coffre-fort'}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
            <FileCheck2 className="h-4 w-4 text-blue-600" />
            Pièces administratives ({docsData?.summary.total ?? 0})
          </h2>
          {docsData && (
            <div className="flex gap-3 text-[11px] text-slate-600">
              <span className="text-emerald-700 font-semibold">{docsData.summary.valide} valide(s)</span>
              <span className="text-amber-700 font-semibold">{docsData.summary.expireBientot} à renouveler</span>
              <span className="text-red-700 font-semibold">{docsData.summary.expire} expiré(s)</span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-6 text-center text-xs text-slate-500">Chargement des documents...</div>
        ) : !docsData || docsData.documents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Aucun document dans votre coffre-fort pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Document</th>
                  <th className="px-4 py-2.5">Catégorie</th>
                  <th className="px-4 py-2.5">Validité</th>
                  <th className="px-4 py-2.5">Date limite</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docsData.documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{doc.titre}</div>
                      <div className="text-[11px] text-slate-500">
                        {doc.nomFichier} · {(doc.tailleOctets / 1024).toFixed(1)} Ko
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] font-medium text-slate-600">{doc.categorie}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          VALIDITY_BADGES[doc.statutValidite]
                        }`}
                      >
                        {formatValidityLabel(doc)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-700">
                      {editingDocId === doc.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={renewDate}
                            onChange={(e) => setRenewDate(e.target.value)}
                            className="rounded border border-slate-300 px-2 py-1 text-[11px]"
                          />
                          <button
                            onClick={() => void handleRenewDate(doc.id)}
                            className="rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => setEditingDocId(null)}
                            className="text-[10px] text-slate-500"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span>
                            {doc.dateValidite
                              ? new Date(doc.dateValidite).toLocaleDateString('fr-FR')
                              : '—'}
                          </span>
                          <button
                            onClick={() => {
                              setEditingDocId(doc.id);
                              setRenewDate(doc.dateValidite ? doc.dateValidite.slice(0, 10) : '');
                            }}
                            className="text-[10px] font-semibold text-blue-600 hover:underline"
                          >
                            Modifier
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`${API_URL}/coffre-fort/documents/${doc.id}/download`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                          title="Télécharger"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          onClick={() => void handleDeleteDoc(doc.id)}
                          className="rounded border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                          title="Supprimer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
          <Award className="h-4 w-4 text-blue-600" />
          Références chantiers (pour les mémoires techniques)
        </h2>

        <form onSubmit={handleAddReference} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Intitulé du chantier *"
            value={refTitre}
            onChange={(e) => setRefTitre(e.target.value)}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="Maître d'ouvrage *"
            value={refMaitreOuvrage}
            onChange={(e) => setRefMaitreOuvrage(e.target.value)}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <input
            type="number"
            min={0}
            placeholder="Montant (€ HT)"
            value={refMontant}
            onChange={(e) => setRefMontant(e.target.value)}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <input
            type="number"
            min={1950}
            placeholder="Année (ex: 2025)"
            value={refAnnee}
            onChange={(e) => setRefAnnee(e.target.value)}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Description des travaux réalisés..."
            value={refDescription}
            onChange={(e) => setRefDescription(e.target.value)}
            className="sm:col-span-2 lg:col-span-3 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingRef}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter référence
          </button>
        </form>

        {references.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {references.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {r.titre} {r.annee ? `(${r.annee})` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {r.maitreOuvrage}
                    {r.montant ? ` · ${r.montant.toLocaleString('fr-FR')} € HT` : ''}
                  </div>
                  {r.description && <div className="mt-0.5 text-[11px] text-slate-600">{r.description}</div>}
                </div>
                <button
                  onClick={() => void handleDeleteRef(r.id)}
                  className="rounded border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
