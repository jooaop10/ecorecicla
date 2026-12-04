CREATE TABLE "equipamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"protocolo" varchar(32) NOT NULL,
	"origem" varchar(20) NOT NULL,
	"status" varchar(40) NOT NULL,
	"doador_nome" varchar(120),
	"doador_telefone" varchar(30),
	"doador_email" varchar(160),
	"doador_bairro" varchar(120),
	"categoria" varchar(40) NOT NULL,
	"marca" varchar(80),
	"modelo" varchar(80),
	"condicao_funcionamento" varchar(40) NOT NULL,
	"estado_conservacao" varchar(30) NOT NULL,
	"descricao" text NOT NULL,
	"consentimento_privacidade" boolean DEFAULT false NOT NULL,
	"assinatura_dedup" varchar(64),
	"recebido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipamentos_origem_chk" CHECK (origem IN ('COMUNIDADE', 'PRESENCIAL')),
	CONSTRAINT "equipamentos_status_chk" CHECK (status IN ('AGUARDANDO_AVALIACAO', 'EM_ANALISE', 'RECEBIDO', 'APROVADO_REAPROVEITAMENTO', 'ENCAMINHADO_DOACAO', 'ENCAMINHADO_RECICLAGEM', 'CANCELADO')),
	CONSTRAINT "equipamentos_categoria_chk" CHECK (categoria IN ('COMPUTADOR_NOTEBOOK', 'CELULAR_TABLET', 'MONITOR_TV', 'IMPRESSORA_PERIFERICO', 'CABOS_CARREGADORES', 'COMPONENTES_PECAS', 'OUTRO')),
	CONSTRAINT "equipamentos_condicao_chk" CHECK (condicao_funcionamento IN ('FUNCIONA', 'FUNCIONA_PARCIALMENTE', 'NAO_LIGA_DEFEITO', 'NAO_SEI_INFORMAR')),
	CONSTRAINT "equipamentos_conservacao_chk" CHECK (estado_conservacao IN ('BOM', 'REGULAR', 'RUIM_AVARIADO')),
	CONSTRAINT "equipamentos_comunidade_rn02_chk" CHECK (("equipamentos"."origem" <> 'COMUNIDADE') OR ("equipamentos"."doador_nome" IS NOT NULL AND "equipamentos"."doador_bairro" IS NOT NULL AND "equipamentos"."consentimento_privacidade" = true AND ("equipamentos"."doador_telefone" IS NOT NULL OR "equipamentos"."doador_email" IS NOT NULL)))
);
--> statement-breakpoint
CREATE TABLE "historico_movimentacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"equipamento_id" uuid NOT NULL,
	"status_anterior" varchar(40),
	"status_novo" varchar(40) NOT NULL,
	"operador_id" uuid,
	"autor_rotulo" varchar(120) NOT NULL,
	"observacao_publica" text,
	"observacao_interna" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "historico_status_anterior_chk" CHECK (status_anterior IS NULL OR status_anterior IN ('AGUARDANDO_AVALIACAO', 'EM_ANALISE', 'RECEBIDO', 'APROVADO_REAPROVEITAMENTO', 'ENCAMINHADO_DOACAO', 'ENCAMINHADO_RECICLAGEM', 'CANCELADO')),
	CONSTRAINT "historico_status_novo_chk" CHECK (status_novo IN ('AGUARDANDO_AVALIACAO', 'EM_ANALISE', 'RECEBIDO', 'APROVADO_REAPROVEITAMENTO', 'ENCAMINHADO_DOACAO', 'ENCAMINHADO_RECICLAGEM', 'CANCELADO'))
);
--> statement-breakpoint
CREATE TABLE "operadores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" varchar(120) NOT NULL,
	"email" varchar(160) NOT NULL,
	"senha_hash" varchar(255) NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"tentativas_falhas" integer DEFAULT 0 NOT NULL,
	"bloqueado_ate" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "operadores_tentativas_falhas_chk" CHECK ("operadores"."tentativas_falhas" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"operador_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "historico_movimentacoes" ADD CONSTRAINT "historico_movimentacoes_equipamento_id_equipamentos_id_fk" FOREIGN KEY ("equipamento_id") REFERENCES "public"."equipamentos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historico_movimentacoes" ADD CONSTRAINT "historico_movimentacoes_operador_id_operadores_id_fk" FOREIGN KEY ("operador_id") REFERENCES "public"."operadores"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_operador_id_operadores_id_fk" FOREIGN KEY ("operador_id") REFERENCES "public"."operadores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "equipamentos_protocolo_uidx" ON "equipamentos" USING btree ("protocolo");--> statement-breakpoint
CREATE INDEX "equipamentos_status_criado_em_idx" ON "equipamentos" USING btree ("status","criado_em" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "equipamentos_dedup_criado_em_idx" ON "equipamentos" USING btree ("assinatura_dedup","criado_em" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "historico_equipamento_criado_em_idx" ON "historico_movimentacoes" USING btree ("equipamento_id","criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "operadores_email_uidx" ON "operadores" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "sessoes_token_hash_uidx" ON "sessoes" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessoes_operador_id_idx" ON "sessoes" USING btree ("operador_id");--> statement-breakpoint
CREATE INDEX "sessoes_expira_em_idx" ON "sessoes" USING btree ("expira_em");