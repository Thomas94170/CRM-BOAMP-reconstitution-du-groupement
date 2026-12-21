-- AlterEnum
ALTER TYPE "StadeOperation" ADD VALUE 'CONSULTATION_OUVERTE';

-- AlterTable
ALTER TABLE "operations_btp" ADD COLUMN     "justifications" TEXT[] DEFAULT ARRAY[]::TEXT[];
