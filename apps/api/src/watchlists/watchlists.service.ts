import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AlertNotificationSummary, WatchlistSummary } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWatchlistDto } from './dto/create-watchlist.dto';

interface EvaluableOperation {
  id: string;
  objet: string;
  nomAcheteur: string;
  codeDepartement: string | null;
  stade: string;
  montantTotal: number | null;
  eligible5m: boolean;
  avis: Array<{ cpv: string[] }>;
  intervenants: Array<{ nomSociete: string }>;
}

interface EvaluableWatchlist {
  id: string;
  nom: string;
  codeDepartements: string[];
  cpvPrefixes: string[];
  entreprisesSuivies: string[];
  montantMin: number;
  stadesCibles: string[];
  webhookUrl: string | null;
}

@Injectable()
export class WatchlistsService {
  private readonly logger = new Logger(WatchlistsService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listWatchlists(): Promise<WatchlistSummary[]> {
    const rows = await this.prisma.watchlist.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { alertes: true } },
      },
    });

    return rows.map((w) => ({
      id: w.id,
      nom: w.nom,
      codeDepartements: w.codeDepartements,
      cpvPrefixes: w.cpvPrefixes,
      entreprisesSuivies: w.entreprisesSuivies,
      montantMin: w.montantMin,
      stadesCibles: w.stadesCibles,
      webhookUrl: w.webhookUrl,
      actif: w.actif,
      alertsCount: w._count.alertes,
    }));
  }

  async createWatchlist(dto: CreateWatchlistDto): Promise<WatchlistSummary> {
    const created = await this.prisma.watchlist.create({
      data: {
        nom: dto.nom.trim(),
        codeDepartements: (dto.codeDepartements ?? []).map((d) => d.trim()).filter(Boolean),
        cpvPrefixes: (dto.cpvPrefixes ?? []).map((c) => c.trim()).filter(Boolean),
        entreprisesSuivies: (dto.entreprisesSuivies ?? []).map((e) => e.trim()).filter(Boolean),
        montantMin: dto.montantMin ?? 5000000,
        stadesCibles: dto.stadesCibles ?? [],
        webhookUrl: dto.webhookUrl?.trim() || null,
        actif: dto.actif ?? true,
      },
    });

    return { ...created, alertsCount: 0 };
  }

  async deleteWatchlist(id: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.watchlist.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Watchlist ${id} introuvable`);
    }
    await this.prisma.watchlist.delete({ where: { id } });
    return { deleted: true, id };
  }

  async listAlerts(unreadOnly = false): Promise<{
    items: AlertNotificationSummary[];
    unreadCount: number;
  }> {
    const [unreadCount, rows] = await Promise.all([
      this.prisma.alertNotification.count({ where: { lu: false } }),
      this.prisma.alertNotification.findMany({
        where: unreadOnly ? { lu: false } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: {
          watchlist: { select: { nom: true } },
          operation: { select: { objet: true, stade: true, montantTotal: true } },
        },
      }),
    ]);

    return {
      unreadCount,
      items: rows.map((row) => ({
        id: row.id,
        watchlistId: row.watchlistId,
        watchlistNom: row.watchlist.nom,
        operationId: row.operationId,
        operationObjet: row.operation.objet,
        operationStade: row.operation.stade,
        operationMontant: row.operation.montantTotal,
        titre: row.titre,
        message: row.message,
        lu: row.lu,
        webhookSent: row.webhookSent,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  async markAlertRead(id: string): Promise<{ id: string; lu: boolean }> {
    const updated = await this.prisma.alertNotification.update({
      where: { id },
      data: { lu: true },
    });
    return { id: updated.id, lu: updated.lu };
  }

  async markAllRead(): Promise<{ updatedCount: number }> {
    const res = await this.prisma.alertNotification.updateMany({
      where: { lu: false },
      data: { lu: true },
    });
    return { updatedCount: res.count };
  }

  async scanWatchlist(watchlistId: string): Promise<{ watchlistId: string; alertsTriggered: number }> {
    const watchlist = await this.prisma.watchlist.findUnique({ where: { id: watchlistId } });
    if (!watchlist) {
      throw new NotFoundException(`Watchlist ${watchlistId} introuvable`);
    }

    const operations = await this.prisma.operationBTP.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        avis: { select: { cpv: true } },
        intervenants: { select: { nomSociete: true } },
      },
    });

    let alertsTriggered = 0;
    for (const op of operations) {
      if (this.matchesWatchlist(op, watchlist)) {
        await this.triggerAlert(op, watchlist);
        alertsTriggered += 1;
      }
    }

    return { watchlistId, alertsTriggered };
  }

  async evaluateOperation(operationId: string): Promise<{ operationId: string; alertsTriggered: number }> {
    const operation = await this.prisma.operationBTP.findUnique({
      where: { id: operationId },
      include: {
        avis: { select: { cpv: true } },
        intervenants: { select: { nomSociete: true } },
      },
    });

    if (!operation) {
      return { operationId, alertsTriggered: 0 };
    }

    const watchlists = await this.prisma.watchlist.findMany({
      where: { actif: true },
    });

    let alertsTriggered = 0;
    for (const wl of watchlists) {
      if (this.matchesWatchlist(operation, wl)) {
        await this.triggerAlert(operation, wl);
        alertsTriggered += 1;
      }
    }

    return { operationId, alertsTriggered };
  }

  private matchesWatchlist(op: EvaluableOperation, wl: EvaluableWatchlist): boolean {
    if (wl.montantMin > 0) {
      const amount = op.montantTotal ?? (op.eligible5m ? 5000000 : 0);
      if (amount < wl.montantMin) return false;
    }

    if (wl.codeDepartements.length > 0) {
      if (!op.codeDepartement || !wl.codeDepartements.includes(op.codeDepartement)) {
        return false;
      }
    }

    if (wl.stadesCibles.length > 0 && !wl.stadesCibles.includes(op.stade)) {
      return false;
    }

    if (wl.cpvPrefixes.length > 0) {
      const allCpv = op.avis.flatMap((a) => a.cpv);
      const cpvMatch = allCpv.some((code) => wl.cpvPrefixes.some((p) => code.startsWith(p)));
      if (!cpvMatch) return false;
    }

    if (wl.entreprisesSuivies.length > 0) {
      const haystack = [op.nomAcheteur, ...op.intervenants.map((i) => i.nomSociete)]
        .join(' ')
        .toUpperCase();
      const companyMatch = wl.entreprisesSuivies.some((name) =>
        haystack.includes(name.toUpperCase()),
      );
      if (!companyMatch) return false;
    }

    return true;
  }

  private async triggerAlert(op: EvaluableOperation, wl: EvaluableWatchlist): Promise<void> {
    const titre = `[${wl.nom}] ${op.objet}`;
    const message = `Stade ${op.stade} · Dépt ${op.codeDepartement ?? '—'} · Acheteur : ${op.nomAcheteur}`;

    let webhookSent = false;
    if (wl.webhookUrl) {
      try {
        const res = await fetch(wl.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: `${titre}\n${message}`,
            watchlist: wl.nom,
            operationId: op.id,
            stade: op.stade,
            montantTotal: op.montantTotal,
          }),
        });
        webhookSent = res.ok;
      } catch (err) {
        this.logger.warn(`Webhook failed for watchlist ${wl.id}: ${String(err)}`);
      }
    }

    await this.prisma.alertNotification.upsert({
      where: {
        watchlistId_operationId: {
          watchlistId: wl.id,
          operationId: op.id,
        },
      },
      create: {
        watchlistId: wl.id,
        operationId: op.id,
        titre,
        message,
        webhookSent,
      },
      update: {
        titre,
        message,
      },
    });
  }
}
