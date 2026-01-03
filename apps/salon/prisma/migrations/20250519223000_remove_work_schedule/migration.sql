-- This is an empty migration.

-- Only drop the table if it exists
DO $$ 
BEGIN
    -- Drop foreign key constraint if exists
    IF EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'WorkSchedule_employeeId_fkey'
    ) THEN
        ALTER TABLE "WorkSchedule" DROP CONSTRAINT "WorkSchedule_employeeId_fkey";
    END IF;

    -- Drop the table if it exists
    DROP TABLE IF EXISTS "WorkSchedule";
END $$;