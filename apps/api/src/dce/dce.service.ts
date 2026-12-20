import AdmZip from 'adm-zip';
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
import {
  buildChecklistControlMarkdown,
  buildDc1Markdown,
  buildDc2Markdown,
  DossierVerificationReport,
  DossierVerificationSchema,
  OperationSummaryForDossier,
} from './dossier-builder';

export interface DceStatusResponse {
  dossier: DossierDce | null;
  analyse: DceAnalyse | null;
  checklistCroisee: ChecklistCroiseeItem[];
  dateLimiteReference: string | null;
  verification: DossierVerificationReport | null;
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
    const parsedVerification = dossier?.rapportVerificationJson
      ? DossierVerificationSchema.safeParse(dossier.rapportVerificationJson)
      : null;
    const verification = parsedVerification?.success ? parsedVerification.data : null;

    if (!dossier || !dossier.analyseJson) {
      return {
        dossier,
        analyse: null,
        checklistCroisee: [],
        dateLimiteReference: candidature.operation.dateLimiteReponse
          ? candidature.operation.dateLimiteReponse.toISOString()
          : null,
        verification,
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
        verification,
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
      verification,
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
      verification: null,
    };
  }

  private async loadCandidatureContext(userId: string, candidatureId: string) {
    const candidature = await this.prisma.candidature.findUnique({
      where: { id: candidatureId },
      include: {
        dossierDce: true,
        operation: {
          include: {
            avis: {
              select: { numeroConsultation: true },
              take: 1,
            },
          },
        },
      },
    });
    if (!candidature) {
      throw new NotFoundException(`Candidature ${candidatureId} introuvable.`);
    }

    const [profil, documents, references] = await Promise.all([
      this.prisma.profilActivite.findUnique({ where: { userId } }),
      this.prisma.documentEntreprise.findMany({ where: { userId } }),
      this.prisma.referenceChantier.findMany({
        where: { userId },
        orderBy: [{ annee: 'desc' }],
        take: 10,
      }),
    ]);

    const opSummary: OperationSummaryForDossier = {
      objet: candidature.operation.objet,
      nomAcheteur: candidature.operation.nomAcheteur,
      siretAcheteur: candidature.operation.siretAcheteur,
      urlProfilAcheteur: candidature.operation.urlProfilAcheteur,
      dateLimiteReponse: candidature.operation.dateLimiteReponse,
      numeroConsultation: candidature.operation.avis?.[0]?.numeroConsultation ?? null,
    };

    const parsedAnalyse = candidature.dossierDce?.analyseJson
      ? DceAnalyseSchema.safeParse(candidature.dossierDce.analyseJson)
      : null;
    const analyse = parsedAnalyse?.success ? parsedAnalyse.data : null;

    return { candidature, opSummary, profil, documents, references, analyse };
  }

  async generateDossier(userId: string, candidatureId: string) {
    const { candidature, opSummary, profil, references, analyse } =
      await this.loadCandidatureContext(userId, candidatureId);

    const dc1Markdown = buildDc1Markdown(opSummary, profil);
    const dc2Markdown = buildDc2Markdown(opSummary, profil);

    const criteresText = analyse?.criteresNotation?.length
      ? analyse.criteresNotation
          .map((c) => `- ${c.critere}${c.ponderation ? ` (${c.ponderation})` : ''}`)
          .join('\n')
      : '- Valeur technique et méthodologie';

    const refsText = references.length
      ? references
          .map(
            (r) =>
              `- ${r.titre} (${r.annee ?? 'NC'}) — ${r.maitreOuvrage}${r.montant ? ` · ${r.montant} € HT` : ''}${r.description ? ` : ${r.description}` : ''}`,
          )
          .join('\n')
      : '- Aucune référence enregistrée dans le Coffre-fort.';

    const cctpExcerpt = candidature.dossierDce?.texteExtrait?.slice(0, 6000) ?? '';

    const prompt = [
      `Tu es un directeur technique BTP rédigeant un premier jet de Mémoire Technique professionnel en français (format Markdown).`,
      `Marché : "${opSummary.objet}" pour "${opSummary.nomAcheteur}".`,
      `Entreprise candidate : ${profil?.raisonSociale ?? 'Entreprise BTP'} (Corps d'état : ${profil?.corpsEtat?.join(', ') || 'BTP'}, Qualifications : ${profil?.qualifications?.join(', ') || 'NC'}).`,
      `\nCritères de notation du RC :\n${criteresText}`,
      `\nRéférences chantiers de l'entreprise à valoriser :\n${refsText}`,
      cctpExcerpt ? `\nExtrait du DCE/CCTP :\n${cctpExcerpt}` : '',
      `\nStructure attendue :`,
      `1. Compréhension du besoin et contexte du chantier`,
      `2. Méthodologie d'exécution, phasage et gestion des contraintes`,
      `3. Moyens humains, matériels et encadrement affectés`,
      `4. Qualité, sécurité (PPSPS) et démarche environnementale / gestion des déchets`,
      `5. Références similaires`,
      `Sois concret, structuré, et signale par [À COMPLÉTER] les chiffres spécifiques manquants.`,
    ]
      .filter(Boolean)
      .join('\n');

    const brouillonMemoire = await this.llmService.generateText(prompt, {
      temperature: 0.3,
      maxTokens: 2500,
    });

    const dossier = await this.prisma.dossierDce.upsert({
      where: { candidatureId },
      update: { brouillonMemoire },
      create: {
        candidatureId,
        brouillonMemoire,
        statutAnalyse: analyse ? 'ANALYSE_OK' : 'EN_ATTENTE',
      },
    });

    return {
      dossier,
      dc1Markdown,
      dc2Markdown,
      brouillonMemoire,
    };
  }

  async updateMemoire(candidatureId: string, brouillonMemoire: string) {
    const existing = await this.prisma.dossierDce.findUnique({
      where: { candidatureId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Dossier DCE pour candidature ${candidatureId} introuvable.`);
    }
    return this.prisma.dossierDce.update({
      where: { candidatureId },
      data: { brouillonMemoire },
    });
  }

  async verifyDossier(
    userId: string,
    candidatureId: string,
  ): Promise<DossierVerificationReport> {
    const { candidature, opSummary, documents, analyse } = await this.loadCandidatureContext(
      userId,
      candidatureId,
    );
    const dossier = candidature.dossierDce;
    if (!dossier) {
      throw new BadRequestException("Analysez ou générez d'abord le dossier avant vérification.");
    }

    const deadlineDate = this.resolveDeadline(opSummary.dateLimiteReponse, analyse);
    const checklist = analyse ? buildCrossedChecklist(analyse, documents, deadlineDate) : [];

    const deterministicAnomalies: DossierVerificationReport['anomalies'] = [];
    for (const item of checklist) {
      if (item.statut === 'MANQUANT' && item.obligatoire) {
        deterministicAnomalies.push({
          severite: 'BLOQUANT',
          message: `Pièce obligatoire manquante dans le Coffre-fort : ${item.nom}.`,
        });
      } else if (item.statut === 'EXPIRE_AVANT_CLOTURE') {
        deterministicAnomalies.push({
          severite: 'BLOQUANT',
          message: `Document expiré avant la clôture du marché : ${item.nom} (${item.message}).`,
        });
      }
    }
    if (!dossier.brouillonMemoire?.trim()) {
      deterministicAnomalies.push({
        severite: 'ATTENTION',
        message: 'Le brouillon de Mémoire Technique n’a pas encore été généré.',
      });
    }
    if (analyse?.visiteObligatoire) {
      deterministicAnomalies.push({
        severite: 'ATTENTION',
        message: `Visite de site obligatoire : ${analyse.detailsVisite ?? 'vérifier les modalités dans le RC'}.`,
      });
    }

    const prompt = [
      `Tu es un contrôleur qualité des réponses aux marchés publics BTP.`,
      `Marché : "${opSummary.objet}".`,
      `Checklist pièces :\n${checklist.map((c) => `- ${c.nom} : ${c.statut} (${c.message})`).join('\n') || 'Aucune checklist extraite'}`,
      `Mémoire technique (extrait) :\n${(dossier.brouillonMemoire ?? '').slice(0, 4000)}`,
      `Vérifie la cohérence globale et renvoie un JSON strict avec :`,
      `- pretADeposer (boolean)`,
      `- scorePreparation (0 à 100)`,
      `- anomalies: [{ severite: "BLOQUANT" | "ATTENTION", message }]`,
      `- pointsValidationHumaine: string[] (actions que l'humain doit vérifier avant envoi sur PLACE/AchatPublic)`,
    ].join('\n\n');

    const llmReport = await this.llmService.extractStructured(prompt, DossierVerificationSchema);
    const mergedAnomalies = [...deterministicAnomalies, ...llmReport.anomalies];
    const hasBlocker = mergedAnomalies.some((a) => a.severite === 'BLOQUANT');

    const finalReport: DossierVerificationReport = {
      pretADeposer: !hasBlocker && llmReport.pretADeposer,
      scorePreparation: hasBlocker
        ? Math.min(llmReport.scorePreparation, 65)
        : llmReport.scorePreparation,
      anomalies: mergedAnomalies,
      pointsValidationHumaine:
        llmReport.pointsValidationHumaine.length > 0
          ? llmReport.pointsValidationHumaine
          : [
              'Compléter et chiffrer le BPU / DQE / DPGF',
              "Signer l'Acte d'Engagement et apposer la signature électronique eIDAS",
            ],
    };

    await this.prisma.dossierDce.update({
      where: { candidatureId },
      data: {
        rapportVerificationJson: finalReport as unknown as Prisma.InputJsonValue,
      },
    });

    return finalReport;
  }

  async exportDossierZip(
    userId: string,
    candidatureId: string,
  ): Promise<{ filename: string; buffer: Buffer }> {
    const { candidature, opSummary, profil, documents, analyse } =
      await this.loadCandidatureContext(userId, candidatureId);
    const dossier = candidature.dossierDce;
    const deadlineDate = this.resolveDeadline(opSummary.dateLimiteReponse, analyse);
    const checklist = analyse ? buildCrossedChecklist(analyse, documents, deadlineDate) : [];
    const parsedVerification = dossier?.rapportVerificationJson
      ? DossierVerificationSchema.safeParse(dossier.rapportVerificationJson)
      : null;
    const verification = parsedVerification?.success ? parsedVerification.data : null;

    const zip = new AdmZip();
    zip.addFile(
      '01_Candidature_DC1_DC2/DC1_Lettre_Candidature.md',
      Buffer.from(buildDc1Markdown(opSummary, profil), 'utf8'),
    );
    zip.addFile(
      '01_Candidature_DC1_DC2/DC2_Declaration_Candidat.md',
      Buffer.from(buildDc2Markdown(opSummary, profil), 'utf8'),
    );

    const addedDocIds = new Set<string>();
    for (const item of checklist) {
      if (item.statut === 'OK' && item.documentId && !addedDocIds.has(item.documentId)) {
        const doc = documents.find((d) => d.id === item.documentId);
        if (doc) {
          const fileBuffer = await this.storage.readFile(doc.cheminStockage).catch(() => null);
          if (fileBuffer) {
            zip.addFile(`02_Pieces_Administratives/${doc.categorie}_${doc.nomFichier}`, fileBuffer);
            addedDocIds.add(doc.id);
          }
        }
      }
    }

    zip.addFile(
      '03_Memoire_Technique_Brouillon/Memoire_Technique_Brouillon.md',
      Buffer.from(
        dossier?.brouillonMemoire?.trim() ||
          '# Mémoire Technique\n\nGénérez le brouillon depuis l’Atelier Dossier IA avant export.',
        'utf8',
      ),
    );

    zip.addFile(
      'CHECKLIST_CONTROLE.md',
      Buffer.from(
        buildChecklistControlMarkdown({
          op: opSummary,
          analyse,
          checklist,
          verification,
        }),
        'utf8',
      ),
    );

    const slug = opSummary.objet
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);

    return {
      filename: `dossier-${slug || candidatureId}.zip`,
      buffer: zip.toBuffer(),
    };
  }
}
