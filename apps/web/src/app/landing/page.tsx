'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';

function SplitText({
  text,
  italicWord,
  delayOffset = 0,
}: {
  text: string;
  italicWord?: string;
  delayOffset?: number;
}) {
  const words = text.split(' ');
  return (
    <span className="inline-block" style={{ clipPath: 'inset(0 -0.1em -0.15em)' }}>
      {words.map((word, idx) => {
        const isItalic = italicWord && word.replace(/[.,]/g, '') === italicWord;
        return (
          <motion.span
            key={`${word}-${idx}`}
            initial={{ y: '110%' }}
            whileInView={{ y: '0%' }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{
              duration: 0.5,
              delay: delayOffset + idx * 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`inline-block ${isItalic ? 'italic' : ''}`}
          >
            {word}
            {idx < words.length - 1 ? '\u00A0' : ''}
          </motion.span>
        );
      })}
    </span>
  );
}

function RevealOnScroll({
  children,
  className = '',
  delayMs = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'Quelle est la différence avec Vecteur Plus ?',
    r: 'Vecteur Plus diffuse des flux bruts d’appels d’offres à trier à la main. GOAMP BTP reconstitue automatiquement l’équipe projet sur 24 mois (Architecte, BET, MOEX, Mandataire), résout l’agence locale active à ≤ 80 km et prépare les requêtes décideurs LinkedIn.',
  },
  {
    q: 'Quelle est la différence avec Obat ?',
    r: 'Obat est un logiciel de devis/facturation complété par une marketplace de leads TPE/particuliers. GOAMP BTP est complémentaire en amont : il centralise les marchés publics officiels (BOAMP, DECP, Sirene) du < 90 k€ jusqu’aux grands chantiers > 5 M€.',
  },
  {
    q: 'Comment sont mises à jour les données ?',
    r: 'Les avis BOAMP sont synchronisés automatiquement toutes les 6 heures, enrichis par les lots DECP et géolocalisés via les API publiques françaises (Recherche d’Entreprises & Geo API).',
  },
  {
    q: 'Faut-il une carte bancaire pour tester ?',
    r: 'Non. L’accès pilote est gratuit et sans engagement pour valider les chantiers disponibles sur votre département et vos corps d’état.',
  },
];

export default function LandingPage() {
  const [email, setEmail] = useState('');
  const [requested, setRequested] = useState(false);
  const [heroVisible, setHeroVisible] = useState(false);
  const [narrativeVisible, setNarrativeVisible] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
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

      {/* 2. Hero */}
      <section className="relative mx-auto max-w-6xl overflow-hidden px-6 pb-24 pt-10 sm:px-10 lg:pb-32 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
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
              <SplitText text="Vos chantiers BTP," />
              <br />
              <SplitText text="prêts à démarcher." delayOffset={0.18} />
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

          <div
            className={`relative lg:col-span-6 transition-all delay-150 duration-700 ease-out ${
              heroVisible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-10 rounded-full opacity-75 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 35% 35%, rgba(59,130,246,0.28), transparent 58%), radial-gradient(circle at 75% 45%, rgba(16,185,129,0.22), transparent 55%), radial-gradient(circle at 55% 80%, rgba(99,102,241,0.28), transparent 58%)',
              }}
            />

            <div className="relative z-10 ml-auto mb-[-28px] mr-4 hidden w-44 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg sm:block">
              <div className="text-[10px] font-bold text-slate-900">Fiche 360° · CHU Dijon</div>
              <div className="mt-1 space-y-0.5 text-[9.5px] text-slate-500">
                <div>Montant : 18,45 M€</div>
                <div>Agence : Longvic (4,2 km)</div>
                <div>Loi MOP : Archi + BET reliés</div>
              </div>
            </div>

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

      {/* Section narrative 3 temps animée au scroll */}
      <section
        ref={narrativeRef}
        className="relative mx-auto max-w-6xl overflow-hidden border-t border-slate-100 px-6 py-24 sm:px-10 lg:py-32"
      >
        <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-12">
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
                <SplitText text="GOAMP prépare." />
                <br />
                <SplitText text="Vous démarchez." italicWord="démarchez" delayOffset={0.16} />
              </h2>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
                Tout arrive prêt à exploiter : mandataire, architecte, BET, MOEX et décideurs pour les
                &gt; 5 M€, ou dossier complet avec DCE pour les &lt; 90 k€.
              </p>
            </div>
          </div>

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

      {/* 4. Problème / Enjeu (vs Vecteur Plus & Obat) */}
      <section className="mx-auto max-w-6xl border-t border-slate-100 px-6 py-24 sm:px-10">
        <RevealOnScroll>
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Le constat terrain
            </div>
            <h2
              className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              Pourquoi les portails classiques et marketplaces vous font perdre des chantiers.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6">
              <div className="text-sm font-semibold text-slate-900">Vecteur Plus : brut et coûteux</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Des flux d’annonces à trier à la main avec un abonnement lourd, sans lien entre l’architecte
                d’il y a 18 mois et le mandataire d’aujourd’hui, ni l’agence locale d’exécution.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6">
              <div className="text-sm font-semibold text-slate-900">Obat : devis &amp; petits leads</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Utile pour facturer en aval, mais sans accès aux chantiers &gt; 5 M€, ni aux loueurs
                d’engins ou aux prescripteurs qui veulent parler aux architectes et MOEX.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6">
              <div className="text-sm font-semibold text-slate-900">25 min perdues par chantier</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Croiser BOAMP, DECP, Sirene et LinkedIn à la main ralentit vos équipes commerciales — alors
                que les commandes partent dès l’attribution.
              </p>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 5. Solution, Bénéfices clés & Exploitabilité par stade */}
      <section className="mx-auto max-w-6xl border-t border-slate-100 px-6 py-24 sm:px-10">
        <RevealOnScroll>
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Solution &amp; Bénéfices
            </div>
            <h2
              className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              Ce que vos équipes obtiennent, à chaque stade du chantier.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <Layers className="h-5 w-5 text-blue-600" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">Équipe &gt; 5 M€ reconstituée</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Architecte, BET, MOEX et Mandataire reliés automatiquement sur 24 mois (Loi MOP).
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <MapPin className="h-5 w-5 text-emerald-600" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">Agence locale ≤ 80 km</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Appelez le bon établissement actif près du chantier, jamais le siège national à l’aveugle.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <Users className="h-5 w-5 text-indigo-600" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">Décideurs en 1 clic</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Requêtes LinkedIn calibrées par rôle (Directeur d’agence, Conducteur, Architecte, MOEX).
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <Search className="h-5 w-5 text-blue-600" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">Espace PME/Artisans &lt; 90 k€</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Consultations ouvertes filtrées par métier, checklist DC1/DC2, contact acheteur et DCE.
              </p>
            </div>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Stade</th>
                  <th className="px-5 py-3 font-semibold">Délai avant travaux</th>
                  <th className="px-5 py-3 font-semibold">Sous-traitants &amp; Loueurs</th>
                  <th className="px-5 py-3 font-semibold">Industriels &amp; Prescripteurs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="px-5 py-3 font-mono text-[11px] font-semibold text-emerald-700">
                    TRAVAUX_ATTRIBUES
                  </td>
                  <td className="px-5 py-3 font-medium">Immédiat (0 – 3 mois)</td>
                  <td className="px-5 py-3">Très chaud : appel direct à l’agence locale du mandataire</td>
                  <td className="px-5 py-3">Très chaud : achats chantier en cours</td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-mono text-[11px] font-semibold text-blue-700">
                    CONCEPTION_REALISATION
                  </td>
                  <td className="px-5 py-3 font-medium">Court / moyen (3 – 9 mois)</td>
                  <td className="px-5 py-3">Très bon : constructeur + architecte déjà désignés</td>
                  <td className="px-5 py-3">Très bon : variantes techniques encore ouvertes</td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-mono text-[11px] font-semibold text-indigo-700">
                    MOE_ATTRIBUE / MOEX
                  </td>
                  <td className="px-5 py-3 font-medium">Amont (12 – 24 mois)</td>
                  <td className="px-5 py-3">Veille automatique via Watchlist</td>
                  <td className="px-5 py-3">Idéal prescription CCTP (Architecte / BET / MOEX)</td>
                </tr>
                <tr>
                  <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">
                    MAPA &lt; 90 k€ (Ouverts)
                  </td>
                  <td className="px-5 py-3 font-medium">J-X avant remise</td>
                  <td className="px-5 py-3">Espace dédié PME &amp; artisans : métier, pièces &amp; DCE</td>
                  <td className="px-5 py-3">Lots spécialisés accessibles en direct</td>
                </tr>
              </tbody>
            </table>
          </div>
        </RevealOnScroll>
      </section>

      {/* 7. Comment ça marche */}
      <section className="mx-auto max-w-6xl border-t border-slate-100 px-6 py-24 sm:px-10">
        <RevealOnScroll>
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Comment ça marche
            </div>
            <h2
              className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              Opérationnel en 4 étapes simples.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01',
                title: 'Choisissez votre vue',
                desc: 'Radar Grands Chantiers (> 5 M€) ou Espace PME/Artisans (< 90 k€).',
              },
              {
                num: '02',
                title: 'Filtrez votre secteur',
                desc: 'Département, corps d’état, CPV, famille BOAMP, année et mois.',
              },
              {
                num: '03',
                title: 'Ouvrez la fiche prête',
                desc: 'Équipe Loi MOP + agence locale ≤ 80 km, ou checklist pièces + DCE.',
              },
              {
                num: '04',
                title: 'Démarchez & suivez',
                desc: 'Décideurs LinkedIn, export CSV, suivi candidatures et alertes Watchlist.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="font-mono text-xs font-bold text-blue-600">{step.num}</span>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 9. Chiffres clés */}
      <section className="mx-auto max-w-6xl border-t border-slate-100 px-6 py-20 sm:px-10">
        <RevealOnScroll>
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {[
              { value: '6 900+', label: 'Opérations BTP centralisées (France entière)' },
              { value: '1 160+', label: 'Grands chantiers > 5 M€ qualifiés' },
              { value: '≤ 80 km', label: 'Résolution automatique de l’agence locale' },
              { value: '24 mois', label: 'Historique Loi MOP (Archi / BET / MOEX)' },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 text-center">
                <div
                  className="text-3xl font-normal text-blue-600 sm:text-4xl"
                  style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
                >
                  {kpi.value}
                </div>
                <div className="mt-2 text-xs text-slate-600">{kpi.label}</div>
              </div>
            ))}
          </div>
        </RevealOnScroll>
      </section>

      {/* 11. FAQ */}
      <section className="mx-auto max-w-4xl border-t border-slate-100 px-6 py-24 sm:px-10">
        <RevealOnScroll>
          <div className="text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">FAQ</div>
            <h2
              className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              Questions fréquentes.
            </h2>
          </div>

          <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.r}</p>}
                </div>
              );
            })}
          </div>
        </RevealOnScroll>
      </section>

      {/* 12. CTA final */}
      <section className="mx-auto max-w-6xl px-6 pb-20 sm:px-10">
        <RevealOnScroll>
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/70 px-6 py-16 text-center sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-10 opacity-70 blur-3xl"
              style={{
                background:
                  'radial-gradient(circle at 25% 35%, rgba(59,130,246,0.22), transparent 55%), radial-gradient(circle at 75% 65%, rgba(16,185,129,0.18), transparent 55%)',
              }}
            />
            <div className="relative z-10 mx-auto max-w-2xl">
              <h2
                className="text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
                style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
              >
                Transformez les données publiques en chantiers signés.
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                Grands chantiers &gt; 5 M€ ou appels d’offres &lt; 90 k€ : testez gratuitement sur votre
                département dès aujourd’hui.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#top"
                  onClick={(e) => {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
                >
                  Accéder gratuitement
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Sans carte bancaire
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Annulable à tout moment
                </span>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </section>

      {/* 13. Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 text-xs text-slate-500 sm:px-10">
          <div className="font-semibold text-slate-700">© {new Date().getFullYear()} CRM GOAMP BTP</div>
          <div className="flex flex-wrap items-center gap-5">
            <span>Mentions légales</span>
            <span>Politique de confidentialité</span>
            <span>CGU</span>
            <span>Gestion des cookies</span>
            <span>Contact</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
