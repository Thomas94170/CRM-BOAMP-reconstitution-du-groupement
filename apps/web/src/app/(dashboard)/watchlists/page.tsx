'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, CheckCheck, Plus, Radar, Trash2 } from 'lucide-react';
import { AlertNotificationSummary, formatMontantEur, WatchlistSummary } from '@crm/shared';
import { apiFetch } from '@/lib/api-client';

function parseCsvList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function WatchlistsPage() {
  const [watchlists, setWatchlists] = useState<WatchlistSummary[]>([]);
  const [alerts, setAlerts] = useState<AlertNotificationSummary[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [nom, setNom] = useState('');
  const [depts, setDepts] = useState('');
  const [cpvs, setCpvs] = useState('');
  const [entreprises, setEntreprises] = useState('');
  const [montantMin, setMontantMin] = useState('5000000');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [wlRes, alRes] = await Promise.all([
      apiFetch<WatchlistSummary[]>('/watchlists'),
      apiFetch<{ items: AlertNotificationSummary[]; unreadCount: number }>('/watchlists/alerts'),
    ]);
    setWatchlists(wlRes);
    setAlerts(alRes.items);
    setUnreadCount(alRes.unreadCount);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadData().finally(() => setLoading(false));
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/watchlists', {
        method: 'POST',
        body: JSON.stringify({
          nom: nom.trim(),
          codeDepartements: parseCsvList(depts),
          cpvPrefixes: parseCsvList(cpvs),
          entreprisesSuivies: parseCsvList(entreprises),
          montantMin: Number(montantMin) || 0,
          webhookUrl: webhookUrl.trim() || undefined,
        }),
      });
      setNom('');
      setDepts('');
      setCpvs('');
      setEntreprises('');
      setWebhookUrl('');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleScan = async (watchlistId: string) => {
    await apiFetch(`/watchlists/${watchlistId}/scan`, { method: 'POST' });
    await loadData();
  };

  const handleDelete = async (watchlistId: string) => {
    await apiFetch(`/watchlists/${watchlistId}`, { method: 'DELETE' });
    await loadData();
  };

  const handleMarkRead = async (alertId: string) => {
    await apiFetch(`/watchlists/alerts/${alertId}/read`, { method: 'PATCH' });
    await loadData();
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/watchlists/alerts/read-all', { method: 'POST' });
    await loadData();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Watchlists &amp; Alertes</h1>
          <p className="text-xs text-slate-500">
            Surveillance automatique des nouveaux chantiers &gt; 5 M€, zones, CPV et entreprises cibles.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
          <Bell className="h-3.5 w-3.5" />
          {unreadCount} alerte(s) non lue(s)
        </div>
      </div>

      {/* Création de watchlist */}
      <form onSubmit={handleCreate} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Nouvelle watchlist
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Nom de la watchlist *"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="Départements (ex. 21, 71, 75)"
            value={depts}
            onChange={(e) => setDepts(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="Préfixes CPV (ex. 4521, 712)"
            value={cpvs}
            onChange={(e) => setCpvs(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="Entreprises suivies (ex. DEMATHIEU, BOUYGUES)"
            value={entreprises}
            onChange={(e) => setEntreprises(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            placeholder="Montant min €"
            value={montantMin}
            onChange={(e) => setMontantMin(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="url"
            placeholder="Webhook Slack / Teams (optionnel)"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            className="rounded-md border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Créer la watchlist
          </button>
        </div>
      </form>

      {loading ? (
        <div className="text-sm text-slate-500">Chargement des watchlists...</div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Liste des Watchlists */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Watchlists actives ({watchlists.length})</h2>
            {watchlists.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-500">
                Aucune watchlist configurée.
              </div>
            ) : (
              watchlists.map((wl) => (
                <div key={wl.id} className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{wl.nom}</div>
                      <div className="text-[11px] text-slate-500">
                        Seuil : {formatMontantEur(wl.montantMin)}
                        {wl.codeDepartements.length > 0 && ` · Dépts : ${wl.codeDepartements.join(', ')}`}
                        {wl.cpvPrefixes.length > 0 && ` · CPV : ${wl.cpvPrefixes.join(', ')}`}
                        {wl.entreprisesSuivies.length > 0 &&
                          ` · Entreprises : ${wl.entreprisesSuivies.join(', ')}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleScan(wl.id)}
                        className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                      >
                        <Radar className="h-3 w-3" />
                        Scanner maintenant
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(wl.id)}
                        aria-label={`Supprimer ${wl.nom}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Flux des Alertes */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Alertes récentes ({alerts.length})</h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Tout marquer lu
                </button>
              )}
            </div>
            {alerts.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-500">
                Aucune alerte déclenchée pour le moment.
              </div>
            ) : (
              alerts.map((al) => (
                <div
                  key={al.id}
                  className={`space-y-1.5 rounded-lg border p-4 ${
                    al.lu ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/operations/${al.operationId}`}
                      className="text-xs font-bold text-slate-900 hover:text-blue-600 hover:underline"
                    >
                      {al.titre}
                    </Link>
                    {!al.lu && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(al.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Check className="h-3 w-3" />
                        Marquer lu
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600">{al.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
