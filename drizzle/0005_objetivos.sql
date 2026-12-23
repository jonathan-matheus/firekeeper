CREATE TABLE "objetivos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"prazo" date NOT NULL,
	"encerrado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "objetivos_prazo_mes" CHECK (extract(day from "objetivos"."prazo") = 1)
);
--> statement-breakpoint
CREATE TABLE "passos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"objetivo_id" uuid NOT NULL,
	"ordem" smallint NOT NULL,
	"titulo" text NOT NULL,
	"quantidade" smallint DEFAULT 1 NOT NULL,
	"feitos" smallint DEFAULT 0 NOT NULL,
	"concluido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "passos_feitos_validos" CHECK ("passos"."feitos" between 0 and "passos"."quantidade"),
	CONSTRAINT "passos_quantidade_valida" CHECK ("passos"."quantidade" > 0),
	CONSTRAINT "passos_concluido_completo" CHECK (("passos"."concluido_em" is not null) = ("passos"."feitos" = "passos"."quantidade"))
);
--> statement-breakpoint
ALTER TABLE "objetivos" ADD CONSTRAINT "objetivos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passos" ADD CONSTRAINT "passos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passos" ADD CONSTRAINT "passos_objetivo_id_objetivos_id_fk" FOREIGN KEY ("objetivo_id") REFERENCES "public"."objetivos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "objetivos_usuario_idx" ON "objetivos" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "objetivos_um_ativo" ON "objetivos" USING btree ("usuario_id") WHERE "objetivos"."encerrado_em" is null;--> statement-breakpoint
CREATE INDEX "passos_objetivo_idx" ON "passos" USING btree ("objetivo_id","ordem");--> statement-breakpoint
CREATE INDEX "passos_usuario_idx" ON "passos" USING btree ("usuario_id");