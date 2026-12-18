import { OperationsService } from '../src/operations/operations.service';

describe('OperationsService date filter (year / month)', () => {
  const buildPrismaMock = () => ({
    operationBTP: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
  });

  it('filters dateNotification over full UTC year when only year is provided', async () => {
    const prisma = buildPrismaMock();
    const service = new OperationsService(prisma as never);

    await service.list({ year: 2026 });

    expect(prisma.operationBTP.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          dateNotification: {
            gte: new Date(Date.UTC(2026, 0, 1)),
            lt: new Date(Date.UTC(2027, 0, 1)),
          },
        }),
      }),
    );
  });

  it('filters dateNotification over exact UTC month when year and month are provided', async () => {
    const prisma = buildPrismaMock();
    const service = new OperationsService(prisma as never);

    await service.list({ year: 2026, month: 11 });

    expect(prisma.operationBTP.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          dateNotification: {
            gte: new Date(Date.UTC(2026, 10, 1)),
            lt: new Date(Date.UTC(2026, 11, 1)),
          },
        }),
      }),
    );
  });
});
