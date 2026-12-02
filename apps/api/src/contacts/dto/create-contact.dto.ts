import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateContactDto {
  @IsString()
  @IsNotEmpty()
  operationId!: string;

  @IsOptional()
  @IsString()
  agenceLocaleId?: string;

  @IsString()
  @IsNotEmpty()
  nomComplet!: string;

  @IsOptional()
  @IsString()
  poste?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  telephone?: string;

  @IsOptional()
  @IsString()
  linkedinUrl?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
