import { Module } from '@nestjs/common';
import { AgenceResolverService } from './agence-resolver.service';
import { GeoService } from './geo.service';
import { RechercheEntreprisesClient } from './recherche-entreprises.client';

@Module({
  providers: [GeoService, RechercheEntreprisesClient, AgenceResolverService],
  exports: [GeoService, RechercheEntreprisesClient, AgenceResolverService],
})
export class SireneModule {}
