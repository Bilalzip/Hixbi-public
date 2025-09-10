-- AlterEnum
ALTER TYPE "SubscriptionStatus" ADD VALUE 'UNKNOWN';

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "currentPeriodEnd" SET DEFAULT now() + interval '1 month';

-- AlterTable
ALTER TABLE "Usage" ALTER COLUMN "periodEnd" SET DEFAULT now() + interval '1 month';

-- CreateTable
CREATE TABLE "PaypalEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "raw" JSONB NOT NULL,
    "note" TEXT,

    CONSTRAINT "PaypalEvent_pkey" PRIMARY KEY ("id")
);
