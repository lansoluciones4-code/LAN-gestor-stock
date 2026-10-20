ALTER TABLE "expenses" ALTER COLUMN "receipt_number" SET DATA TYPE varchar(50);--> statement-breakpoint
-- Agregado a mano: une las boletas existentes en un único texto "pv-num" antes de borrar la columna.
UPDATE "expenses" SET "receipt_number" = "point_of_sale" || '-' || "receipt_number";--> statement-breakpoint
ALTER TABLE "expenses" DROP CONSTRAINT "expenses_provider_receipt_unique";--> statement-breakpoint
ALTER TABLE "expenses" DROP COLUMN "point_of_sale";--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_provider_receipt_unique" UNIQUE("provider_id","receipt_number");
