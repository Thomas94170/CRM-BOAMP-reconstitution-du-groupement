'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Building2, ChevronRight, FileText, MapPin, Sparkles } from 'lucide-react';

export default function LandingPage() {
  const [email, setEmail] = useState('');
  const [requested, setRequested] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);
  const [narrativeVisible, setNarrativeVisible] = useState(false);
  const narrativeRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setHeroVisible(true), 60);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const node = narrativeRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setNarrativeVisible(true);
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleRequestAccess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setRequested(true);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-100">
      {/* 1. Header minimal */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-2.5 font-bold text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="text-base tracking-tight">GOAMP BTP</span>
        </div>

        <Link
          href="/login"
          className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          Connexion
        </Link>
      </header>

      {/* 2. Hero (style épuré + halo aux couleurs de l'app) */}
      <section className="relative mx-auto max-w-6xl overflow-hidden px-6 pb-24 pt-10 sm:px-10 lg:pb-32 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
          {/* Colonne gauche : promesse & CTA */}
          <div
            className={`lg:col-span-6 transition-all duration-700 ease-out ${
              heroVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
            }`}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-xs text-slate-600 shadow-2xs">
              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                Gratuit
              </span>
              <span>Données publiques BOAMP, DECP &amp; Sirene centralisées</span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            </div>

            <h1
              className="text-5xl font-normal leading-[1.04] tracking-tight text-slate-900 sm:text-6xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              Vos chantiers BTP,
              <br />
              prêts à démarcher.
            </h1>

            <p className="mt-6 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              <strong className="font-semibold text-slate-900">Grands chantiers (&gt; 5 M€) :</strong> équipe
              projet reconstituée dès la maîtrise d’œuvre (
              <span className="mx-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                Archi
              </span>
              <span className="mx-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                BET
              </span>
              <span className="mx-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                MOEX
              </span>
              <span className="mx-0.5 inline-block rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-medium text-slate-800">
                Mandataire
              </span>
              ) avec son agence locale et ses décideurs.
              <br />
              <strong className="mt-1.5 inline-block font-semibold text-slate-900">
                PME &amp; artisans (&lt; 90 k€) :
              </strong>{' '}
              espace dédié d’appels d’offres ouverts filtrés par métier avec pièces exigées, contact acheteur et
              accès direct au DCE.
            </p>

            <form onSubmit={handleRequestAccess} className="mt-8 flex flex-wrap items-center gap-2.5">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (requested) setRequested(false);
                }}
                placeholder="Votre email professionnel..."
                className="w-64 rounded-full border border-slate-200 bg-slate-100/80 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-500 outline-none transition focus:border-blue-600 focus:bg-white"
              />
              <button
                type="submit"
                className="rounded-full bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
              >
                Accéder gratuitement
              </button>
            </form>

            {requested && (
              <p className="mt-3 text-xs font-medium text-emerald-700">
                Demande enregistrée (aperçu lecture seule) pour {email}.
              </p>
            )}
          </div>

          {/* Colonne droite : carte flottante sur halo bleu/indigo/émeraude */}
          <div
            className={`relative lg:col-span-6 transition-all delay-150 duration-700 ease-out ${
              heroVisible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
            }`}
          >
            {/* Halo doux */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-10 rounded-full opacity-75 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 35% 35%, rgba(59,130,246,0.28), transparent 58%), radial-gradient(circle at 75% 45%, rgba(16,185,129,0.22), transparent 55%), radial-gradient(circle at 55% 80%, rgba(99,102,241,0.28), transparent 58%)',
              }}
            />

            {/* Petite fiche en haut à droite (clin d'oeil maquette Sol) */}
            <div className="relative z-10 ml-auto mb-[-28px] mr-4 hidden w-44 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg sm:block">
              <div className="text-[10px] font-bold text-slate-900">Fiche 360° · CHU Dijon</div>
              <div className="mt-1 space-y-0.5 text-[9.5px] text-slate-500">
                <div>Montant : 18,45 M€</div>
                <div>Agence : Longvic (4,2 km)</div>
                <div>Loi MOP : Archi + BET reliés</div>
              </div>
            </div>

            {/* Carte principale */}
            <div className="relative z-20 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/10 backdrop-blur-xs">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                  Chantiers qualifiés
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  Temps réel
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      CHU Dijon · Pôle Mère-Enfant (18,45 M€)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Mandataire DEMATHIEU BARD + Architecte + BET + MOEX reconstitués.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700">
                    Agence à 4,2 km ›
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Extension Lycée Nord · Gros Œuvre (7,8 M€)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Stade Conception-Réalisation · Loueurs &amp; sous-traitants prêts.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700">
                    Décideurs prêts
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Appels d’offres ouverts &lt; 90 k€ · Rénovation
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Filtrés par métier · Pièces DC1/DC2, contact acheteur &amp; lien DCE.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">
                    Candidater
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-semibold text-slate-600">
                Watchlists &amp; Alertes
              </div>
              <div className="border-t border-slate-100 bg-white px-5 py-2.5 text-xs font-semibold text-slate-600">
                Export CSV &amp; Contacts
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Section 2 animée au scroll (narrative en 3 temps + fiche prête) */}
      <section
        ref={narrativeRef}
        className="relative mx-auto max-w-6xl overflow-hidden border-t border-slate-100 px-6 py-24 sm:px-10 lg:py-32"
      >
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
          {/* Colonne gauche : révélation progressive au scroll */}
          <div className="space-y-6 lg:col-span-5">
            <p
              className={`text-xl leading-snug text-slate-300 transition-all duration-700 ${
                narrativeVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
              }`}
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              BOAMP, DECP &amp; Sirene tombent.
              <br />
              GOAMP trouve le chantier.
            </p>

            <p
              className={`text-xl leading-snug text-slate-300 transition-all delay-150 duration-700 ${
                narrativeVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
              }`}
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              L’équipe &amp; l’agence locale
              <br />
              à ≤ 80 km sont reconstituées.
            </p>

            <div
              className={`pt-2 transition-all delay-300 duration-700 ${
                narrativeVisible ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'
              }`}
            >
              <div className="mb-3 h-4 w-4 rounded-full bg-blue-600" />
              <h2
                className="text-3xl font-normal leading-tight text-slate-900 sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                GOAMP prépare.
                <br />
                Vous <em className="italic">démarchez</em>.
              </h2>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
                Tout arrive prêt à exploiter : mandataire, architecte, BET, MOEX et décideurs pour les
                &gt; 5 M€, ou dossier complet avec DCE pour les &lt; 90 k€.
              </p>
            </div>
          </div>

          {/* Colonne droite : carte d'action sur halo doux */}
          <div
            className={`relative lg:col-span-7 transition-all delay-200 duration-700 ease-out ${
              narrativeVisible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-10 rounded-full opacity-75 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 40% 45%, rgba(99,102,241,0.24), transparent 56%), radial-gradient(circle at 75% 65%, rgba(59,130,246,0.28), transparent 56%), radial-gradient(circle at 25% 80%, rgba(16,185,129,0.2), transparent 54%)',
              }}
            />

            <div className="relative z-10 rounded-2xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/10">
              <div className="space-y-2 border-b border-slate-100 px-5 py-3.5 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>À</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800">
                    <MapPin className="h-3 w-3 text-blue-600" />
                    DEMATHIEU BARD · Agence Longvic (4,2 km)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Équipe</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800">
                    Atelier Architecture
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800">
                    BET Ingerop
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-800">
                    MOEX
                  </span>
                </div>
              </div>

              <div className="space-y-3 px-5 py-5 text-xs leading-relaxed text-slate-700">
                <div className="font-semibold text-slate-900">
                  Chantier CHU Dijon — 18,45 M€ (TRAVAUX_ATTRIBUES)
                </div>
                <p>
                  L’équipe projet complète a été reliée sur 24 mois (Loi MOP). La requête LinkedIn ciblée
                  Directeur d’agence / Directeur de travaux et l’export CSV sont prêts.
                </p>

                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-4 w-4 text-blue-600" />
                    <div>
                      <div className="text-[11px] font-semibold text-slate-900">
                        Fiche Chantier 360° &amp; Espace &lt; 90 k€
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Pièces DC1/DC2 · Contact acheteur · Lien DCE direct
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700">
                    Ouvrir
                  </span>
                </div>
              </div>

              <div className="absolute -bottom-4 -right-3 rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white shadow-xl">
                Contacter
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
