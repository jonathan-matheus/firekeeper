ALTER TABLE "blocos" ADD COLUMN "movido_de" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "dispensado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "mantido_com" uuid[] DEFAULT '{}' NOT NULL;