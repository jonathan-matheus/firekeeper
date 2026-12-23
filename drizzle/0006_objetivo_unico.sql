-- O histórico deixou de existir: sem isto, quem tivesse um objetivo encerrado
-- impediria a regra de um só por pessoa.
DELETE FROM "objetivos" WHERE "encerrado_em" IS NOT NULL;--> statement-breakpoint
DROP INDEX "objetivos_usuario_idx";--> statement-breakpoint
DROP INDEX "objetivos_um_ativo";--> statement-breakpoint
ALTER TABLE "objetivos" DROP COLUMN "encerrado_em";--> statement-breakpoint
ALTER TABLE "objetivos" ADD CONSTRAINT "objetivos_usuario_id_unique" UNIQUE("usuario_id");