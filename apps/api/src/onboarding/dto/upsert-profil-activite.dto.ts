import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class UpsertProfilActiviteDto {
  @IsOptional()
  @IsString()
  siren?: string;

  @IsOptional()
  @IsString()
  siret?: string;

  @IsOptional()
  @IsString()
  raisonSociale?: string;

  @IsOptional()
  @IsString()
  codeNaf?: string;

  @IsOptional()
  @IsString()
  adresseSiege?: string;

  @IsOptional()
  @IsString()
  codePostal?: string;

  @IsOptional()
  @IsString()
  commune?: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;

  @IsArray()
  @IsString({ each: true })
  corpsEtat!: string[];

  @IsArray()
  @IsString({ each: true })
  departements!: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  rayonKm?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  budgetMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  budgetMax?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  surfaceMinM2?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  motsCles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  qualifications?: string[];
}
