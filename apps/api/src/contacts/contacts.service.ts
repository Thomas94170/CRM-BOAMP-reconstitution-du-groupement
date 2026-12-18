import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ContactDetail } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[;"\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

@Injectable()
export class ContactsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listByOperation(operationId: string): Promise<ContactDetail[]> {
    return this.prisma.contact.findMany({
      where: { operationId },
      orderBy: { createdAt: 'desc' },
      include: {
        agenceLocale: {
          select: {
            id: true,
            siret: true,
            nomCommercial: true,
            adresse: true,
            codePostal: true,
            commune: true,
            codeDepartement: true,
            estSiege: true,
          },
        },
      },
    });
  }

  async upsertContact(dto: CreateContactDto): Promise<ContactDetail> {
    const linkedinUrl = dto.linkedinUrl?.trim() || null;
    const email = dto.email?.trim().toLowerCase() || null;

    const dedupeConditions: Array<Record<string, unknown>> = [];
    if (linkedinUrl) {
      dedupeConditions.push({ linkedinUrl });
    }
    if (email) {
      dedupeConditions.push({ email });
    }

    const existing =
      dedupeConditions.length > 0
        ? await this.prisma.contact.findFirst({
            where: {
              ...(dto.agenceLocaleId ? { agenceLocaleId: dto.agenceLocaleId } : { operationId: dto.operationId }),
              OR: dedupeConditions,
            },
          })
        : null;

    if (existing) {
      return this.prisma.contact.update({
        where: { id: existing.id },
        data: {
          nomComplet: dto.nomComplet.trim(),
          poste: dto.poste?.trim() ?? existing.poste,
          email: email ?? existing.email,
          telephone: dto.telephone?.trim() ?? existing.telephone,
          linkedinUrl: linkedinUrl ?? existing.linkedinUrl,
          notes: dto.notes?.trim() ?? existing.notes,
        },
        include: {
          agenceLocale: {
            select: {
              id: true,
              siret: true,
              nomCommercial: true,
              adresse: true,
              codePostal: true,
              commune: true,
              codeDepartement: true,
              estSiege: true,
            },
          },
        },
      });
    }

    return this.prisma.contact.create({
      data: {
        operationId: dto.operationId,
        agenceLocaleId: dto.agenceLocaleId ?? null,
        nomComplet: dto.nomComplet.trim(),
        poste: dto.poste?.trim() || null,
        email,
        telephone: dto.telephone?.trim() || null,
        linkedinUrl,
        notes: dto.notes?.trim() || null,
      },
      include: {
        agenceLocale: {
          select: {
            id: true,
            siret: true,
            nomCommercial: true,
            adresse: true,
            codePostal: true,
            commune: true,
            codeDepartement: true,
            estSiege: true,
          },
        },
      },
    });
  }

  async deleteContact(id: string): Promise<{ deleted: true; id: string }> {
    const existing = await this.prisma.contact.findFirst({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Contact ${id} introuvable`);
    }
    await this.prisma.contact.delete({ where: { id } });
    return { deleted: true, id };
  }

  async exportOperationCsv(operationId: string): Promise<string> {
    const operation = await this.prisma.operationBTP.findUnique({
      where: { id: operationId },
      include: {
        contacts: {
          orderBy: { createdAt: 'desc' },
          include: {
            agenceLocale: {
              select: {
                siret: true,
                nomCommercial: true,
                commune: true,
              },
            },
          },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`OperationBTP ${operationId} introuvable`);
    }

    const header =
      'operationObjet;montantTotal;stade;nomComplet;poste;email;telephone;linkedinUrl;entreprise;siretAgence;communeAgence';

    const rows = operation.contacts.map((c) =>
      [
        operation.objet,
        operation.montantTotal,
        operation.stade,
        c.nomComplet,
        c.poste,
        c.email,
        c.telephone,
        c.linkedinUrl,
        c.agenceLocale?.nomCommercial ?? '',
        c.agenceLocale?.siret ?? '',
        c.agenceLocale?.commune ?? '',
      ]
        .map(escapeCsvCell)
        .join(';'),
    );

    return `\uFEFF${[header, ...rows].join('\n')}`;
  }
}
