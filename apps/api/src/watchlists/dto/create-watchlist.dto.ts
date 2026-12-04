import { IsArray, IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { StadeOperation } from '@crm/db';

export class CreateWatchlistDto {
  @IsString()
  @IsNotEmpty()
  nom!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  codeDepartements?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cpvPrefixes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  entreprisesSuivies?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  montantMin?: number;

  @IsOptional()
  @IsArray()
  stadesCibles?: StadeOperation[];

  @IsOptional()
  @IsString()
  webhookUrl?: string;

  @IsOptional()
  @IsBoolean()
  actif?: boolean;
}
