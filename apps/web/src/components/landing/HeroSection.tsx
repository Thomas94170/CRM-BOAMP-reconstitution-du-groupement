'use client';

import { useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { SplitText } from './SplitText';

export function HeroSection() {
  const [email, setEmail] = useState('');
  const [requested, setRequested] = useState(false);

  const handleRequestAccess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setRequested(true);
  };

  return (
    <div className="relative mx-auto w-full max-w-6xl px-6 py-8 sm:px-10">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-xs text-slate-600 shadow-2xs">
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-white">
              Gratuit
            </span>
            <span>Données publiques BOAMP, DECP &amp; Sirene centralisées</span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          </div>

          <h1
            className="text-4xl font-normal leading-[1.04] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            <SplitText text="Vos chantiers BTP," />
            <br />
            <SplitText text="prêts à démarcher." delayOffset={0.16} />
          </h1>

          <p className="mt-5 max-w-xl text-sm leading-relaxed text-slate-600">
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

          <form onSubmit={handleRequestAccess} className="mt-7 flex flex-wrap items-center gap-2.5">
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
            <p className="mt-2.5 text-xs font-medium text-emerald-700">
              Demande enregistrée (aperçu lecture seule) pour {email}.
            </p>
          )}
        </div>

        <div className="relative lg:col-span-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-10 rounded-full opacity-75 blur-3xl"
            style={{
              background:
                'radial-gradient(circle at 35% 35%, rgba(59,130,246,0.28), transparent 58%), radial-gradient(circle at 75% 45%, rgba(16,185,129,0.22), transparent 55%), radial-gradient(circle at 55% 80%, rgba(99,102,241,0.28), transparent 58%)',
            }}
          />

          <div className="relative z-10 ml-auto mb-[-26px] mr-4 hidden w-44 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg sm:block">
            <div className="text-[10px] font-bold text-slate-900">Fiche 360° · CHU Dijon</div>
            <div className="mt-1 space-y-0.5 text-[9.5px] text-slate-500">
              <div>Montant : 18,45 M€</div>
              <div>Agence : Longvic (4,2 km)</div>
              <div>Loi MOP : Archi + BET reliés</div>
            </div>
          </div>

          <div className="relative z-20 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 shadow-2xl shadow-slate-900/10">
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
              <div className="flex items-start justify-between gap-3 px-5 py-3">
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

              <div className="flex items-start justify-between gap-3 px-5 py-3">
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

              <div className="flex items-start justify-between gap-3 px-5 py-3">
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

            <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2 text-xs font-semibold text-slate-600">
              Watchlists &amp; Alertes
            </div>
            <div className="border-t border-slate-100 bg-white px-5 py-2 text-xs font-semibold text-slate-600">
              Export CSV &amp; Contacts
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
