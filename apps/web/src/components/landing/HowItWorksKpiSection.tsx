'use client';

export function HowItWorksKpiSection() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-14 px-6 py-10 sm:px-10">
      <div>
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            7. Comment ça marche
          </div>
          <h2
            className="mt-2 text-3xl font-normal tracking-tight text-slate-900 sm:text-4xl"
            style={{ fontFamily: 'var(--font-serif), Georgia, serif' }}
          >
            Opérationnel en 4 étapes simples.
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
      </div>

      {/* 9. Chiffres clés */}
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
        {[
          { value: '6 900+', label: 'Opérations BTP centralisées (France entière)' },
          { value: '1 160+', label: 'Grands chantiers > 5 M€ qualifiés' },
          { value: '≤ 80 km', label: 'Résolution automatique de l’agence locale' },
          { value: '24 mois', label: 'Historique Loi MOP (Archi / BET / MOEX)' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 text-center">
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
    </div>
  );
}
