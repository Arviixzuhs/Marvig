-- Rename the misspelled enum value. PostgreSQL preserves existing rows.
ALTER TYPE "PaymentMethod" RENAME VALUE 'CREDID_CARD' TO 'CREDIT_CARD';
