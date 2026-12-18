'use client';

import { useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronDown } from 'lucide-react';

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

export function FaqCtaFooterSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="flex min-h-[calc(100vh-64px)] flex-col justify-between bg-white">
      <div className="mx-auto w-full max-w-4xl px-6 pt-16 sm:px-10">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">11. FAQ</div>
          <h2
            className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            Questions fréquentes.
          </h2>
        </div>

        <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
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
      </div>

      {/* 12. CTA final */}
      <div className="mx-auto w-full max-w-6xl px-6 py-12 sm:px-10">
        <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-slate-50/70 px-6 py-12 text-center sm:px-12">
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
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-6 py-3 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700"
              >
                Accéder gratuitement
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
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
      </div>

      {/* 13. Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-7 text-xs text-slate-500 sm:px-10">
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
