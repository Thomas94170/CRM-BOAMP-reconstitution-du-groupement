import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CategorieDocument, DocumentEntreprise, ReferenceChantier } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import {
  CATEGORIES_AVEC_EXPIRATION_OBLIGATOIRE,
  computeDocumentValidity,
  StatutValiditeDocument,
} from './document-validity';
import {
  CreateDocumentDto,
  CreateReferenceChantierDto,
  UpdateDocumentDto,
} from './dto/coffre-fort.dto';
import { StorageService } from './storage.service';

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface DocumentEntrepriseWithValidity extends DocumentEntreprise {
  statutValidite: StatutValiditeDocument;
  joursRestants: number | null;
}

@Injectable()
export class CoffreFortService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  private parseOptionalDate(value: string | null | undefined, fieldName: string): Date | null {
    if (value === undefined || value === null || value.trim() === '') {
      return null;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException(`Date invalide pour ${fieldName}.`);
    }
    return parsed;
  }

  private enrichDocument(doc: DocumentEntreprise): DocumentEntrepriseWithValidity {
    const validity = computeDocumentValidity(doc.dateValidite);
    return {
      ...doc,
      ...validity,
    };
  }

  async listDocuments(userId: string) {
    const docs = await this.prisma.documentEntreprise.findMany({
      where: { userId },
      orderBy: [{ dateValidite: 'asc' }, { createdAt: 'desc' }],
    });

    const enriched = docs.map((d) => this.enrichDocument(d));
    const summary = {
      total: enriched.length,
      valide: enriched.filter((d) => d.statutValidite === 'VALIDE').length,
      expireBientot: enriched.filter((d) => d.statutValidite === 'EXPIRE_BIENTOT').length,
      expire: enriched.filter((d) => d.statutValidite === 'EXPIRE').length,
      sansExpiration: enriched.filter((d) => d.statutValidite === 'SANS_EXPIRATION').length,
    };

    return { documents: enriched, summary };
  }

  async createDocument(
    userId: string,
    file: UploadedFilePayload | undefined,
    dto: CreateDocumentDto,
  ): Promise<DocumentEntrepriseWithValidity> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Un fichier est requis.');
    }

    const dateValidite = this.parseOptionalDate(dto.dateValidite, 'dateValidite');
    const dateEmission = this.parseOptionalDate(dto.dateEmission, 'dateEmission');

    if (CATEGORIES_AVEC_EXPIRATION_OBLIGATOIRE.has(dto.categorie) && !dateValidite) {
      throw new BadRequestException(
        `La date limite de validité est obligatoire pour la catégorie ${dto.categorie}.`,
      );
    }

    const saved = await this.storage.saveFile(userId, file.originalname, file.buffer);
    const created = await this.prisma.documentEntreprise.create({
      data: {
        userId,
        categorie: dto.categorie,
        titre: dto.titre.trim(),
        nomFichier: file.originalname,
        cheminStockage: saved.storageKey,
        mimeType: file.mimetype || 'application/octet-stream',
        tailleOctets: saved.size,
        dateEmission,
        dateValidite,
      },
    });

    return this.enrichDocument(created);
  }

  async updateDocument(
    userId: string,
    id: string,
    dto: UpdateDocumentDto,
  ): Promise<DocumentEntrepriseWithValidity> {
    const existing = await this.prisma.documentEntreprise.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`Document ${id} introuvable.`);
    }

    const nextCategorie: CategorieDocument = dto.categorie ?? existing.categorie;
    const nextDateValidite =
      dto.dateValidite !== undefined
        ? this.parseOptionalDate(dto.dateValidite, 'dateValidite')
        : existing.dateValidite;

    if (CATEGORIES_AVEC_EXPIRATION_OBLIGATOIRE.has(nextCategorie) && !nextDateValidite) {
      throw new BadRequestException(
        `La date limite de validité est obligatoire pour la catégorie ${nextCategorie}.`,
      );
    }

    const nextDateEmission =
      dto.dateEmission !== undefined
        ? this.parseOptionalDate(dto.dateEmission, 'dateEmission')
        : existing.dateEmission;

    const updated = await this.prisma.documentEntreprise.update({
      where: { id },
      data: {
        categorie: nextCategorie,
        titre: dto.titre?.trim() || existing.titre,
        dateEmission: nextDateEmission,
        dateValidite: nextDateValidite,
      },
    });

    return this.enrichDocument(updated);
  }

  async getDocumentFile(userId: string, id: string): Promise<{
    document: DocumentEntreprise;
    buffer: Buffer;
  }> {
    const doc = await this.prisma.documentEntreprise.findFirst({
      where: { id, userId },
    });
    if (!doc) {
      throw new NotFoundException(`Document ${id} introuvable.`);
    }
    const buffer = await this.storage.readFile(doc.cheminStockage);
    return { document: doc, buffer };
  }

  async deleteDocument(userId: string, id: string): Promise<{ deleted: true; id: string }> {
    const doc = await this.prisma.documentEntreprise.findFirst({
      where: { id, userId },
    });
    if (!doc) {
      throw new NotFoundException(`Document ${id} introuvable.`);
    }

    await this.prisma.documentEntreprise.delete({ where: { id } });
    await this.storage.deleteFile(doc.cheminStockage);
    return { deleted: true, id };
  }

  async listReferences(userId: string): Promise<ReferenceChantier[]> {
    return this.prisma.referenceChantier.findMany({
      where: { userId },
      orderBy: [{ annee: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createReference(userId: string, dto: CreateReferenceChantierDto): Promise<ReferenceChantier> {
    return this.prisma.referenceChantier.create({
      data: {
        userId,
        titre: dto.titre.trim(),
        maitreOuvrage: dto.maitreOuvrage.trim(),
        montant: dto.montant ?? null,
        annee: dto.annee ?? null,
        corpsEtat: (dto.corpsEtat ?? []).map((c) => c.trim()).filter(Boolean),
        description: dto.description?.trim() || null,
      },
    });
  }

  async deleteReference(userId: string, id: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.referenceChantier.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Référence chantier ${id} introuvable.`);
    }
    await this.prisma.referenceChantier.delete({ where: { id } });
    return { deleted: true, id };
  }
}
