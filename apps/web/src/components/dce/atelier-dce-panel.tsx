'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  FileWarning,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface ChecklistCroiseeItem {
  nom: string;
  categorieCoffreFort: string;
  obligatoire: boolean;
  precision: string | null;
  statut: 'OK' | 'EXPIRE_AVANT_CLOTURE' | 'MANQUANT' | 'A_PRODUIRE';
  message: string;
  documentId: string | null;
  documentTitre: string | null;
  documentDateValidite: string | null;
}

interface DceAnalyse {
  dateLimiteReponse: string | null;
  visiteObligatoire: boolean;
  detailsVisite: string | null;
  variantesAutorisees: boolean | null;
  criteresNotation: Array<{ critere: string; ponderation: string | null }>;
  resumeObjet: string;
}

interface DossierVerificationReport {
  pretADeposer: boolean;
  scorePreparation: number;
  anomalies: Array<{ severite: 'BLOQUANT' | 'ATTENTION'; message: string }>;
  pointsValidationHumaine: string[];
}

interface DceStatusResponse {
  dossier: {
    id: string;
    statutAnalyse: string;
    erreurAnalyse: string | null;
    brouillonMemoire: string | null;
  } | null;
  analyse: DceAnalyse | null;
  checklistCroisee: ChecklistCroiseeItem[];
  dateLimiteReference: string | null;
  verification: DossierVerificationReport | null;
}

const STATUT_BADGES: Record<ChecklistCroiseeItem['statut'], string> = {
  OK: 'bg-emerald-100 text-emerald-800',
  A_PRODUIRE: 'bg-amber-100 text-amber-800',
  EXPIRE_AVANT_CLOTURE: 'bg-red-100 text-red-800',
  MANQUANT: 'bg-red-100 text-red-800',
};

const STATUT_LABELS: Record<ChecklistCroiseeItem['statut'], string> = {
  OK: 'Valide (Coffre-fort)',
  A_PRODUIRE: 'À produire',
  EXPIRE_AVANT_CLOTURE: 'Expire avant clôture',
  MANQUANT: 'Manquant',
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api';

export function AtelierDcePanel({ candidatureId }: { candidatureId: string }) {
  const [status, setStatus] = useState<DceStatusResponse | null>(null);
  const [files, setFiles] = useState<FileList | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingMemoire, setSavingMemoire] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [memoireDraft, setMemoireDraft] = useState('');
  const [verification, setVerification] = useState<DossierVerificationReport | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setError(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch<DceStatusResponse>(`/candidatures/${candidatureId}/dce`);
      setStatus(res);
      setMemoireDraft(res.dossier?.brouillonMemoire ?? '');
      setVerification(res.verification ?? null);
    } catch {
      setStatus(null);
      setMemoireDraft('');
      setVerification(null);
    }
  }, [candidatureId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!files || files.length === 0) {
      setError('Sélectionnez au moins un fichier DCE (PDF ou ZIP).');
      return;
    }
    setAnalyzing(true);
    setError(null);
    setInfoMsg(null);
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append('files', f));
      const res = await apiFetch<DceStatusResponse>(
        `/candidatures/${candidatureId}/dce/analyser`,
        {
          method: 'POST',
          body: formData,
        },
      );
      setStatus(res);
      setMemoireDraft(res.dossier?.brouillonMemoire ?? '');
      setVerification(res.verification ?? null);
      setFiles(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'analyse DCE");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerateDossier() {
    setGenerating(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch<{ brouillonMemoire: string }>(
        `/candidatures/${candidatureId}/dossier/generer`,
        { method: 'POST' },
      );
      setMemoireDraft(res.brouillonMemoire);
      setInfoMsg('DC1/DC2 pré-remplis et brouillon de Mémoire Technique généré.');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur génération dossier');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveMemoire() {
    setSavingMemoire(true);
    setError(null);
    setInfoMsg(null);
    try {
      await apiFetch(`/candidatures/${candidatureId}/dossier/memoire`, {
        method: 'PATCH',
        body: JSON.stringify({ brouillonMemoire: memoireDraft }),
      });
      setInfoMsg('Modifications du Mémoire Technique enregistrées.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur sauvegarde mémoire');
    } finally {
      setSavingMemoire(false);
    }
  }

  async function handleVerifyDossier() {
    setVerifying(true);
    setError(null);
    setInfoMsg(null);
    try {
      const report = await apiFetch<DossierVerificationReport>(
        `/candidatures/${candidatureId}/dossier/verifier`,
        { method: 'POST' },
      );
      setVerification(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur vérification IA');
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-3 rounded-md border border-blue-200 bg-blue-50/40 p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-900">
          <Sparkles className="h-3.5 w-3.5 text-blue-600" />
          Atelier Dossier IA (DCE)
        </span>
        <Link href="/coffre-fort" className="text-[10px] font-semibold text-blue-700 hover:underline">
          Ouvrir Coffre-fort →
        </Link>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-2">
        <input
          type="file"
          multiple
          accept=".pdf,.zip,.txt"
          onChange={(e) => setFiles(e.target.files)}
          className="w-full text-[11px] text-slate-600 file:mr-2 file:rounded file:border-0 file:bg-blue-100 file:px-2 file:py-1 file:text-[10px] file:font-semibold file:text-blue-800"
        />
        <button
          type="submit"
          disabled={analyzing}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" />
          {analyzing ? 'Analyse IA en cours...' : 'Analyser le DCE (RC / CCTP)'}
        </button>
      </form>

      {infoMsg && (
        <div className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-800">
          {infoMsg}
        </div>
      )}
      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
          {error}
        </div>
      )}

      {status?.analyse && (
        <div className="space-y-2.5 border-t border-blue-200 pt-2.5 text-[11px]">
          {status.analyse.resumeObjet && <p className="text-slate-700">{status.analyse.resumeObjet}</p>}

          <div className="flex flex-wrap gap-1.5">
            {status.analyse.visiteObligatoire && (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                Visite obligatoire {status.analyse.detailsVisite ? `: ${status.analyse.detailsVisite}` : ''}
              </span>
            )}
            {status.analyse.variantesAutorisees !== null && (
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">
                Variantes : {status.analyse.variantesAutorisees ? 'Autorisées' : 'Interdites'}
              </span>
            )}
          </div>

          {status.analyse.criteresNotation.length > 0 && (
            <div>
              <div className="font-semibold text-slate-700">Critères de notation :</div>
              <ul className="mt-0.5 list-disc pl-4 text-slate-600">
                {status.analyse.criteresNotation.map((c, idx) => (
                  <li key={`${c.critere}-${idx}`}>
                    {c.critere} {c.ponderation ? `(${c.ponderation})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="font-semibold text-slate-800">
              Checklist pièces vs Coffre-fort ({status.checklistCroisee.length}) :
            </div>
            {status.checklistCroisee.map((item, idx) => (
              <div
                key={`${item.nom}-${idx}`}
                className="flex items-start justify-between gap-2 rounded border border-slate-200 bg-white p-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 font-medium text-slate-900">
                    {item.statut === 'OK' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : item.statut === 'A_PRODUIRE' ? (
                      <FileWarning className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                    )}
                    <span className="truncate">{item.nom}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500">{item.message}</div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                    STATUT_BADGES[item.statut]
                  }`}
                >
                  {STATUT_LABELS[item.statut]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-blue-200 pt-2.5">
        <button
          type="button"
          onClick={() => void handleGenerateDossier()}
          disabled={generating}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <FileText className="h-3.5 w-3.5" />
          {generating ? 'Génération IA...' : '1. Générer DC1/DC2 & Mémoire Technique'}
        </button>

        {memoireDraft && (
          <div className="space-y-1.5">
            <label className="block text-[10px] font-semibold uppercase text-slate-600">
              Brouillon Mémoire Technique (éditable)
            </label>
            <textarea
              rows={6}
              value={memoireDraft}
              onChange={(e) => setMemoireDraft(e.target.value)}
              className="w-full rounded border border-slate-300 bg-white p-2 font-mono text-[11px] outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={() => void handleSaveMemoire()}
              disabled={savingMemoire}
              className="w-full rounded border border-slate-300 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              {savingMemoire ? 'Sauvegarde...' : 'Sauvegarder le Mémoire Technique'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleVerifyDossier()}
          disabled={verifying}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-blue-300 bg-white py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {verifying ? 'Vérification IA...' : '2. Vérifier le dossier avant dépôt'}
        </button>

        {verification && (
          <div className="space-y-1.5 rounded border border-slate-200 bg-white p-2.5 text-[11px]">
            <div className="flex items-center justify-between font-bold">
              <span>Score préparation : {verification.scorePreparation}/100</span>
              <span
                className={
                  verification.pretADeposer ? 'text-emerald-700' : 'text-red-700'
                }
              >
                {verification.pretADeposer ? 'Prêt à déposer' : 'Actions requises'}
              </span>
            </div>
            {verification.anomalies.map((a, idx) => (
              <div
                key={`${a.message}-${idx}`}
                className={`rounded px-2 py-1 text-[10px] ${
                  a.severite === 'BLOQUANT'
                    ? 'bg-red-50 text-red-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                <strong>[{a.severite}]</strong> {a.message}
              </div>
            ))}
            {verification.pointsValidationHumaine.length > 0 && (
              <ul className="list-disc pl-4 text-[10px] text-slate-600">
                {verification.pointsValidationHumaine.map((pt, idx) => (
                  <li key={`${pt}-${idx}`}>{pt}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <a
          href={`${API_URL}/candidatures/${candidatureId}/dossier/export-zip`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <Download className="h-3.5 w-3.5" />
          3. Télécharger le ZIP prêt-à-déposer
        </a>
      </div>
    </div>
  );
}
