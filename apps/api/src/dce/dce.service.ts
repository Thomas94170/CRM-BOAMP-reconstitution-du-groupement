import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DossierDce, Prisma } from '@crm/db';
import { UploadedFilePayload } from '../coffre-fort/coffre-fort.service';
import { StorageService } from '../coffre-fort/storage.service';
import { LlmService } from '../llm/llm.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildCrossedChecklist,
  ChecklistCroiseeItem,
  DceAnalyse,
  DceAnalyseSchema,
} from './dce-checklist';
import { chunkDceText, extractTextFromDceFiles } from './dce-extractor';

export interface DceStatusResponse {
  dossier: DossierDce | null;
  analyse: DceAnalyse | null;
  checklistCroisee: ChecklistCroiseeItem[];
  dateLimiteReference: string | null;
}

@Injectable()
export class DceService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(LlmService) private readonly llmService: LlmService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  private resolveDeadline(
    operationDeadline: Date | null,
    analyse: DceAnalyse | null,
  ): Date {
    if (operationDeadline) return operationDeadline;
    if (analyse?.dateLimiteReponse) {
      const parsed = new Date(analyse.dateLimiteReponse);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }

  async getDceStatus(userId: string, candidatureId: string): Promise<DceStatusResponse> {
    const candidature = await this.prisma.candidature.findUnique({
      where: { id: candidatureId },
      include: {
        operation: { select: { dateLimiteReponse: true } },
        dossierDce: true,
      },
    });
    if (!candidature) {
      throw new NotFoundException(`Candidature ${candidatureId} introuvable.`);
    }

    const dossier = candidature.dossierDce;
    if (!dossier || !dossier.analyseJson) {
      return {
        dossier,
        analyse: null,
        checklistCroisee: [],
        dateLimiteReference: candidature.operation.dateLimiteReponse
          ? candidature.operation.dateLimiteReponse.toISOString()
          : null,
      };
    }

    const parsedAnalyse = DceAnalyseSchema.safeParse(dossier.analyseJson);
    const analyse = parsedAnalyse.success ? parsedAnalyse.data : null;
    if (!analyse) {
      return {
        dossier,
        analyse: null,
        checklistCroisee: [],
        dateLimiteReference: candidature.operation.dateLimiteReponse
          ? candidature.operation.dateLimiteReponse.toISOString()
          : null,
      };
    }

    const documents = await this.prisma.documentEntreprise.findMany({
      where: { userId },
    });
    const deadlineDate = this.resolveDeadline(candidature.operation.dateLimiteReponse, analyse);
    const checklistCroisee = buildCrossedChecklist(analyse, documents, deadlineDate);

    return {
      dossier,
      analyse,
      checklistCroisee,
      dateLimiteReference: deadlineDate.toISOString(),
    };
  }

  async analyzeDce(
    userId: string,
    candidatureId: string,
    files: UploadedFilePayload[],
  ): Promise<DceStatusResponse> {
    if (!files || files.length === 0) {
      throw new BadRequestException('Veuillez uploader au moins un fichier DCE (PDF ou ZIP).');
    }

    const candidature = await this.prisma.candidature.findUnique({
      where: { id: candidatureId },
      include: {
        operation: { select: { id: true, objet: true, dateLimiteReponse: true } },
      },
    });
    if (!candidature) {
      throw new NotFoundException(`Candidature ${candidatureId} introuvable.`);
    }

    const storedFiles: Array<{ nomFichier: string; cheminStockage: string; tailleOctets: number }> = [];
    for (const file of files) {
      const saved = await this.storage.saveFile(userId, file.originalname, file.buffer);
      storedFiles.push({
        nomFichier: file.originalname,
        cheminStockage: saved.storageKey,
        tailleOctets: saved.size,
      });
    }

    const extractedText = await extractTextFromDceFiles(files);
    if (!extractedText.trim()) {
      throw new BadRequestException(
        'Aucun texte extractible trouvé dans les fichiers fournis (PDF textuel ou ZIP requis).',
      );
    }

    const chunks = chunkDceText(extractedText, 12_000);
    // Use first chunk (prioritized RC) for extraction; if multiple chunks exist, include excerpt of chunk 2
    const contextText =
      chunks.length > 1 ? `${chunks[0]}\n\n[EXTRAIT SUITE DCE]\n${chunks[1].slice(0, 4000)}` : chunks[0];

    const prompt = [
      `Tu es un assistant expert des marchés publics BTP français.`,
      `Analyse ce Règlement de Consultation (RC) / CCTP pour le marché : "${candidature.operation.objet}".`,
      `Extrais au format JSON strict :`,
      `- dateLimiteReponse : date limite au format YYYY-MM-DD ou null`,
      `- visiteObligatoire : boolean`,
      `- detailsVisite : string ou null`,
      `- variantesAutorisees : boolean ou null`,
      `- criteresNotation : tableau [{ critere, ponderation }]`,
      `- piecesExigees : tableau [{ nom, categorieCoffreFort ("KBIS"|"URSSAF"|"ATTESTATION_FISCALE"|"ASSURANCE_DECENNALE"|"QUALIFICATION"|"CV_MOYENS"|"MEMOIRE_TECHNIQUE"|"FORMULAIRE"|"AUTRE"), obligatoire, precision }]`,
      `- resumeObjet : résumé en 2 phrases des travaux attendus`,
      `\nTexte DCE :\n${contextText}`,
    ].join('\n');

    let analyse: DceAnalyse;
    try {
      analyse = await this.llmService.extractStructured(prompt, DceAnalyseSchema);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.prisma.dossierDce.upsert({
        where: { candidatureId },
        update: {
          fichiersJson: storedFiles as unknown as Prisma.InputJsonValue,
          texteExtrait: extractedText.slice(0, 100_000),
          statutAnalyse: 'ERREUR',
          erreurAnalyse: msg,
        },
        create: {
          candidatureId,
          fichiersJson: storedFiles as unknown as Prisma.InputJsonValue,
          texteExtrait: extractedText.slice(0, 100_000),
          statutAnalyse: 'ERREUR',
          erreurAnalyse: msg,
        },
      });
      throw err;
    }

    const dossier = await this.prisma.dossierDce.upsert({
      where: { candidatureId },
      update: {
        fichiersJson: storedFiles as unknown as Prisma.InputJsonValue,
        texteExtrait: extractedText.slice(0, 100_000),
        analyseJson: analyse as unknown as Prisma.InputJsonValue,
        statutAnalyse: 'ANALYSE_OK',
        erreurAnalyse: null,
      },
      create: {
        candidatureId,
        fichiersJson: storedFiles as unknown as Prisma.InputJsonValue,
        texteExtrait: extractedText.slice(0, 100_000),
        analyseJson: analyse as unknown as Prisma.InputJsonValue,
        statutAnalyse: 'ANALYSE_OK',
        erreurAnalyse: null,
      },
    });

    const documents = await this.prisma.documentEntreprise.findMany({
      where: { userId },
    });
    const deadlineDate = this.resolveDeadline(candidature.operation.dateLimiteReponse, analyse);
    const checklistCroisee = buildCrossedChecklist(analyse, documents, deadlineDate);

    return {
      dossier,
      analyse,
      checklistCroisee,
      dateLimiteReference: deadlineDate.toISOString(),
    };
  }
}
