import { Injectable, Logger } from '@nestjs/common';

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

@Injectable()
export class GeoService {
  private readonly logger = new Logger(GeoService.name);
  private readonly cache = new Map<string, GeoCoords>();

  async resolveLocationCoords(
    codeDepartement?: string | null,
    lieuExecution?: string | null,
  ): Promise<GeoCoords | null> {
    const query = [lieuExecution, codeDepartement].filter(Boolean).join(' ').trim();
    if (!query) return null;

    const cacheKey = query.toLowerCase();
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    try {
      const url = new URL('https://geo.api.gouv.fr/communes');
      if (lieuExecution?.trim()) {
        url.searchParams.set('nom', lieuExecution.trim());
      }
      if (codeDepartement?.trim()) {
        url.searchParams.set('codeDepartement', codeDepartement.trim().padStart(2, '0'));
      }
      url.searchParams.set('fields', 'centre');
      url.searchParams.set('limit', '1');

      const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      const data = (await res.json()) as Array<{ centre?: { coordinates?: [number, number] } }>;
      const coords = data[0]?.centre?.coordinates;
      if (Array.isArray(coords) && coords.length === 2) {
        const result = { longitude: coords[0], latitude: coords[1] };
        this.cache.set(cacheKey, result);
        return result;
      }
    } catch (err) {
      this.logger.warn(`Geo lookup failed for ${query}: ${err instanceof Error ? err.message : String(err)}`);
    }

    return null;
  }
}
