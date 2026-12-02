import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { AlertNotificationSummary, WatchlistSummary } from '@crm/shared';
import { CreateWatchlistDto } from './dto/create-watchlist.dto';
import { WatchlistsService } from './watchlists.service';

@Controller('watchlists')
export class WatchlistsController {
  constructor(@Inject(WatchlistsService) private readonly watchlistsService: WatchlistsService) {}

  @Get()
  listWatchlists(): Promise<WatchlistSummary[]> {
    return this.watchlistsService.listWatchlists();
  }

  @Post()
  createWatchlist(@Body() dto: CreateWatchlistDto): Promise<WatchlistSummary> {
    return this.watchlistsService.createWatchlist(dto);
  }

  @Delete(':id')
  deleteWatchlist(@Param('id') id: string): Promise<{ deleted: true; id: string }> {
    return this.watchlistsService.deleteWatchlist(id);
  }

  @Post(':id/scan')
  scanWatchlist(@Param('id') id: string): Promise<{ watchlistId: string; alertsTriggered: number }> {
    return this.watchlistsService.scanWatchlist(id);
  }

  @Get('alerts')
  listAlerts(@Query('unreadOnly') unreadOnly?: string): Promise<{
    items: AlertNotificationSummary[];
    unreadCount: number;
  }> {
    return this.watchlistsService.listAlerts(unreadOnly === 'true');
  }

  @Patch('alerts/:id/read')
  markAlertRead(@Param('id') id: string): Promise<{ id: string; lu: boolean }> {
    return this.watchlistsService.markAlertRead(id);
  }

  @Post('alerts/read-all')
  markAllRead(): Promise<{ updatedCount: number }> {
    return this.watchlistsService.markAllRead();
  }
}
