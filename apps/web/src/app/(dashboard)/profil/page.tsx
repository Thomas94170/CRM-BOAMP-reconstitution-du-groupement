'use client';

import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Search, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';

interface EntrepriseCandidate {
  siren: string;
  siret: string | null;
  raisonSociale: string;
  codeNaf: string | null;
  adresseSiege: string | null;
  codePostal: string | null;
  commune: string | null;
  departement: string | null;
  latitude: number | null;
  longitude: number | null;
  suggestedCorpsEtat: string[];
}

interface CorpsEtatItem {
  code: string;
  label: string;
}

interface ProfilActiviteData {
  siren: string | null;
  siret: string | null;
  raisonSociale: string | null;
  codeNaf: string | null;
  adresseSiege: string | null;
  codePostal: string | null;
  commune: string | null;
  latitude: number | null;
  longitude: number | null;
  corpsEtat: string[];
  departements: string[];
  rayonKm: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  surfaceMinM2: number | null;
  motsCles: string[];
  qualifications: string[];
  onboardingComplete: boolean;
}

export default function ProfilActivitePage() {
  const [catalog, setCatalog] = useState<CorpsEtatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<EntrepriseCandidate[]>([]);

  const [siren, setSiren] = useState('');
  const [siret, setSiret] = useState('');
  const [raisonSociale, setRaisonSociale] = useState('');
  const [codeNaf, setCodeNaf] = useState('');
  const [adresseSiege, setAdresseSiege] = useState('');
  const [codePostal, setCodePostal] = useState('');
  const [commune, setCommune] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [corpsEtat, setCorpsEtat] = useState<string[]>([]);
  const [departementsText, setDepartementsText] = useState('');
  const [rayonKm, setRayonKm] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [surfaceMinM2, setSurfaceMinM2] = useState('');
  const [motsClesText, setMotsClesText] = useState('');
  const [qualificationsText, setQualificationsText] = useState('');

  useEffect(() => {
    apiFetch<{ profil: ProfilActiviteData | null; catalog: CorpsEtatItem[] }>('/profil-activite')
      .then((res) => {
        setCatalog(res.catalog);
        if (res.profil) {
          setSiren(res.profil.siren ?? '');
          setSiret(res.profil.siret ?? '');
          setRaisonSociale(res.profil.raisonSociale ?? '');
          setCodeNaf(res.profil.codeNaf ?? '');
          setAdresseSiege(res.profil.adresseSiege ?? '');
          setCodePostal(res.profil.codePostal ?? '');
          setCommune(res.profil.commune ?? '');
          setLatitude(res.profil.latitude ?? null);
          setLongitude(res.profil.longitude ?? null);
          setCorpsEtat(res.profil.corpsEtat ?? []);
          setDepartementsText((res.profil.departements ?? []).join(', '));
          setRayonKm(res.profil.rayonKm ? String(res.profil.rayonKm) : '');
          setBudgetMin(res.profil.budgetMin ? String(res.profil.budgetMin) : '');
          setBudgetMax(res.profil.budgetMax ? String(res.profil.budgetMax) : '');
          setSurfaceMinM2(res.profil.surfaceMinM2 ? String(res.profil.surfaceMinM2) : '');
          setMotsClesText((res.profil.motsCles ?? []).join(', '));
          setQualificationsText((res.profil.qualifications ?? []).join(', '));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur chargement profil'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSearchEntreprise(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const res = await apiFetch<{ results: EntrepriseCandidate[] }>(
        `/onboarding/entreprise-search?q=${encodeURIComponent(searchQuery.trim())}`,
      );
      setCandidates(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur recherche entreprise');
    } finally {
      setSearching(false);
    }
  }

  function applyCandidate(c: EntrepriseCandidate) {
    setSiren(c.siren);
    setSiret(c.siret ?? '');
    setRaisonSociale(c.raisonSociale);
    setCodeNaf(c.codeNaf ?? '');
    setAdresseSiege(c.adresseSiege ?? '');
    setCodePostal(c.codePostal ?? '');
    setCommune(c.commune ?? '');
    setLatitude(c.latitude);
    setLongitude(c.longitude);
    if (c.suggestedCorpsEtat.length > 0) {
      setCorpsEtat(c.suggestedCorpsEtat);
    }
    if (c.departement && !departementsText.trim()) {
      setDepartementsText(c.departement);
    }
    setCandidates([]);
  }

  function toggleCorpsEtat(code: string) {
    setCorpsEtat((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const departements = departementsText
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      const motsCles = motsClesText
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean);
      const qualifications = qualificationsText
        .split(',')
        .map((q) => q.trim())
        .filter(Boolean);

      await apiFetch('/profil-activite', {
        method: 'PUT',
        body: JSON.stringify({
          siren: siren || undefined,
          siret: siret || undefined,
          raisonSociale: raisonSociale || undefined,
          codeNaf: codeNaf || undefined,
          adresseSiege: adresseSiege || undefined,
          codePostal: codePostal || undefined,
          commune: commune || undefined,
          latitude: latitude ?? undefined,
          longitude: longitude ?? undefined,
          corpsEtat,
          departements,
          rayonKm: rayonKm ? Number(rayonKm) : null,
          budgetMin: budgetMin ? Number(budgetMin) : null,
          budgetMax: budgetMax ? Number(budgetMax) : null,
          surfaceMinM2: surfaceMinM2 ? Number(surfaceMinM2) : null,
          motsCles,
          qualifications,
        }),
      });
      setSavedMsg('Profil enregistré et Watchlist synchronisée automatiquement.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Chargement du profil...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Sparkles className="h-5 w-5 text-blue-600" />
          Mon Profil d&apos;Activité (Onboarding BTP)
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Identifiez votre entreprise par SIREN/SIRET ou nom pour pré-remplir votre activité et cibler automatiquement les missions pertinentes.
        </p>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedMsg}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          1. Identifier mon entreprise (API Sirene gratuite)
        </h2>
        <form onSubmit={handleSearchEntreprise} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Saisissez votre SIREN, SIRET ou nom d'entreprise..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-md border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {searching ? 'Recherche...' : 'Rechercher'}
          </button>
        </form>

        {candidates.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {candidates.map((c) => (
              <button
                key={c.siren}
                type="button"
                onClick={() => applyCandidate(c)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-blue-50"
              >
                <div>
                  <div className="font-semibold text-slate-900">{c.raisonSociale}</div>
                  <div className="text-[11px] text-slate-500">
                    SIREN {c.siren} {c.codeNaf ? `· NAF ${c.codeNaf}` : ''} · {c.adresseSiege ?? c.commune ?? ''}
                  </div>
                </div>
                <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                  Sélectionner
                </span>
              </button>
            ))}
          </div>
        )}

        {raisonSociale && (
          <div className="flex items-start gap-2 rounded-md border border-blue-100 bg-blue-50/50 p-3 text-xs">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <div className="font-semibold text-slate-900">{raisonSociale}</div>
              <div className="text-[11px] text-slate-600">
                SIREN {siren || '—'} · NAF {codeNaf || '—'} · {adresseSiege || commune || 'Adresse NC'}
              </div>
            </div>
          </div>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-5 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          2. Corps d&apos;état & Zone d&apos;intervention
        </h2>

        <div>
          <label className="mb-2 block text-[11px] font-semibold text-slate-700">
            Corps d&apos;état / Métiers ciblés
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {catalog.map((item) => {
              const checked = corpsEtat.includes(item.code);
              return (
                <label
                  key={item.code}
                  className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs transition ${
                    checked
                      ? 'border-blue-500 bg-blue-50/60 font-semibold text-blue-900'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCorpsEtat(item.code)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  {item.label}
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Départements (séparés par des virgules)
            </label>
            <input
              type="text"
              placeholder="ex: 75, 92, 93, 94"
              value={departementsText}
              onChange={(e) => setDepartementsText(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Rayon d&apos;action autour du siège (km)
            </label>
            <input
              type="number"
              min={1}
              placeholder="ex: 50"
              value={rayonKm}
              onChange={(e) => setRayonKm(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Budget min BOAMP (€)
            </label>
            <input
              type="number"
              min={0}
              placeholder="ex: 20000"
              value={budgetMin}
              onChange={(e) => setBudgetMin(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Budget max BOAMP (€)
            </label>
            <input
              type="number"
              min={0}
              placeholder="ex: 500000"
              value={budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Surface min (m² pour Sitadel / DPE)
            </label>
            <input
              type="number"
              min={0}
              placeholder="ex: 200"
              value={surfaceMinM2}
              onChange={(e) => setSurfaceMinM2(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-600">
              Qualifications / Labels (séparés par des virgules)
            </label>
            <input
              type="text"
              placeholder="ex: RGE, Qualibat 5212, Qualifelec"
              value={qualificationsText}
              onChange={(e) => setQualificationsText(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-600">
            Mots-clés complémentaires (séparés par des virgules)
          </label>
          <input
            type="text"
            placeholder="ex: pompe à chaleur, chaufferie, réhabilitation"
            value={motsClesText}
            onChange={(e) => setMotsClesText(e.target.value)}
            className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer mon profil & synchroniser ma Watchlist'}
          </button>
        </div>
      </form>
    </div>
  );
}
