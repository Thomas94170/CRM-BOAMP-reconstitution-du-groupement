'use client';

import { FileText, MapPin } from 'lucide-react';
import { SplitText } from './SplitText';

export function NarrativeSection() {
  return (
    <div className="relative mx-auto w-full max-w-6xl px-6 py-10 sm:px-10">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <p
            className="text-xl leading-snug text-slate-300"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            BOAMP, DECP &amp; Sirene tombent.
            <br />
            GOAMP trouve le chantier.
          </p>

          <p
            className="text-xl leading-snug text-slate-300"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            L’équipe &amp; l’agence locale
            <br />
            à ≤ 80 km sont reconstituées.
          </p>

          <div className="pt-2">
            <div className="mb-3 h-4 w-4 rounded-full bg-blue-600" />
            <h2
              className="text-3xl font-normal leading-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
            >
              <SplitText text="GOAMP prépare." />
              <br />
              <SplitText text="Vous démarchez." italicWord="démarchez" delayOffset={0.14} />
            </h2>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500">
              Tout arrive prêt à exploiter : mandataire, architecte, BET, MOEX et décideurs pour les &gt; 5 M€,
              ou dossier complet avec DCE pour les &lt; 90 k€.
            </p>
          </div>
        </div>

        <div className="relative lg:col-span-7">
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
                L’équipe projet complète a été reliée sur 24 mois (Loi MOP). La requête LinkedIn ciblée Directeur
                d’agence / Directeur de travaux et l’export CSV sont prêts.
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
    </div>
  );
}
