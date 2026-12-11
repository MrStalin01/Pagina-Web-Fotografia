-- AlterTable
ALTER TABLE "image" ADD COLUMN     "pendingAt" TIMESTAMP(3),
ADD COLUMN     "pendingFilename" TEXT,
ADD COLUMN     "pendingKey" TEXT,
ADD COLUMN     "pendingMimeType" TEXT,
ADD COLUMN     "pendingSizeBytes" INTEGER;
