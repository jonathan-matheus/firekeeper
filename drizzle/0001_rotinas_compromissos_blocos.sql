CREATE TABLE "blocos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"rotina_id" uuid,
	"compromisso_id" uuid,
	"dia" date NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"termino" timestamp with time zone NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"local" text DEFAULT '' NOT NULL,
	"pessoas" text[] DEFAULT '{}' NOT NULL,
	"unica_coisa" boolean DEFAULT false NOT NULL,
	"ajustado" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocos_rotina_dia_unico" UNIQUE("rotina_id","dia"),
	CONSTRAINT "blocos_compromisso_inicio_unico" UNIQUE("compromisso_id","inicio"),
	CONSTRAINT "blocos_termino_depois" CHECK ("blocos"."termino" > "blocos"."inicio"),
	CONSTRAINT "blocos_tipo_valido" CHECK ("blocos"."tipo" in ('rotina', 'compromisso')),
	CONSTRAINT "blocos_origem_do_tipo" CHECK (case "blocos"."tipo" when 'rotina' then "blocos"."compromisso_id" is null else "blocos"."rotina_id" is null end)
);
--> statement-breakpoint
CREATE TABLE "compromissos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"termino" timestamp with time zone NOT NULL,
	"local" text DEFAULT '' NOT NULL,
	"pessoas" text[] DEFAULT '{}' NOT NULL,
	"lembrete" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "compromissos_termino_depois" CHECK ("compromissos"."termino" > "compromissos"."inicio")
);
--> statement-breakpoint
CREATE TABLE "rotinas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"dias_semana" smallint[] NOT NULL,
	"dias_unica_coisa" smallint[] DEFAULT '{}' NOT NULL,
	"inicio" time(0) NOT NULL,
	"termino" time(0) NOT NULL,
	"lembrete" boolean DEFAULT true NOT NULL,
	"vale_desde" timestamp with time zone DEFAULT now() NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rotinas_dias_validos" CHECK (cardinality("rotinas"."dias_semana") > 0 and "rotinas"."dias_semana" <@ '{0,1,2,3,4,5,6}'::smallint[]),
	CONSTRAINT "rotinas_unica_nos_dias" CHECK ("rotinas"."dias_unica_coisa" <@ "rotinas"."dias_semana"),
	CONSTRAINT "rotinas_com_duracao" CHECK ("rotinas"."inicio" <> "rotinas"."termino")
);
--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_rotina_id_rotinas_id_fk" FOREIGN KEY ("rotina_id") REFERENCES "public"."rotinas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocos" ADD CONSTRAINT "blocos_compromisso_id_compromissos_id_fk" FOREIGN KEY ("compromisso_id") REFERENCES "public"."compromissos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compromissos" ADD CONSTRAINT "compromissos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rotinas" ADD CONSTRAINT "rotinas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "blocos_usuario_dia_idx" ON "blocos" USING btree ("usuario_id","dia");--> statement-breakpoint
CREATE INDEX "compromissos_usuario_inicio_idx" ON "compromissos" USING btree ("usuario_id","inicio");--> statement-breakpoint
CREATE INDEX "rotinas_usuario_idx" ON "rotinas" USING btree ("usuario_id");