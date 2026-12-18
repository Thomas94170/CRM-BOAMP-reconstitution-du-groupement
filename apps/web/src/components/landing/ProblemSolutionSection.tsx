'use client';

import { Layers, MapPin, Search, Users } from 'lucide-react';

export function ProblemSolutionSection() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-16 px-6 py-14 sm:px-10">
      {/* 4. Problème / Enjeu */}
      <div>
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            4. Le constat terrain
          </div>
          <h2
            className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            Pourquoi les portails classiques et marketplaces vous font perdre des chantiers.
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="text-sm font-semibold text-slate-900">Vecteur Plus : brut et coûteux</div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Des flux d’annonces à trier à la main avec un abonnement lourd, sans lien entre l’architecte
              d’il y a 18 mois et le mandataire d’aujourd’hui, ni l’agence locale d’exécution.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="text-sm font-semibold text-slate-900">Obat : devis &amp; petits leads</div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Utile pour facturer en aval, mais sans accès aux chantiers &gt; 5 M€, ni aux loueurs d’engins
              ou aux prescripteurs qui veulent parler aux architectes et MOEX.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="text-sm font-semibold text-slate-900">25 min perdues par chantier</div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Croiser BOAMP, DECP, Sirene et LinkedIn à la main ralentit vos équipes commerciales — alors que
              les commandes partent dès l’attribution.
            </p>
          </div>
        </div>
      </div>

      {/* 5. Solution, Bénéfices & Tableau des stades */}
      <div>
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            5. Solution &amp; Bénéfices
          </div>
          <h2
            className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            Ce que vos équipes obtiennent, à chaque stade du chantier.
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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

        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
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
      </div>
    </div>
  );
}
