import { IsEnum, IsOptional, IsString } from 'class-validator';
import { StatutCandidature } from '@crm/db';

export class UpsertCandidatureDto {
  @IsEnum(StatutCandidature)
  statut!: StatutCandidature;

  @IsOptional()
  @IsString()
  note?: string;
}
