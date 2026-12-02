import { IsArray } from 'class-validator';
import { DecpRecordInput } from '../decp.service';

export class IngestDecpDto {
  @IsArray()
  records!: DecpRecordInput[];
}
