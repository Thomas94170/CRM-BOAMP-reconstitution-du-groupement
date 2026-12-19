import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { CoffreFortModule } from './coffre-fort/coffre-fort.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { ContactsModule } from './contacts/contacts.module';
import { DceModule } from './dce/dce.module';
import { DpeModule } from './dpe/dpe.module';
import { EmbeddingsModule } from './embeddings/embeddings.module';
import { HealthController } from './health.controller';
import { IngestionModule } from './ingestion/ingestion.module';
import { LlmModule } from './llm/llm.module';
import { MissionsModule } from './missions/missions.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { OperationsModule } from './operations/operations.module';
import { PrismaModule } from './prisma/prisma.module';
import { SireneModule } from './sirene/sirene.module';
import { SitadelModule } from './sitadel/sitadel.module';
import { WatchlistsModule } from './watchlists/watchlists.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    CoffreFortModule,
    ContactsModule,
    DceModule,
    DpeModule,
    EmbeddingsModule,
    IngestionModule,
    LlmModule,
    MissionsModule,
    OnboardingModule,
    OperationsModule,
    SireneModule,
    SitadelModule,
    WatchlistsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
