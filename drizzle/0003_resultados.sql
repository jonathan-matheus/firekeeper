ALTER TABLE "blocos" ADD COLUMN "resultado" text;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "resultado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "motivo" text;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "motivo_texto" text;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "acao" text;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "perguntar_em" date;--> statement-breakpoint
ALTER TABLE "blocos" ADD COLUMN "avaliacao" text;--> statement-breakpoint
CREATE INDEX "blocos_acoes_abertas_idx" ON "blocos" USING btree ("usuario_id","perguntar_em") WHERE "blocos"."acao" is not null and "blocos"."avaliacao" is null;--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_resultado_do_tipo" CHECK ("blocos"."resultado" is null or case "blocos"."tipo"
        when 'rotina' then "blocos"."resultado" in ('feito', 'parcial', 'nao_feito')
        else "blocos"."resultado" in ('realizado', 'remarcado', 'cancelado', 'faltei') end);--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_resultado_com_momento" CHECK (num_nonnulls("blocos"."resultado", "blocos"."resultado_em") <> 1);--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_motivo_valido" CHECK ("blocos"."motivo" in ('estourou_o_tempo', 'interrupcao', 'cansaco', 'imprevisto', 'esqueci', 'planejei_mal'));--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_motivo_quando_pede" CHECK (num_nonnulls("blocos"."motivo", "blocos"."motivo_texto", "blocos"."acao", "blocos"."perguntar_em")
        = case when "blocos"."resultado" in ('parcial', 'nao_feito', 'faltei') then 4 else 0 end);--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_avaliacao_valida" CHECK ("blocos"."avaliacao" is null or ("blocos"."avaliacao" in ('manter', 'rever') and "blocos"."acao" is not null));