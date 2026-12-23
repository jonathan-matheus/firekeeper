ALTER TABLE "blocos" DROP CONSTRAINT "blocos_motivo_valido";--> statement-breakpoint
ALTER TABLE "blocos" DROP CONSTRAINT "blocos_motivo_quando_pede";--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_motivo_texto_valido" CHECK (case when "blocos"."motivo" is null then "blocos"."motivo_texto" is null
        else "blocos"."motivo" <> 'outro' or "blocos"."motivo_texto" is not null end);--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_motivo_valido" CHECK ("blocos"."motivo" in ('estourou_o_tempo', 'interrupcao', 'cansaco', 'imprevisto', 'esqueci', 'planejei_mal', 'outro'));--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_motivo_quando_pede" CHECK (num_nonnulls("blocos"."motivo", "blocos"."acao", "blocos"."perguntar_em")
        = case when "blocos"."resultado" in ('parcial', 'nao_feito', 'faltei') then 3 else 0 end);