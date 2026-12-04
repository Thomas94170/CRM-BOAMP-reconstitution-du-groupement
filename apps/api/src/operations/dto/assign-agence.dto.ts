import { IsNotEmpty, IsString } from 'class-validator';

export class AssignAgenceDto {
  @IsString()
  @IsNotEmpty()
  agenceLocaleId!: string;
}
