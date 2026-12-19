import { CategorieDocument } from '@crm/db';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';

export class CreateDocumentDto {
  @IsEnum(CategorieDocument)
  categorie!: CategorieDocument;

  @IsString()
  @MinLength(2)
  titre!: string;

  @IsOptional()
  @IsString()
  dateEmission?: string;

  @IsOptional()
  @IsString()
  dateValidite?: string;
}

export class UpdateDocumentDto {
  @IsOptional()
  @IsEnum(CategorieDocument)
  categorie?: CategorieDocument;

  @IsOptional()
  @IsString()
  @MinLength(2)
  titre?: string;

  @IsOptional()
  @IsString()
  dateEmission?: string | null;

  @IsOptional()
  @IsString()
  dateValidite?: string | null;
}

export class CreateReferenceChantierDto {
  @IsString()
  @MinLength(2)
  titre!: string;

  @IsString()
  @MinLength(2)
  maitreOuvrage!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  montant?: number;

  @IsOptional()
  @IsInt()
  @Min(1950)
  annee?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  corpsEtat?: string[];

  @IsOptional()
  @IsString()
  description?: string;
}
