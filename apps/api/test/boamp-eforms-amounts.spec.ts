import { normalizeBoampRecord } from '../src/ingestion/boamp.normalizer';
import { IngestionService } from '../src/ingestion/ingestion.service';
import { BoampClient } from '../src/ingestion/boamp.client';
import { PrismaService } from '../src/prisma/prisma.service';

describe('BOAMP eForms Amount Extraction & Reparse (Ticket 12)', () => {
  it('extracts eForms NoticeResult cbc:TotalAmount', () => {
    const record = {
      idweb: '26-EFORMS-TOTAL',
      nature: 'ATTRIBUTION',
      objet: 'Construction groupe scolaire',
      nomacheteur: 'Ville de Dijon',
      dateparution: '2026-11-30',
      donnees: {
        EFORMS: {
          ContractAwardNotice: {
            'ext:UBLExtensions': {
              'ext:UBLExtension': {
                'ext:ExtensionContent': {
                  'efext:EformsExtension': {
                    'efac:NoticeResult': {
                      'cbc:TotalAmount': { '#text': '6747627.96', '@currencyID': 'EUR' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const normalized = normalizeBoampRecord(record);
    expect(normalized?.montant).toBeCloseTo(6747627.96, 2);
  });

  it('sums eForms LotTender cbc:PayableAmount when cbc:TotalAmount is 0', () => {
    const record = {
      idweb: '26-EFORMS-LOTS',
      nature: 'ATTRIBUTION',
      objet: 'Réhabilitation hôpital',
      nomacheteur: 'CHU',
      dateparution: '2026-11-30',
      donnees: {
        EFORMS: {
          ContractAwardNotice: {
            'ext:UBLExtensions': {
              'ext:UBLExtension': {
                'ext:ExtensionContent': {
                  'efext:EformsExtension': {
                    'efac:NoticeResult': {
                      'cbc:TotalAmount': { '#text': '0', '@currencyID': 'EUR' },
                      'efac:LotTender': [
                        {
                          'efac:TenderLot': { 'cbc:ID': 'LOT-0001' },
                          'cac:LegalMonetaryTotal': {
                            'cbc:PayableAmount': { '#text': '1058170', '@currencyID': 'EUR' },
                          },
                        },
                        {
                          'efac:TenderLot': { 'cbc:ID': 'LOT-0002' },
                          'cac:LegalMonetaryTotal': {
                            'cbc:PayableAmount': { '#text': '819905.5', '@currencyID': 'EUR' },
                          },
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    };

    const normalized = normalizeBoampRecord(record);
    expect(normalized?.montant).toBeCloseTo(1878075.5, 2);
  });

  it('falls back to cbc:EstimatedOverallContractAmount when PayableAmount is absent', () => {
    const record = {
      idweb: '26-EFORMS-EST',
      nature: 'ATTRIBUTION',
      objet: 'Extension lycée',
      nomacheteur: 'Région',
      dateparution: '2026-11-30',
      donnees: {
        EFORMS: {
          ContractAwardNotice: {
            'cac:ProcurementProject': {
              'cac:RequestedTenderTotal': {
                'cbc:EstimatedOverallContractAmount': { '#text': '8940536.09', '@currencyID': 'EUR' },
              },
            },
          },
        },
      },
    };

    const normalized = normalizeBoampRecord(record);
    expect(normalized?.montant).toBeCloseTo(8940536.09, 2);
  });

  it('reparses stored avis_marches donnees_raw and promotes eligible5m operations', async () => {
    const mockPrisma = {
      avisMarche: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'avis-1',
              operationId: 'op-1',
              montant: null,
              donneesRaw: {
                EFORMS: {
                  ContractAwardNotice: {
                    'ext:UBLExtensions': {
                      'ext:UBLExtension': {
                        'ext:ExtensionContent': {
                          'efext:EformsExtension': {
                            'efac:NoticeResult': {
                              'cbc:TotalAmount': { '#text': '6200000', '@currencyID': 'EUR' },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          ])
          .mockResolvedValueOnce([]),
        update: jest.fn().mockResolvedValue({}),
      },
      operationBTP: {
        findUnique: jest.fn().mockResolvedValue({ id: 'op-1', montantTotal: null }),
        update: jest.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, {} as BoampClient);
    const res = await service.reparseStoredAmounts();

    expect(res.scanned).toBe(1);
    expect(res.updatedOperations).toBe(1);
    expect(mockPrisma.operationBTP.update).toHaveBeenCalledWith({
      where: { id: 'op-1' },
      data: {
        montantTotal: 6200000,
        eligible5m: true,
      },
    });
  });
});
