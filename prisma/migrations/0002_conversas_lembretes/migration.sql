-- AlterTable
ALTER TABLE "agendamentos" ADD COLUMN IF NOT EXISTS "criadoEm" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN IF NOT EXISTS "lembretePara" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "pedidoAvaliacaoEm" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "avaliacoes" ADD COLUMN IF NOT EXISTS "agendamentoId" TEXT;

-- AlterTable
ALTER TABLE "chamados" ADD COLUMN IF NOT EXISTS "clienteLeuEm" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "equipeLeuEm" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "platform_config" ADD COLUMN IF NOT EXISTS "ia_conversas_chave_cifrada" TEXT,
ADD COLUMN IF NOT EXISTS "ia_conversas_modelo" TEXT,
ADD COLUMN IF NOT EXISTS "ia_conversas_modo" TEXT NOT NULL DEFAULT 'CLIENTE',
ADD COLUMN IF NOT EXISTS "ia_conversas_provedor" "ProvedorIA",
ADD COLUMN IF NOT EXISTS "ia_conversas_ultimos4" TEXT;

-- AlterTable
ALTER TABLE "tenant_site_config" ADD COLUMN IF NOT EXISTS "avaliacaoLigada" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "avaliacaoTexto" TEXT,
ADD COLUMN IF NOT EXISTS "lembreteLigado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "lembreteTexto" TEXT,
ADD COLUMN IF NOT EXISTS "pixChave" TEXT,
ADD COLUMN IF NOT EXISTS "pixNome" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "conversas_wa" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "unidade_id" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "jid" TEXT,
    "nome" TEXT,
    "cliente_id" TEXT,
    "etapa" TEXT NOT NULL DEFAULT 'NOVO',
    "ia_ligada" BOOLEAN NOT NULL DEFAULT true,
    "ia_pausada_ate" TIMESTAMP(3),
    "nao_lidas" INTEGER NOT NULL DEFAULT 0,
    "ultima_mensagem_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_previa" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversas_wa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "mensagens_wa" (
    "id" TEXT NOT NULL,
    "conversa_id" TEXT NOT NULL,
    "direcao" TEXT NOT NULL,
    "autor" TEXT NOT NULL,
    "autor_nome" TEXT,
    "texto" TEXT NOT NULL,
    "wa_id" TEXT,
    "enviada" BOOLEAN NOT NULL DEFAULT true,
    "midia_tipo" TEXT,
    "midia_arquivo" TEXT,
    "midia_mime" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagens_wa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "conversas_ia_unidade" (
    "unidade_id" TEXT NOT NULL,
    "ligada" BOOLEAN NOT NULL DEFAULT false,
    "instrucoes" TEXT NOT NULL DEFAULT '',
    "acoes_desligadas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversas_ia_unidade_pkey" PRIMARY KEY ("unidade_id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "whatsapp_oficial" (
    "unidadeId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "phoneNumberId" TEXT NOT NULL,
    "numero" TEXT,
    "nomeVerificado" TEXT,
    "tokenCifrado" TEXT NOT NULL,
    "tokenUltimos4" TEXT NOT NULL,
    "appSecretCifrado" TEXT NOT NULL,
    "verifyToken" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "webhookOkEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "whatsapp_oficial_pkey" PRIMARY KEY ("unidadeId")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "setores_atendimento" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cor" TEXT NOT NULL DEFAULT '#2f6af7',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "setores_atendimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "setor_membros" (
    "setor_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "setor_membros_pkey" PRIMARY KEY ("setor_id","user_id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "conversas_plataforma" (
    "id" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "jid" TEXT,
    "nome" TEXT,
    "setor_id" TEXT,
    "responsavel_id" TEXT,
    "responsavel_nome" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ABERTA',
    "nao_lidas" INTEGER NOT NULL DEFAULT 0,
    "ultima_mensagem_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_previa" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversas_plataforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "mensagens_plataforma" (
    "id" TEXT NOT NULL,
    "conversa_id" TEXT NOT NULL,
    "direcao" TEXT NOT NULL,
    "autor_nome" TEXT,
    "texto" TEXT NOT NULL,
    "wa_id" TEXT,
    "enviada" BOOLEAN NOT NULL DEFAULT true,
    "midia_tipo" TEXT,
    "midia_arquivo" TEXT,
    "midia_mime" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagens_plataforma_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "conversas_wa_unidade_id_ultima_mensagem_em_idx" ON "conversas_wa"("unidade_id", "ultima_mensagem_em");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "conversas_wa_unidade_id_telefone_key" ON "conversas_wa"("unidade_id", "telefone");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "mensagens_wa_wa_id_key" ON "mensagens_wa"("wa_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "mensagens_wa_conversa_id_criado_em_idx" ON "mensagens_wa"("conversa_id", "criado_em");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "whatsapp_oficial_accountId_idx" ON "whatsapp_oficial"("accountId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "setor_membros_user_id_idx" ON "setor_membros"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "conversas_plataforma_telefone_key" ON "conversas_plataforma"("telefone");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "conversas_plataforma_setor_id_ultima_mensagem_em_idx" ON "conversas_plataforma"("setor_id", "ultima_mensagem_em");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "conversas_plataforma_ultima_mensagem_em_idx" ON "conversas_plataforma"("ultima_mensagem_em");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "mensagens_plataforma_wa_id_key" ON "mensagens_plataforma"("wa_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "mensagens_plataforma_conversa_id_criado_em_idx" ON "mensagens_plataforma"("conversa_id", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "avaliacoes_agendamentoId_key" ON "avaliacoes"("agendamentoId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "conversas_wa" ADD CONSTRAINT "conversas_wa_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "mensagens_wa" ADD CONSTRAINT "mensagens_wa_conversa_id_fkey" FOREIGN KEY ("conversa_id") REFERENCES "conversas_wa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "conversas_ia_unidade" ADD CONSTRAINT "conversas_ia_unidade_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "setor_membros" ADD CONSTRAINT "setor_membros_setor_id_fkey" FOREIGN KEY ("setor_id") REFERENCES "setores_atendimento"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "conversas_plataforma" ADD CONSTRAINT "conversas_plataforma_setor_id_fkey" FOREIGN KEY ("setor_id") REFERENCES "setores_atendimento"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "mensagens_plataforma" ADD CONSTRAINT "mensagens_plataforma_conversa_id_fkey" FOREIGN KEY ("conversa_id") REFERENCES "conversas_plataforma"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Setores do Atendimento (WhatsApp da empresa) que já vêm prontos.
INSERT INTO "setores_atendimento" ("id", "nome", "cor", "ordem")
SELECT * FROM (VALUES
  ('setor_suporte', 'Suporte', '#2f6af7', 1),
  ('setor_financeiro', 'Financeiro', '#059669', 2),
  ('setor_comercial', 'Comercial', '#d97706', 3)) AS s("id", "nome", "cor", "ordem")
WHERE NOT EXISTS (SELECT 1 FROM "setores_atendimento");
