import { CategorieDocument } from '@crm/db';
import { BadRequestException } from '@nestjs/common';
import { CoffreFortService } from './coffre-fort.service';
import { computeDocumentValidity, isDocumentValidAtDate } from './document-validity';

describe('CoffreFortService & document validity', () => {
  it('computes document validity statuses accurately', () => {
    const now = new Date('2026-06-01T12:00:00Z');

    expect(computeDocumentValidity(null, now)).toEqual({
      statutValidite: 'SANS_EXPIRATION',
      joursRestants: null,
    });

    const expired = computeDocumentValidity(new Date('2026-05-20'), now);
    expect(expired.statutValidite).toBe('EXPIRE');
    expect(expired.joursRestants).toBeLessThan(0);

    const soon = computeDocumentValidity(new Date('2026-06-15'), now);
    expect(soon.statutValidite).toBe('EXPIRE_BIENTOT');

    const valid = computeDocumentValidity(new Date('2026-09-01'), now);
    expect(valid.statutValidite).toBe('VALIDE');

    expect(
      isDocumentValidAtDate(new Date('2026-06-15'), new Date('2026-06-20T12:00:00Z')),
    ).toBe(false);
    expect(
      isDocumentValidAtDate(new Date('2026-06-25'), new Date('2026-06-20T12:00:00Z')),
    ).toBe(true);
  });

  it('requires dateValidite for perishable categories like URSSAF', async () => {
    const service = new CoffreFortService({} as never, {} as never);
    await expect(
      service.createDocument(
        'user-1',
        {
          originalname: 'urssaf.pdf',
          mimetype: 'application/pdf',
          size: 120,
          buffer: Buffer.from('pdf'),
        },
        {
          categorie: CategorieDocument.URSSAF,
          titre: 'Attestation URSSAF T2',
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('runs full document lifecycle: create -> list -> update dateValidite -> delete', async () => {
    const docsStore = new Map<string, Record<string, unknown>>();
    const prismaMock = {
      documentEntreprise: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const doc = { id: 'doc-1', createdAt: new Date(), updatedAt: new Date(), ...data };
          docsStore.set('doc-1', doc);
          return doc;
        }),
        findMany: jest.fn(async () => Array.from(docsStore.values())),
        findFirst: jest.fn(async ({ where }: { where: { id: string; userId: string } }) => {
          const doc = docsStore.get(where.id);
          return doc && doc.userId === where.userId ? doc : null;
        }),
        update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          const prev = docsStore.get(where.id)!;
          const next = { ...prev, ...data, updatedAt: new Date() };
          docsStore.set(where.id, next);
          return next;
        }),
        delete: jest.fn(async ({ where }: { where: { id: string } }) => {
          const prev = docsStore.get(where.id);
          docsStore.delete(where.id);
          return prev;
        }),
      },
    };

    const storageMock = {
      saveFile: jest.fn(async () => ({ storageKey: 'user-1/doc.pdf', size: 10 })),
      deleteFile: jest.fn(async () => undefined),
    };

    const service = new CoffreFortService(prismaMock as never, storageMock as never);
    const created = await service.createDocument(
      'user-1',
      {
        originalname: 'urssaf.pdf',
        mimetype: 'application/pdf',
        size: 10,
        buffer: Buffer.from('0123456789'),
      },
      {
        categorie: CategorieDocument.URSSAF,
        titre: 'Attestation URSSAF',
        dateValidite: '2020-01-01',
      },
    );
    expect(created.statutValidite).toBe('EXPIRE');

    const listed = await service.listDocuments('user-1');
    expect(listed.summary.expire).toBe(1);

    const renewed = await service.updateDocument('user-1', 'doc-1', {
      dateValidite: '2099-12-31',
    });
    expect(renewed.statutValidite).toBe('VALIDE');

    await service.deleteDocument('user-1', 'doc-1');
    expect(storageMock.deleteFile).toHaveBeenCalledWith('user-1/doc.pdf');
  });
});
