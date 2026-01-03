/*
  Warnings:

  - You are about to drop the column `neonApiKey` on the `Company` table. All the data in the column will be lost.
  - You are about to drop the column `neonDatabaseId` on the `Company` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Company" DROP COLUMN "neonApiKey",
DROP COLUMN "neonDatabaseId",
ADD COLUMN     "supabaseDbPassword" TEXT,
ADD COLUMN     "supabaseProjectUrl" TEXT;
