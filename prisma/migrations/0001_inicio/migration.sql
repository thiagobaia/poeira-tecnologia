-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "TipoCortesia" AS ENUM ('PLANO', 'PACOTE', 'FERRAMENTA', 'SERVICO');

-- CreateEnum
CREATE TYPE "ModoOperacao" AS ENUM ('WALKIN', 'AGENDAMENTO');

-- CreateEnum
CREATE TYPE "CampanhaStatus" AS ENUM ('RASCUNHO', 'EM_REVISAO', 'APROVADA', 'REVISAO_SOLICITADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoDesconto" AS ENUM ('PRECO_FIXO', 'PERCENTUAL');

-- CreateEnum
CREATE TYPE "TipoAlvo" AS ENUM ('PLANO', 'PACOTE');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('TRIAL', 'ATIVO', 'VENCIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('SUPER_ADMIN', 'CLIENT_ADMIN', 'AFILIADO', 'ATENDENTE');

-- CreateEnum
CREATE TYPE "ChamadoStatus" AS ENUM ('ABERTO', 'EM_ATENDIMENTO', 'AGUARDANDO_CLIENTE', 'AGUARDANDO_INTERNO', 'RESOLVIDO', 'FECHADO');

-- CreateEnum
CREATE TYPE "ChamadoPrioridade" AS ENUM ('BAIXA', 'NORMAL', 'ALTA', 'URGENTE');

-- CreateEnum
CREATE TYPE "ChamadoMensagemAutor" AS ENUM ('CLIENTE', 'ATENDENTE', 'SISTEMA');

-- CreateEnum
CREATE TYPE "ChamadoAreaDestino" AS ENUM ('SUPORTE', 'COMERCIAL', 'FINANCEIRO', 'MARKETING', 'TECNICO', 'ADMIN');

-- CreateEnum
CREATE TYPE "CargoPlataforma" AS ENUM ('SUPORTE', 'FINANCEIRO', 'MARKETING', 'COMERCIAL', 'TECNICO', 'ADMIN');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ATIVA', 'CANCELADA', 'VENCIDA', 'PENDENTE');

-- CreateEnum
CREATE TYPE "FinancialProcessTipo" AS ENUM ('PREFERENCE', 'PAYMENT', 'PREAPPROVAL');

-- CreateEnum
CREATE TYPE "FinancialProcessStatus" AS ENUM ('ABERTO', 'CONCLUIDO', 'FALHOU', 'CANCELADO');

-- CreateEnum
CREATE TYPE "PaymentAttemptStatus" AS ENUM ('PENDENTE', 'ACREDITADO', 'EXPIRADO', 'RECUSADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "PaymentAttemptMotivo" AS ENUM ('ASSINATURA', 'UPGRADE', 'RENOVACAO', 'PACOTE');

-- CreateEnum
CREATE TYPE "AssinaturaEventoTipo" AS ENUM ('DOWNGRADE_AGENDADO', 'DOWNGRADE_CANCELADO', 'CORTESIA_APLICADA');

-- CreateEnum
CREATE TYPE "WebhookEventoStatus" AS ENUM ('RECEBIDO', 'PROCESSANDO', 'PROCESSADO', 'FALHOU');

-- CreateEnum
CREATE TYPE "Nicho" AS ENUM ('BARBEARIA', 'ACADEMIA', 'PETSHOP', 'ESTETICA');

-- CreateEnum
CREATE TYPE "TipoServico" AS ENUM ('PADRAO', 'HOSPEDAGEM', 'CRECHE');

-- CreateEnum
CREATE TYPE "SubSegmentoPetshop" AS ENUM ('BANHO_TOSA', 'DOG_WALKER', 'HOTEL_CRECHE', 'TOSADOR_AUTONOMO');

-- CreateEnum
CREATE TYPE "SubSegmentoEstetica" AS ENUM ('SALAO_BELEZA', 'ESTETICA_CORPORAL_FACIAL', 'NAIL_DESIGNER', 'MAQUIADORA', 'SOBRANCELHA_CILIOS');

-- CreateEnum
CREATE TYPE "LearningPainel" AS ENUM ('TENANT', 'DASHBOARD', 'FERRAMENTAS', 'SERVICOS', 'AFILIADOS');

-- CreateEnum
CREATE TYPE "DiaSemana" AS ENUM ('SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB', 'DOM');

-- CreateEnum
CREATE TYPE "MotivoBloqueio" AS ENUM ('FERIAS', 'FOLGA', 'IMPREVISTO', 'FERIADO');

-- CreateEnum
CREATE TYPE "OrigemCadastro" AS ENUM ('APP', 'RECEPCAO');

-- CreateEnum
CREATE TYPE "StatusAgendamento" AS ENUM ('CONFIRMADO', 'AGUARDANDO', 'COMPARECEU', 'FALTOU', 'CANCELADO');

-- CreateEnum
CREATE TYPE "AssinaturaStatus" AS ENUM ('PENDENTE', 'ATIVA', 'VENCIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "AssinaturaOrigem" AS ENUM ('BARBEIRO', 'APP');

-- CreateEnum
CREATE TYPE "TipoMovimentoFinanceiro" AS ENUM ('RECEITA', 'DESPESA');

-- CreateEnum
CREATE TYPE "OrigemMovimentoFinanceiro" AS ENUM ('AGENDAMENTO', 'MANUAL', 'PRODUTO', 'PLANO');

-- CreateEnum
CREATE TYPE "OrigemAvaliacao" AS ENUM ('APP', 'MANUAL');

-- CreateEnum
CREATE TYPE "AfiliadoStatus" AS ENUM ('PENDENTE', 'ATIVO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "ComissaoStatus" AS ENUM ('PENDENTE', 'DISPONIVEL', 'PAGA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "SaqueStatus" AS ENUM ('SOLICITADO', 'EM_ANALISE', 'PAGO', 'REJEITADO');

-- CreateEnum
CREATE TYPE "MissaoSlug" AS ENUM ('PRIMEIRA_VENDA', 'CINCO_CLIENTES', 'DEZ_CLIENTES', 'VINTE_CLIENTES', 'CINQUENTA_CLIENTES', 'CEM_CLIENTES', 'PRIMEIRO_ELITE');

-- CreateEnum
CREATE TYPE "ReservaStatus" AS ENUM ('PENDENTE', 'CONFIRMADA', 'RETIRADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "MovimentacaoTipo" AS ENUM ('ENTRADA', 'SAIDA', 'AJUSTE');

-- CreateEnum
CREATE TYPE "MetodoPagamento" AS ENUM ('CARTAO', 'PIX', 'BOLETO');

-- CreateEnum
CREATE TYPE "EtapaProspeccao" AS ENUM ('ENCONTRADO', 'PREVIA_PRONTA', 'CONTATADO', 'RESPONDEU', 'FECHADO', 'DESCARTADO');

-- CreateEnum
CREATE TYPE "AgenteProspeccao" AS ENUM ('RASTRO', 'PREVIAS', 'CONTATO_FRIO', 'CONVERSA', 'EXTERNO');

-- CreateEnum
CREATE TYPE "TipoEventoProspeccao" AS ENUM ('BUSCA', 'PREVIA_GERADA', 'CONTATO_FRIO_GERADO', 'MENSAGEM_ENVIADA', 'RESPOSTA_RECEBIDA', 'ETAPA_MUDOU', 'LEAD_CRIADO', 'LEAD_ATUALIZADO', 'NOTA');

-- CreateEnum
CREATE TYPE "CategoriaGasto" AS ENUM ('IA', 'ASSINATURA', 'FERRAMENTA', 'OUTRO');

-- CreateEnum
CREATE TYPE "PerfilAgente" AS ENUM ('VENDAS', 'CONTEUDO', 'BUFFER_WORKER', 'GERAL');

-- CreateEnum
CREATE TYPE "EscopoSkill" AS ENUM ('VENDAS', 'CONTEUDO', 'AMBOS');

-- CreateEnum
CREATE TYPE "TipoListaNegra" AS ENUM ('PALAVRA', 'FRASE', 'REGEX', 'REGRA_COPY');

-- CreateEnum
CREATE TYPE "RedeCronograma" AS ENUM ('INSTAGRAM', 'X', 'LINKEDIN', 'BLOG');

-- CreateEnum
CREATE TYPE "FormatoCronograma" AS ENUM ('POST', 'CARROSSEL', 'THREAD', 'ARTIGO');

-- CreateEnum
CREATE TYPE "StatusCronograma" AS ENUM ('RASCUNHO', 'PENDENTE', 'ENVIADO_BUFFER', 'PUBLICADO', 'ERRO');

-- CreateEnum
CREATE TYPE "OrigemPacote" AS ENUM ('INCLUSO_PLANO', 'COMPRADO', 'MANUAL');

-- CreateEnum
CREATE TYPE "TipoPacote" AS ENUM ('TEMAS', 'PALETAS', 'UNIDADES', 'DOMINIO');

-- CreateEnum
CREATE TYPE "DominioStatus" AS ENUM ('PENDENTE', 'PROPAGANDO', 'ATIVO', 'ERRO', 'ERRO_DNS', 'DESCONECTADO');

-- CreateEnum
CREATE TYPE "DominioOrigem" AS ENUM ('PLANO', 'PACOTE');

-- CreateEnum
CREATE TYPE "PlanType" AS ENUM ('NORMAL', 'FUNDADOR');

-- CreateEnum
CREATE TYPE "CategoriaArtigo" AS ENUM ('BARBEARIA', 'PETSHOP', 'ESTETICA', 'GESTAO');

-- CreateEnum
CREATE TYPE "StatusArtigo" AS ENUM ('RASCUNHO', 'PUBLICADO', 'AGENDADO');

-- CreateEnum
CREATE TYPE "PreviaTema" AS ENUM ('ADVOCACIA', 'SAUDE', 'NUTRICAO');

-- CreateEnum
CREATE TYPE "PreviaStatus" AS ENUM ('RASCUNHO', 'ENVIADA', 'APROVADA', 'DESCARTADA');

-- CreateEnum
CREATE TYPE "ObjetivoNegocio" AS ENUM ('MAIS_CLIENTES', 'MAIS_VENDAS', 'ORGANIZAR', 'OUTRO');

-- CreateEnum
CREATE TYPE "OrigemFicha" AS ENUM ('MANUAL', 'RASTRO');

-- CreateEnum
CREATE TYPE "Departamento" AS ENUM ('DIRETORIA', 'PRESENCA', 'REDES', 'VENDAS', 'ESTRATEGIA', 'OPERACAO', 'BASTIDOR');

-- CreateEnum
CREATE TYPE "TipoExecucao" AS ENUM ('CHEFE', 'SKILL', 'REVISOR', 'PRODUCAO');

-- CreateEnum
CREATE TYPE "StatusExecucao" AS ENUM ('NA_FILA', 'RODANDO', 'CONCLUIDA', 'ERRO', 'RECUSADA');

-- CreateEnum
CREATE TYPE "DecisaoExecucao" AS ENUM ('PENDENTE', 'APROVADA', 'PASSADA', 'AJUSTAR');

-- CreateEnum
CREATE TYPE "ProvedorIA" AS ENUM ('ANTHROPIC', 'OPENAI', 'GOOGLE', 'DEEPSEEK', 'XAI', 'OPENROUTER');

-- CreateEnum
CREATE TYPE "RedeSocial" AS ENUM ('INSTAGRAM', 'YOUTUBE', 'LINKEDIN', 'X', 'GOOGLE_EMPRESA');

-- CreateTable
CREATE TABLE "plans" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "preco" DECIMAL(10,2) NOT NULL,
    "precoPromocional" DECIMAL(10,2),
    "precoPromocionalInicio" TIMESTAMP(3),
    "precoPromocionalFim" TIMESTAMP(3),
    "descricao" TEXT NOT NULL,
    "nicho" "Nicho",
    "maxUnidades" INTEGER NOT NULL DEFAULT 1,
    "temDominioCustom" BOOLEAN NOT NULL DEFAULT false,
    "temCrmWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "features" TEXT NOT NULL DEFAULT '',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "oculto" BOOLEAN NOT NULL DEFAULT false,
    "paletasLiberadas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "temasLiberados" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "maxVagas" INTEGER,
    "tipo" "PlanType" NOT NULL DEFAULT 'NORMAL',
    "lote" INTEGER,
    "libera_chefes" BOOLEAN NOT NULL DEFAULT true,
    "limite_uso_chefes_usd" DECIMAL(10,2),

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "plano" TEXT,
    "nicho" "Nicho" NOT NULL DEFAULT 'BARBEARIA',
    "accountType" TEXT NOT NULL DEFAULT 'NICHO',
    "status" "AccountStatus" NOT NULL DEFAULT 'TRIAL',
    "trialExpiraEm" TIMESTAMP(3),
    "mpCustomerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "afiliadoIndicadorId" TEXT,
    "cupomUsado" TEXT,
    "descontoAplicado" DECIMAL(5,2),
    "cpf" TEXT,
    "telefone" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "tipoJuridico" TEXT,
    "cnpj" TEXT,
    "cpfProprietario" TEXT,
    "nomeProprietario" TEXT,
    "regimeTributario" TEXT,
    "limiteAnualMEI" DECIMAL(10,2),
    "dominioCustom" TEXT,
    "mpCardId" TEXT,
    "acessoProvisorioFranquiaMes" TEXT,
    "acessoProvisorioTentativasNoMes" INTEGER NOT NULL DEFAULT 0,
    "boasVindasVistaEm" TIMESTAMP(3),
    "mostrarBoasVindas" BOOLEAN NOT NULL DEFAULT false,
    "aceitouTermosEm" TIMESTAMP(3),
    "versaoTermosAceita" TEXT,
    "elegivelFundador" BOOLEAN NOT NULL DEFAULT false,
    "emailsTrialDesativadosEm" TIMESTAMP(3),
    "fundadorExpiraEm" TIMESTAMP(3),
    "fundadorPlanoId" TEXT,
    "origemCadastro" TEXT,
    "origemUtmSource" TEXT,
    "origemUtmMedium" TEXT,
    "origemUtmCampaign" TEXT,
    "origemReferrer" TEXT,
    "gclid" TEXT,
    "ttclid" TEXT,
    "ipAceite" TEXT,
    "ferramentasPainelOculto" BOOLEAN NOT NULL DEFAULT false,
    "servicosPainelOculto" BOOLEAN NOT NULL DEFAULT false,
    "ferramentasPainelAtivadoEm" TIMESTAMP(3),
    "servicosPainelAtivadoEm" TIMESTAMP(3),
    "excluida" BOOLEAN NOT NULL DEFAULT false,
    "excluidaEm" TIMESTAMP(3),
    "desativada" BOOLEAN NOT NULL DEFAULT false,
    "desativadaEm" TIMESTAMP(3),
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "demoCriadaEm" TIMESTAMP(3),
    "demoExpiraEm" TIMESTAMP(3),
    "convertidaEm" TIMESTAMP(3),
    "leadId" TEXT,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unidades" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nicho" "Nicho" NOT NULL DEFAULT 'BARBEARIA',
    "subSegmento" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "endereco" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "congeladaPorPagamento" BOOLEAN NOT NULL DEFAULT false,
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "agendaIniciada" BOOLEAN NOT NULL DEFAULT false,
    "atendimentosIniciado" BOOLEAN NOT NULL DEFAULT false,
    "financeiroDesbloqueado" BOOLEAN NOT NULL DEFAULT false,
    "tourPainelVistoEm" TIMESTAMP(3),
    "dicaSitePublicoVistaEm" TIMESTAMP(3),
    "diagnosticoRespostas" JSONB,
    "modoOperacao" "ModoOperacao",
    "primeiraEntradaEm" TIMESTAMP(3),
    "modulosAtivos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "vagasHospedagem" INTEGER NOT NULL DEFAULT 10,
    "vagasCreche" INTEGER NOT NULL DEFAULT 10,
    "missoesPuladas" JSONB NOT NULL DEFAULT '[]',
    "linkCompartilhadoEm" TIMESTAMP(3),
    "horarioConfirmadoEm" TIMESTAMP(3),
    "precosConfirmadosEm" TIMESTAMP(3),
    "tipoJuridico" TEXT,
    "regimeTributario" TEXT,
    "cnpj" TEXT,
    "cpf" TEXT,
    "cpfProprietario" TEXT,
    "nomeProprietario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subdominioId" TEXT,

    CONSTRAINT "unidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dominios_custom" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "dominio" TEXT NOT NULL,
    "cloudflareHostnameId" TEXT,
    "dominioStatus" "DominioStatus" NOT NULL DEFAULT 'PENDENTE',
    "dominioErroMsg" TEXT,
    "origem" "DominioOrigem" NOT NULL DEFAULT 'PLANO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "conectadoEm" TIMESTAMP(3),
    "dnsVerificadoEm" TIMESTAMP(3),
    "dnsResultado" TEXT,
    "forcadoAtivoEm" TIMESTAMP(3),
    "forcadoAtivoPor" TEXT,

    CONSTRAINT "dominios_custom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dominio_status_logs" (
    "id" TEXT NOT NULL,
    "dominioCustomId" TEXT NOT NULL,
    "de" "DominioStatus",
    "para" "DominioStatus" NOT NULL,
    "origem" TEXT NOT NULL,
    "mensagem" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dominio_status_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dominio_unidades" (
    "id" TEXT NOT NULL,
    "dominioCustomId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "vinculadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dominio_unidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faqs_negocio" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "pergunta" TEXT NOT NULL,
    "resposta" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faqs_negocio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parametros_fiscais" (
    "id" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "valores" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "parametros_fiscais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_site_config" (
    "unidadeId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "sobre" TEXT,
    "fraseManifesto" TEXT,
    "fotoCapa" TEXT,
    "fotosHero" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "galeriaFotosPublicas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "efeitoTransicao" TEXT NOT NULL DEFAULT 'fade',
    "tempoTransicaoSegundos" INTEGER NOT NULL DEFAULT 5,
    "efeitoFotoViva" TEXT NOT NULL DEFAULT 'kenburns-classico',
    "efeitoFotoVivaAtivo" BOOLEAN NOT NULL DEFAULT true,
    "logo" TEXT,
    "endereco" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "enderecoFormatado" TEXT,
    "telefone" TEXT,
    "whatsappConfirmarTemplate" TEXT,
    "whatsappCancelarTemplate" TEXT,
    "whatsappRemarcarTemplate" TEXT,
    "whatsappConectado" BOOLEAN NOT NULL DEFAULT false,
    "whatsappNumero" TEXT,
    "whatsappConectadoEm" TIMESTAMP(3),
    "temaSlug" TEXT NOT NULL DEFAULT 'classico',
    "paletaSlug" TEXT NOT NULL DEFAULT 'dourado',
    "corAccent" TEXT,
    "baseClara" BOOLEAN NOT NULL DEFAULT false,
    "temaCongeladoSlug" TEXT,
    "paletaCongeladaSlug" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "tiktok" TEXT,
    "youtube" TEXT,
    "siteUrl" TEXT,
    "mostrarProfissionais" BOOLEAN NOT NULL DEFAULT true,
    "mostrarServicos" BOOLEAN NOT NULL DEFAULT true,
    "mostrarAvaliacoes" BOOLEAN NOT NULL DEFAULT true,
    "mostrarEndereco" BOOLEAN NOT NULL DEFAULT true,
    "mostrarTelefone" BOOLEAN NOT NULL DEFAULT true,
    "mostrarWhatsapp" BOOLEAN NOT NULL DEFAULT true,
    "mostrarRedesSociais" BOOLEAN NOT NULL DEFAULT true,
    "mostrarProdutos" BOOLEAN NOT NULL DEFAULT true,
    "mostrarPlanos" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_site_config_pkey" PRIMARY KEY ("unidadeId")
);

-- CreateTable
CREATE TABLE "galeria_nicho" (
    "id" TEXT NOT NULL,
    "segmento" "Nicho" NOT NULL,
    "url" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "galeria_nicho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "home_secao_imagens" (
    "id" TEXT NOT NULL,
    "secao" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "home_secao_imagens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horario_config" (
    "unidadeId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "intervaloEntreAtendimentos" INTEGER NOT NULL DEFAULT 0,
    "antecedenciaMinimaHoras" INTEGER NOT NULL DEFAULT 0,
    "limiteMaximoDias" INTEGER NOT NULL DEFAULT 60,
    "toleranciaAtrasoMinutos" INTEGER NOT NULL DEFAULT 0,
    "duracaoMaximaMinutos" INTEGER NOT NULL DEFAULT 120,
    "horarioAlmocoInicio" TEXT,
    "horarioAlmocoFim" TEXT,
    "horarioAlmocoAtivo" BOOLEAN NOT NULL DEFAULT false,
    "intervaloRetornoDias" INTEGER NOT NULL DEFAULT 30,

    CONSTRAINT "horario_config_pkey" PRIMARY KEY ("unidadeId")
);

-- CreateTable
CREATE TABLE "horarios_funcionamento" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "diaSemana" "DiaSemana" NOT NULL,
    "horaInicio" TIME(0) NOT NULL,
    "horaFim" TIME(0) NOT NULL,

    CONSTRAINT "horarios_funcionamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "precoPagoNoMomento" DECIMAL(10,2) NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ATIVA',
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mpPreferenceId" TEXT,
    "mpPaymentId" TEXT,
    "mpStatus" TEXT,
    "renovaEm" TIMESTAMP(3),
    "canceladaEm" TIMESTAMP(3),
    "metodoPagamento" "MetodoPagamento",
    "mpPreapprovalId" TEXT,
    "proximaCobranca" TIMESTAMP(3),
    "mpCardBrand" TEXT,
    "mpCardLastFour" TEXT,
    "mpIdempotencyKey" TEXT,
    "acessoProvisorioIniciadoEm" TIMESTAMP(3),
    "acessoProvisorioAte" TIMESTAMP(3),
    "proximoPlanoId" TEXT,
    "upgradeParaPlanoId" TEXT,
    "ultimaReconciliacaoEm" TIMESTAMP(3),
    "trocaMetodoAgendadaPara" "MetodoPagamento",
    "campanha_id" TEXT,
    "cortesiaAte" TIMESTAMP(3),

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cortesias" (
    "id" TEXT NOT NULL,
    "tipo" "TipoCortesia" NOT NULL DEFAULT 'PLANO',
    "accountId" TEXT,
    "subscriptionId" TEXT,
    "meses" INTEGER NOT NULL,
    "motivo" TEXT,
    "aplicadoPor" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "itemId" TEXT,
    "itemNome" TEXT,
    "valorIsentado" DECIMAL(10,2),
    "proximaCobrancaAnterior" TIMESTAMP(3),
    "proximaCobrancaNova" TIMESTAMP(3),
    "preapprovalPausado" BOOLEAN NOT NULL DEFAULT false,
    "preapprovalRetomadoEm" TIMESTAMP(3),

    CONSTRAINT "cortesias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_attempts" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "metodoPagamento" "MetodoPagamento" NOT NULL,
    "mpPaymentId" TEXT,
    "mpIdempotencyKey" TEXT NOT NULL,
    "status" "PaymentAttemptStatus" NOT NULL DEFAULT 'PENDENTE',
    "motivo" "PaymentAttemptMotivo" NOT NULL DEFAULT 'ASSINATURA',
    "mpStatus" TEXT,
    "mpStatusDetail" TEXT,
    "valor" DECIMAL(10,2) NOT NULL,
    "dadosEmJson" JSONB,
    "expiraEm" TIMESTAMP(3),
    "pixQrCode" TEXT,
    "pixQrCodeBase64" TEXT,
    "pixTicketUrl" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assinatura_eventos" (
    "id" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "tipo" "AssinaturaEventoTipo" NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dadosEmJson" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "assinatura_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_process_claims" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "tipo" "FinancialProcessTipo" NOT NULL,
    "status" "FinancialProcessStatus" NOT NULL DEFAULT 'ABERTO',
    "operationKey" TEXT NOT NULL,
    "iniciadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradoEm" TIMESTAMP(3),
    "subscriptionId" TEXT,
    "mpPreferenceId" TEXT,
    "mpPaymentId" TEXT,
    "mpPreapprovalId" TEXT,

    CONSTRAINT "financial_process_claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_eventos_mp" (
    "id" TEXT NOT NULL,
    "chaveEvento" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "WebhookEventoStatus" NOT NULL DEFAULT 'RECEBIDO',
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "erro" TEXT,
    "recebidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processadoEm" TIMESTAMP(3),
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "webhook_eventos_mp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "nome" TEXT NOT NULL,
    "sobrenome" TEXT,
    "email" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "fotoPerfil" TEXT,
    "telefone" TEXT,
    "ultimoLogin" TIMESTAMP(3),
    "ultimoAcessoEm" TIMESTAMP(3),
    "notificacoesEmail" BOOLEAN NOT NULL DEFAULT true,
    "temaEscuro" BOOLEAN NOT NULL DEFAULT false,
    "temaPanel" TEXT NOT NULL DEFAULT 'claro',
    "toursVistos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "role" "UserRole" NOT NULL DEFAULT 'CLIENT_ADMIN',
    "excluido" BOOLEAN NOT NULL DEFAULT false,
    "excluidoEm" TIMESTAMP(3),
    "desativado" BOOLEAN NOT NULL DEFAULT false,
    "desativadoEm" TIMESTAMP(3),
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "resetToken" TEXT,
    "resetTokenExpiry" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_config" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "diasTrial" INTEGER NOT NULL DEFAULT 7,
    "taxaSaque" DECIMAL(10,2) NOT NULL DEFAULT 2.50,
    "valorMinimoSaque" DECIMAL(10,2) NOT NULL DEFAULT 100.00,
    "descontoMaximoCupom" DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    "modoManutencao" BOOLEAN NOT NULL DEFAULT false,
    "cadastrosAbertos" BOOLEAN NOT NULL DEFAULT true,
    "cadastrosAbertosNichos" BOOLEAN NOT NULL DEFAULT false,
    "cadastrosAbertosFerramentas" BOOLEAN NOT NULL DEFAULT false,
    "cadastrosAbertosServicos" BOOLEAN NOT NULL DEFAULT false,
    "nichosDisponiveis" TEXT[] DEFAULT ARRAY['BARBEARIA', 'PETSHOP', 'ESTETICA']::TEXT[],
    "fundadorEncerrado" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_config" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "heroLinha1" TEXT NOT NULL,
    "heroLinha2" TEXT NOT NULL,
    "heroLinha3" TEXT NOT NULL,
    "heroTextoApoio" TEXT NOT NULL,
    "heroProvaSocial" TEXT NOT NULL DEFAULT '500+ negócios ativos',
    "heroTransicaoSegundos" INTEGER NOT NULL DEFAULT 7,
    "heroUsarFundosNicho" BOOLEAN NOT NULL DEFAULT false,
    "corDestaque" TEXT NOT NULL DEFAULT '#D4A04E',
    "imagemHero" TEXT,
    "logoTextoBranco" TEXT,
    "logoTextoPreto" TEXT,
    "iconeAzul" TEXT,
    "iconeBranco" TEXT,
    "iconePreto" TEXT,
    "favicon" TEXT,
    "fundoBarbearia" TEXT,
    "fundoAcademia" TEXT,
    "fundoPetshop" TEXT,
    "fundoEstetica" TEXT,
    "redesSociais" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profissionais" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "nome" TEXT NOT NULL,
    "foto" TEXT,
    "especialidade" TEXT NOT NULL,
    "percentualComissao" DECIMAL(5,2),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "almocoAtivo" BOOLEAN NOT NULL DEFAULT false,
    "almocoInicio" TEXT,
    "almocoFim" TEXT,
    "segueHorarioUnidade" BOOLEAN NOT NULL DEFAULT true,
    "cpf" TEXT,
    "cnpj" TEXT,
    "tipoPrestador" TEXT,

    CONSTRAINT "profissionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horarios_trabalho" (
    "id" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "diaSemana" "DiaSemana" NOT NULL,
    "horaInicio" TIME(0) NOT NULL,
    "horaFim" TIME(0) NOT NULL,

    CONSTRAINT "horarios_trabalho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bloqueios_agenda" (
    "id" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "dataInicio" TIMESTAMP(3) NOT NULL,
    "dataFim" TIMESTAMP(3) NOT NULL,
    "motivo" "MotivoBloqueio" NOT NULL,
    "observacao" TEXT,

    CONSTRAINT "bloqueios_agenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "nome" TEXT NOT NULL,
    "descricao" VARCHAR(150),
    "categoria" TEXT,
    "imagemUrl" TEXT,
    "iconeSlug" TEXT,
    "duracaoMinutos" INTEGER NOT NULL,
    "capacidadePorHorario" INTEGER NOT NULL DEFAULT 1,
    "tipo" "TipoServico" NOT NULL DEFAULT 'PADRAO',
    "preco" DECIMAL(10,2) NOT NULL,
    "comissaoFixaPlano" DECIMAL(10,2),
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servico_combo_itens" (
    "id" TEXT NOT NULL,
    "comboServicoId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,

    CONSTRAINT "servico_combo_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pessoas_globais" (
    "id" TEXT NOT NULL,
    "cpf" TEXT,
    "telefone" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pessoas_globais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "email" TEXT,
    "cpf" TEXT,
    "pessoaGlobalId" TEXT,
    "observacoes" TEXT,
    "endereco" TEXT,
    "criadoPor" "OrigemCadastro" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pets" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "raca" TEXT,
    "porte" TEXT,
    "peso" DOUBLE PRECISION,
    "nascimento" TIMESTAMP(3),
    "sexo" TEXT,
    "temperamento" TEXT,
    "alergias" TEXT,
    "observacoes" TEXT,
    "fotoUrl" TEXT,
    "proximoRetorno" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pet_vacinas" (
    "id" TEXT NOT NULL,
    "petId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "dataAplicacao" TIMESTAMP(3) NOT NULL,
    "proximaDose" TIMESTAMP(3),
    "veterinario" TEXT,
    "observacoes" TEXT,

    CONSTRAINT "pet_vacinas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pacotes_sessoes" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "petId" TEXT,
    "servicoId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "totalSessoes" INTEGER NOT NULL,
    "sessoesUsadas" INTEGER NOT NULL DEFAULT 0,
    "precoTotal" DECIMAL(10,2) NOT NULL,
    "validade" TIMESTAMP(3),
    "permiteUsarExpirado" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ATIVO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pacotes_sessoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anamnese_templates" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nicho" "Nicho" NOT NULL,
    "subSegmento" TEXT,
    "nome" TEXT NOT NULL,
    "perguntas" JSONB NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anamnese_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anamnese_respostas" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "profissionalId" TEXT,
    "respostas" JSONB NOT NULL,
    "observacoes" TEXT,
    "preenchidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "anamnese_respostas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "termo_templates" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nicho" "Nicho" NOT NULL,
    "subSegmento" TEXT,
    "titulo" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "termo_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "termo_aceites" (
    "id" TEXT NOT NULL,
    "termoId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "profissionalId" TEXT,
    "aceito" BOOLEAN NOT NULL DEFAULT true,
    "ipCliente" TEXT,
    "assinaturaBase64" TEXT,
    "aceitoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "termo_aceites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_itens" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "profissionalId" TEXT,
    "clienteId" TEXT,
    "atendimentoId" TEXT,
    "titulo" TEXT,
    "descricao" TEXT,
    "servicoId" TEXT,
    "fotoAntes" TEXT,
    "fotoDepois" TEXT NOT NULL,
    "publicoOnePage" BOOLEAN NOT NULL DEFAULT false,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendamentos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "petId" TEXT,
    "clienteId" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "servicoId" TEXT,
    "duracaoTotalMinutos" INTEGER,
    "valorTotal" DECIMAL(10,2),
    "dataHoraInicio" TIMESTAMP(3) NOT NULL,
    "dataHoraFim" TIMESTAMP(3) NOT NULL,
    "status" "StatusAgendamento" NOT NULL DEFAULT 'AGUARDANDO',
    "precoCobrado" DECIMAL(10,2) NOT NULL,
    "origemCriacao" "OrigemCadastro" NOT NULL,
    "tipoEntrada" TEXT NOT NULL DEFAULT 'AGENDADO',
    "chamadoEm" TIMESTAMP(3),
    "atendidoEm" TIMESTAMP(3),
    "checkoutEm" TIMESTAMP(3),
    "comissaoLancada" BOOLEAN NOT NULL DEFAULT false,
    "comissaoValor" DECIMAL(10,2),
    "percentualComissaoAplicado" DECIMAL(5,2),
    "enderecoBusca" TEXT,
    "instrucoesEspeciais" TEXT,
    "observacaoPet" TEXT,

    CONSTRAINT "agendamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendamento_itens" (
    "id" TEXT NOT NULL,
    "agendamentoId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "duracaoMinutos" INTEGER NOT NULL,
    "cobertoPlano" BOOLEAN NOT NULL DEFAULT false,
    "planoAssinaturaId" TEXT,
    "cobertoPacote" BOOLEAN NOT NULL DEFAULT false,
    "pacoteSessoesId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agendamento_itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimentos_financeiros" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "tipo" "TipoMovimentoFinanceiro" NOT NULL,
    "origem" "OrigemMovimentoFinanceiro" NOT NULL,
    "agendamentoId" TEXT,
    "profissionalId" TEXT,
    "descricao" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "categoria" TEXT,
    "tipoReceita" TEXT,
    "fornecedor" TEXT,
    "formaPagamento" TEXT,
    "observacao" TEXT,
    "recorrenteId" TEXT,
    "comissaoPeriodoInicio" TIMESTAMP(3),
    "comissaoPeriodoFim" TIMESTAMP(3),
    "numeroNF" TEXT,
    "cnpjFornecedor" TEXT,
    "cpfPrestador" TEXT,
    "dedutivel" BOOLEAN NOT NULL DEFAULT false,
    "percentualComissaoAplicado" DECIMAL(5,2),

    CONSTRAINT "movimentos_financeiros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contas_recorrentes" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "nome" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "categoria" TEXT NOT NULL,
    "diaVencimento" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "valorVariavel" BOOLEAN NOT NULL DEFAULT false,
    "descricao" TEXT,
    "ultimaGeracaoMes" INTEGER,
    "ultimaGeracaoAno" INTEGER,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contas_recorrentes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buscas_sem_resultado" (
    "id" TEXT NOT NULL,
    "negocioId" TEXT NOT NULL,
    "termo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "buscas_sem_resultado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metas_financeiras" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "mes" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "metaReceita" DECIMAL(10,2),
    "metaClientes" INTEGER,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "metas_financeiras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metas_caixinha" (
    "id" TEXT NOT NULL,
    "unidadeId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "valorTotal" DECIMAL(10,2) NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "conquistadaEm" TIMESTAMP(3),
    "arquivadaEm" TIMESTAMP(3),
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tipo" TEXT NOT NULL DEFAULT 'CAIXINHA',
    "regras" JSONB NOT NULL DEFAULT '[]',
    "clientesTipo" TEXT,
    "modelo" TEXT,
    "marcosAvisados" INTEGER[] DEFAULT ARRAY[]::INTEGER[],

    CONSTRAINT "metas_caixinha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metas_separacoes" (
    "id" TEXT NOT NULL,
    "metaId" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "semanaInicio" TIMESTAMP(3) NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "metas_separacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacoes" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "clienteId" TEXT,
    "autorNome" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT NOT NULL,
    "resposta" TEXT,
    "visivel" BOOLEAN NOT NULL DEFAULT true,
    "origem" "OrigemAvaliacao" NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avaliacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliados" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "pixChave" TEXT,
    "pixTipo" TEXT,
    "status" "AfiliadoStatus" NOT NULL DEFAULT 'PENDENTE',
    "nivel" INTEGER NOT NULL DEFAULT 1,
    "codigoIndicacao" TEXT NOT NULL,
    "linkIndicacao" TEXT,
    "totalCliquesLink" INTEGER NOT NULL DEFAULT 0,
    "totalCadastros" INTEGER NOT NULL DEFAULT 0,
    "totalClientesAtivos" INTEGER NOT NULL DEFAULT 0,
    "totalClientesCancelados" INTEGER NOT NULL DEFAULT 0,
    "totalComissaoPaga" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalComissaoPendente" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalComissaoDisponivel" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "descontoMaximoCupom" DECIMAL(5,2) NOT NULL DEFAULT 5,
    "painelOculto" BOOLEAN NOT NULL DEFAULT false,
    "postback_url" TEXT,
    "postback_eventos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "postback_segredo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "afiliados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cupons" (
    "id" TEXT NOT NULL,
    "afiliadoId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "desconto" DECIMAL(5,2) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "validade" TIMESTAMP(3),
    "limiteUsos" INTEGER,
    "totalUsos" INTEGER NOT NULL DEFAULT 0,
    "totalVendas" INTEGER NOT NULL DEFAULT 0,
    "totalReceita" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comissoes" (
    "id" TEXT NOT NULL,
    "afiliadoId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "tipoOrigem" TEXT NOT NULL DEFAULT 'NICHO',
    "origemId" TEXT,
    "valorPago" DECIMAL(10,2) NOT NULL,
    "percentualComissao" DECIMAL(5,2) NOT NULL,
    "valorComissao" DECIMAL(10,2) NOT NULL,
    "status" "ComissaoStatus" NOT NULL DEFAULT 'PENDENTE',
    "mesReferencia" INTEGER NOT NULL,
    "anoReferencia" INTEGER NOT NULL,
    "pagoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comissoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saques" (
    "id" TEXT NOT NULL,
    "afiliadoId" TEXT NOT NULL,
    "valorSolicitado" DECIMAL(10,2) NOT NULL,
    "taxaSaque" DECIMAL(10,2) NOT NULL DEFAULT 2.50,
    "valorLiquido" DECIMAL(10,2) NOT NULL,
    "pixChave" TEXT NOT NULL,
    "pixTipo" TEXT NOT NULL,
    "status" "SaqueStatus" NOT NULL DEFAULT 'SOLICITADO',
    "observacao" TEXT,
    "solicitadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pagoEm" TIMESTAMP(3),

    CONSTRAINT "saques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_indicacoes" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "afiliado_id" TEXT NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'link',
    "sub" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "pagina_entrada" TEXT,
    "clique_em" TIMESTAMP(3),
    "cupom" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "afiliado_indicacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_cliques" (
    "id" TEXT NOT NULL,
    "afiliado_id" TEXT NOT NULL,
    "sub" TEXT,
    "destino" TEXT NOT NULL,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "ip_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "afiliado_cliques_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_links" (
    "id" TEXT NOT NULL,
    "afiliado_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "sub" TEXT,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "afiliado_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_postbacks" (
    "id" TEXT NOT NULL,
    "afiliado_id" TEXT NOT NULL,
    "evento" TEXT NOT NULL,
    "indicacao_id" TEXT,
    "url" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "resposta_status" INTEGER,
    "erro" TEXT,
    "proxima_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entregue_em" TIMESTAMP(3),

    CONSTRAINT "afiliado_postbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_leads" (
    "id" TEXT NOT NULL,
    "afiliadoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "empresa" TEXT,
    "whatsapp" TEXT NOT NULL,
    "cidade" TEXT,
    "observacao" TEXT,
    "convertido" BOOLEAN NOT NULL DEFAULT false,
    "accountId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "afiliado_leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_materiais" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "tipo" TEXT NOT NULL DEFAULT 'LINK',
    "texto" TEXT,
    "url" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "afiliado_materiais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_modules" (
    "id" TEXT NOT NULL,
    "painel" "LearningPainel" NOT NULL,
    "nicho" "Nicho" NOT NULL DEFAULT 'BARBEARIA',
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "learning_modules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_videos" (
    "id" TEXT NOT NULL,
    "moduloId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "youtubeUrl" TEXT NOT NULL,
    "descricao" TEXT,
    "duracao" INTEGER,
    "thumbnailUrl" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "learning_videos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "completadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "afiliado_missoes" (
    "id" TEXT NOT NULL,
    "afiliadoId" TEXT NOT NULL,
    "missao" "MissaoSlug" NOT NULL,
    "completadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bonusValor" DECIMAL(10,2),

    CONSTRAINT "afiliado_missoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "niveis_comissao" (
    "id" TEXT NOT NULL,
    "nivel" INTEGER NOT NULL,
    "clientesMinimos" INTEGER NOT NULL,
    "percentual" DECIMAL(5,2) NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "niveis_comissao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profissionais_plataforma" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cargo" "CargoPlataforma" NOT NULL DEFAULT 'SUPORTE',
    "avatar" TEXT,
    "bio" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "preferencias" JSONB,
    "cidade" TEXT,
    "estado" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profissionais_plataforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacoes_profissional" (
    "id" TEXT NOT NULL,
    "profissionalId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "lida" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificacoes_profissional_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamados" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "status" "ChamadoStatus" NOT NULL DEFAULT 'ABERTO',
    "prioridade" "ChamadoPrioridade" NOT NULL DEFAULT 'NORMAL',
    "areaDestino" "ChamadoAreaDestino" NOT NULL DEFAULT 'SUPORTE',
    "atendenteId" TEXT,
    "abertoPor" TEXT NOT NULL,
    "emailCliente" TEXT NOT NULL,
    "abertoPorUserId" TEXT,
    "contexto" JSONB,
    "resolvidoEm" TIMESTAMP(3),
    "fechadoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chamados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chamado_mensagens" (
    "id" TEXT NOT NULL,
    "chamadoId" TEXT NOT NULL,
    "autorTipo" "ChamadoMensagemAutor" NOT NULL,
    "autorNome" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "anexos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "atendenteId" TEXT,
    "geradoPorIA" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chamado_mensagens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ia_config" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "systemPromptTenant" TEXT NOT NULL,
    "systemPromptSuporte" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ia_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ia_faq" (
    "id" TEXT NOT NULL,
    "pergunta" TEXT NOT NULL,
    "resposta" TEXT NOT NULL,
    "categoria" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "usos" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ia_faq_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ia_logs" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "accountId" TEXT,
    "pergunta" TEXT NOT NULL,
    "resposta" TEXT NOT NULL,
    "tokensUsados" INTEGER,
    "usouFAQ" BOOLEAN NOT NULL DEFAULT false,
    "faqId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ia_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerificationCode" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'VERIFICACAO_EMAIL',
    "tokenReset" TEXT,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usado" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produto_categorias" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "produto_categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produtos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "categoriaId" TEXT,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "foto" TEXT,
    "linkexterno" TEXT,
    "precoVenda" DECIMAL(10,2) NOT NULL,
    "precoCusto" DECIMAL(10,2),
    "precoPromo" DECIMAL(10,2),
    "promoInicio" TIMESTAMP(3),
    "promoFim" TIMESTAMP(3),
    "estoque" INTEGER NOT NULL DEFAULT 0,
    "estoqueMinimo" INTEGER NOT NULL DEFAULT 5,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produto_variacoes" (
    "id" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "precoVenda" DECIMAL(10,2),
    "precoCusto" DECIMAL(10,2),
    "estoque" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "produto_variacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venda_produtos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "variacaoId" TEXT,
    "agendamentoId" TEXT,
    "clienteId" TEXT,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "precoUnitario" DECIMAL(10,2) NOT NULL,
    "precoCusto" DECIMAL(10,2),
    "total" DECIMAL(10,2) NOT NULL,
    "vendidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venda_produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reserva_produtos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "variacaoId" TEXT,
    "clienteId" TEXT,
    "clienteNome" TEXT,
    "clienteTelefone" TEXT,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "dataPrevista" TIMESTAMP(3),
    "status" "ReservaStatus" NOT NULL DEFAULT 'PENDENTE',
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reserva_produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimentacoes_estoque" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "variacaoId" TEXT,
    "tipo" "MovimentacaoTipo" NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "motivo" TEXT,
    "vendaId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimentacoes_estoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planos" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "preco" DECIMAL(10,2) NOT NULL,
    "duracaoDias" INTEGER NOT NULL,
    "limiteUsos" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "planos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plano_servicos" (
    "id" TEXT NOT NULL,
    "planoId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,

    CONSTRAINT "plano_servicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plano_assinaturas" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "unidadeId" TEXT,
    "planoId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "status" "AssinaturaStatus" NOT NULL DEFAULT 'PENDENTE',
    "origem" "AssinaturaOrigem" NOT NULL DEFAULT 'BARBEIRO',
    "inicioEm" TIMESTAMP(3),
    "fimEm" TIMESTAMP(3),
    "usosConsumidos" INTEGER NOT NULL DEFAULT 0,
    "avisoLimiteEnviado" BOOLEAN NOT NULL DEFAULT false,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plano_assinaturas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plano_usos" (
    "id" TEXT NOT NULL,
    "assinaturaId" TEXT NOT NULL,
    "agendamentoId" TEXT,
    "servicoId" TEXT,
    "consumidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plano_usos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_pacotes" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "pacoteId" TEXT NOT NULL,
    "origem" "OrigemPacote" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "suspensoPorPlano" BOOLEAN NOT NULL DEFAULT false,
    "cancelamentoAgendadoEm" TIMESTAMP(3),
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "quantidadeCancelamentoAgendada" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pacotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pacotes" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "tipo" "TipoPacote" NOT NULL,
    "conteudo" JSONB NOT NULL DEFAULT '{}',
    "preco" DECIMAL(10,2) NOT NULL,
    "precoPromocional" DECIMAL(10,2),
    "precoPromocionalInicio" TIMESTAMP(3),
    "precoPromocionalFim" TIMESTAMP(3),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pacotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campanhas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "status" "CampanhaStatus" NOT NULL DEFAULT 'RASCUNHO',
    "criadaPor" TEXT NOT NULL,
    "aprovadaPor" TEXT,
    "motivoRevisao" TEXT,
    "inicioEm" TIMESTAMP(3) NOT NULL,
    "fimEm" TIMESTAMP(3) NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "campanhas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campanha_alvos" (
    "id" TEXT NOT NULL,
    "campanhaId" TEXT NOT NULL,
    "tipoAlvo" "TipoAlvo" NOT NULL,
    "alvoId" TEXT NOT NULL,
    "tipoDesconto" "TipoDesconto" NOT NULL,
    "valorDesconto" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "campanha_alvos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campanha_eventos" (
    "id" TEXT NOT NULL,
    "campanhaId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atorId" TEXT NOT NULL,
    "dadosEmJson" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "campanha_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subdominios" (
    "id" TEXT NOT NULL,
    "accountId" TEXT,
    "slug" TEXT NOT NULL,
    "nicho" "Nicho",
    "previa_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subdominios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ferramentas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "descricaoCurta" TEXT,
    "preco" DECIMAL(10,2) NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "imagemCapa" TEXT,
    "tags" TEXT[],
    "categoria" TEXT NOT NULL DEFAULT 'app',
    "videoUrl" TEXT,
    "documentacao" TEXT,
    "galeria" TEXT[],
    "downloadsJson" JSONB,
    "statusPublicacao" TEXT NOT NULL DEFAULT 'ATIVO',
    "badge" TEXT,
    "linkPublico" TEXT,
    "inclui" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requisitos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ferramentas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ferramenta_versoes" (
    "id" TEXT NOT NULL,
    "ferramentaId" TEXT NOT NULL,
    "versao" TEXT NOT NULL,
    "changelog" TEXT,
    "linkDownload" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ferramenta_versoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compras_ferramenta" (
    "id" TEXT NOT NULL,
    "ferramentaId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "valorPago" DECIMAL(10,2) NOT NULL,
    "metodoPagamento" TEXT NOT NULL,
    "mpPaymentId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compras_ferramenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avaliacoes_ferramenta" (
    "id" TEXT NOT NULL,
    "ferramentaId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "avaliacoes_ferramenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "servicos_plataforma" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "descricaoCurta" TEXT,
    "imagemCapa" TEXT,
    "icone" TEXT,
    "casesExemplos" TEXT,
    "faqs" JSONB NOT NULL DEFAULT '[]',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "servicos_plataforma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contratos_servico" (
    "id" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "valor" DECIMAL(10,2),
    "descricao" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEGOCIACAO',
    "mpPreapprovalId" TEXT,
    "mpPaymentId" TEXT,
    "mpPreferenceId" TEXT,
    "linkPagamento" TEXT,
    "proximaCobranca" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contratos_servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads_servico" (
    "id" TEXT NOT NULL,
    "servicoId" TEXT,
    "accountId" TEXT,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "mensagem" TEXT NOT NULL,
    "prazo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOVO',
    "orcamentoTitulo" TEXT,
    "orcamentoValor" DECIMAL(10,2),
    "orcamentoEscopo" TEXT,
    "orcamentoPrazo" TEXT,
    "linkCheckoutId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notas_fiscais" (
    "id" TEXT NOT NULL,
    "transacaoTipo" TEXT NOT NULL,
    "transacaoId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "arquivo" TEXT NOT NULL,
    "numero" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notas_fiscais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "acesso_admin_logs" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "iniciadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerradoEm" TIMESTAMP(3),

    CONSTRAINT "acesso_admin_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_notificacoes" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "lida" BOOLEAN NOT NULL DEFAULT false,
    "url" TEXT,
    "chave" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adminId" TEXT,

    CONSTRAINT "admin_notificacoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leads_contato" (
    "id" TEXT NOT NULL,
    "nomeNegocio" TEXT NOT NULL,
    "whatsapp" TEXT,
    "nicho" "Nicho",
    "origem" TEXT NOT NULL,
    "cidade" TEXT,
    "placeId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contatadoEm" TIMESTAMP(3),
    "etapa" "EtapaProspeccao" NOT NULL DEFAULT 'ENCONTRADO',
    "etapaEm" TIMESTAMP(3),
    "valorFechado" DECIMAL(10,2),
    "whatsappJid" TEXT,
    "semWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "respostaAutomatica" BOOLEAN NOT NULL DEFAULT false,
    "conversaPausada" BOOLEAN NOT NULL DEFAULT false,
    "motivo_descarte" TEXT,

    CONSTRAINT "leads_contato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gastos_prospeccao" (
    "id" TEXT NOT NULL,
    "categoria" "CategoriaGasto" NOT NULL DEFAULT 'IA',
    "agente_nome" TEXT NOT NULL,
    "chave_agente_id" TEXT,
    "modelo" TEXT,
    "tokens_entrada" INTEGER,
    "tokens_saida" INTEGER,
    "valor_usd" DECIMAL(12,6),
    "valor_brl" DECIMAL(12,2) NOT NULL,
    "cotacao" DECIMAL(8,4),
    "descricao" TEXT,
    "lead_id" TEXT,
    "origem" TEXT NOT NULL DEFAULT 'MANUAL',
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gastos_prospeccao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospeccao_eventos" (
    "id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "agente" "AgenteProspeccao" NOT NULL,
    "tipo" "TipoEventoProspeccao" NOT NULL,
    "texto" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seq" BIGSERIAL NOT NULL,
    "wa_id" TEXT,
    "por_agente" BOOLEAN NOT NULL DEFAULT false,
    "com_ia" BOOLEAN NOT NULL DEFAULT false,
    "automatica" BOOLEAN NOT NULL DEFAULT false,
    "lida_em" TIMESTAMP(3),
    "custo_usd" DECIMAL(10,6),
    "agente_nome" TEXT,
    "chave_agente_id" TEXT,

    CONSTRAINT "prospeccao_eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prospeccao_conversa_config" (
    "id" TEXT NOT NULL DEFAULT 'unica',
    "pausado" BOOLEAN NOT NULL DEFAULT true,
    "somente_teste" BOOLEAN NOT NULL DEFAULT true,
    "numeros_teste" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "limite_envios_dia" INTEGER NOT NULL DEFAULT 15,
    "intervalo_min_seg" INTEGER NOT NULL DEFAULT 180,
    "intervalo_max_seg" INTEGER NOT NULL DEFAULT 480,
    "proximo_envio_em" TIMESTAMP(3),
    "ocupado_ate" TIMESTAMP(3),
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prospeccao_conversa_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chaves_agente" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "prefixo" TEXT NOT NULL,
    "hash_chave" TEXT NOT NULL,
    "escopos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "escopo" "PerfilAgente" NOT NULL DEFAULT 'VENDAS',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_uso_em" TIMESTAMP(3),
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "desativado_em" TIMESTAMP(3),

    CONSTRAINT "chaves_agente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chaves_conta" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "prefixo" TEXT NOT NULL,
    "hash_chave" TEXT NOT NULL,
    "escopos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "criado_por_id" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultimo_uso_em" TIMESTAMP(3),
    "revogada_em" TIMESTAMP(3),

    CONSTRAINT "chaves_conta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos_agente" (
    "id" TEXT NOT NULL,
    "chave_agente_id" TEXT,
    "agente_nome" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "link" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "eventos_agente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "links_checkout" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "produto_id" TEXT,
    "produto_nome" TEXT NOT NULL,
    "descricao" TEXT,
    "valor" DECIMAL(10,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ABERTO',
    "metodo" TEXT,
    "mp_payment_id" TEXT,
    "lead_id" TEXT,
    "previa_id" TEXT,
    "chave_agente_id" TEXT,
    "agente_nome" TEXT,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "pago_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    "valor_cheio" DECIMAL(10,2),
    "cupom_codigo" TEXT,
    "desconto_cupom" DECIMAL(10,2),
    "permitir_cupom" BOOLEAN NOT NULL DEFAULT true,
    "parcelas_max" INTEGER NOT NULL DEFAULT 12,
    "parcelas_sem_juros" INTEGER NOT NULL DEFAULT 12,
    "desconto_pix" DECIMAL(5,2),
    "valor_pago" DECIMAL(10,2),
    "parcelas_pagas" INTEGER,
    "grupo_id" TEXT,
    "etapa" INTEGER NOT NULL DEFAULT 1,
    "etapas" INTEGER NOT NULL DEFAULT 1,
    "vence_em" TIMESTAMP(3),

    CONSTRAINT "links_checkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cupons_checkout" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "valor" DECIMAL(10,2) NOT NULL,
    "descricao" TEXT,
    "email" TEXT,
    "tipos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "valor_minimo" DECIMAL(10,2),
    "limite_usos" INTEGER,
    "total_usos" INTEGER NOT NULL DEFAULT 0,
    "valido_ate" TIMESTAMP(3),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "chave_agente_id" TEXT,
    "agente_nome" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cupons_checkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills_agente" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "referencias" JSONB NOT NULL DEFAULT '[]',
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "escopo" "EscopoSkill" NOT NULL DEFAULT 'VENDAS',
    "chave_agente_id" TEXT,
    "agente_nome" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "skills_agente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lista_negra" (
    "id" TEXT NOT NULL,
    "termo" TEXT NOT NULL,
    "tipo" "TipoListaNegra" NOT NULL DEFAULT 'PALAVRA',
    "substituicao_sugerida" TEXT,
    "motivo" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "agente_nome" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lista_negra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "posts_cronograma" (
    "id" TEXT NOT NULL,
    "rede" "RedeCronograma" NOT NULL,
    "formato" "FormatoCronograma" NOT NULL DEFAULT 'POST',
    "titulo" TEXT,
    "texto" TEXT NOT NULL,
    "slides_json" JSONB,
    "midias_urls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "StatusCronograma" NOT NULL DEFAULT 'RASCUNHO',
    "agendado_para" TIMESTAMP(3) NOT NULL,
    "enviado_buffer_em" TIMESTAMP(3),
    "publicado_em" TIMESTAMP(3),
    "erro_detalhe" TEXT,
    "buffer_id" TEXT,
    "criado_por_agente_id" TEXT,
    "agente_nome" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "posts_cronograma_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artigos" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "slugTravado" BOOLEAN NOT NULL DEFAULT false,
    "resumo" TEXT NOT NULL,
    "conteudo" TEXT NOT NULL,
    "imagemCapa" TEXT,
    "imagemCapaAlt" TEXT,
    "imagemCapaCreditoAutor" TEXT,
    "imagemCapaCreditoLink" TEXT,
    "categoria" "CategoriaArtigo" NOT NULL,
    "tags" TEXT[],
    "status" "StatusArtigo" NOT NULL DEFAULT 'RASCUNHO',
    "publicadoEm" TIMESTAMP(3),
    "agendadoPara" TIMESTAMP(3),
    "tempoLeitura" INTEGER,
    "autorId" TEXT NOT NULL,
    "visualizacoes" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "artigos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fundador_reservas" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lotes" JSONB NOT NULL,
    "usadaEm" TIMESTAMP(3),

    CONSTRAINT "fundador_reservas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_responses" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origem" TEXT NOT NULL,
    "sessaoId" TEXT,
    "nome" TEXT NOT NULL,
    "respostas" JSONB NOT NULL,
    "resultadoLucroOtimista" DECIMAL(12,2) NOT NULL,
    "resultadoLucroProvavel" DECIMAL(12,2) NOT NULL,
    "converteu" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "quiz_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_templates" (
    "chave" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "assunto" TEXT,
    "titulo" TEXT,
    "mensagem" TEXT,
    "botaoTexto" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_templates_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "trial_emails_enviados" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trial_emails_enviados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_previas" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "tema" "PreviaTema" NOT NULL,
    "placeId" TEXT,
    "dados" JSONB NOT NULL,
    "status" "PreviaStatus" NOT NULL DEFAULT 'RASCUNHO',
    "leadId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_previas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fichas_negocio" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "nome_negocio" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "o_que_vende" TEXT NOT NULL,
    "para_quem" TEXT NOT NULL,
    "objetivo" "ObjetivoNegocio" NOT NULL,
    "objetivo_outro" TEXT,
    "instagram" TEXT,
    "site" TEXT,
    "google" TEXT,
    "youtube" TEXT,
    "linkedin" TEXT,
    "x" TEXT,
    "como_fala" TEXT,
    "nao_quer" TEXT,
    "origem" "OrigemFicha" NOT NULL DEFAULT 'MANUAL',
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fichas_negocio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "execucoes_skill" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "departamento" "Departamento" NOT NULL,
    "chefe" TEXT NOT NULL,
    "repositorio" TEXT,
    "skill" TEXT,
    "tipo" "TipoExecucao" NOT NULL,
    "execucao_pai_id" TEXT,
    "entrada" JSONB NOT NULL,
    "saida" TEXT,
    "titulo" VARCHAR(120),
    "status" "StatusExecucao" NOT NULL DEFAULT 'NA_FILA',
    "erro" TEXT,
    "modelo" TEXT,
    "tokens_entrada" INTEGER NOT NULL DEFAULT 0,
    "tokens_saida" INTEGER NOT NULL DEFAULT 0,
    "custo_micro_usd" INTEGER NOT NULL DEFAULT 0,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iniciada_em" TIMESTAMP(3),
    "concluida_em" TIMESTAMP(3),
    "decisao" "DecisaoExecucao",
    "decidida_em" TIMESTAMP(3),
    "ajuste" TEXT,
    "escolha" TEXT,
    "provedor" "ProvedorIA",

    CONSTRAINT "execucoes_skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entregas_chefe" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "departamento" "Departamento" NOT NULL,
    "chefe" TEXT NOT NULL,
    "execucao_origem_id" TEXT NOT NULL,
    "execucao_id" TEXT,
    "tipo" TEXT NOT NULL,
    "rede" TEXT,
    "titulo" VARCHAR(160) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PRODUZINDO',
    "producao_etapa" TEXT,
    "producao_inicio" TIMESTAMP(3),
    "producao_prazo" TIMESTAMP(3),
    "texto" TEXT,
    "conteudo" JSONB,
    "erro" TEXT,
    "fontes" JSONB NOT NULL DEFAULT '[]',
    "etapa" TEXT NOT NULL DEFAULT 'EM_REVISAO',
    "descricao" VARCHAR(400),
    "programada_para" TIMESTAMP(3),
    "publicada_em" TIMESTAMP(3),
    "vinculo" JSONB,
    "versao_principal_id" TEXT,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entregas_chefe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "versoes_entrega" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "entrega_id" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "descricao" VARCHAR(160) NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'EDICAO',
    "conteudo" JSONB,
    "texto" TEXT,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "versoes_entrega_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comentarios_versao" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "versao_id" TEXT NOT NULL,
    "slide" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "texto" VARCHAR(1000) NOT NULL,
    "autor" VARCHAR(80) NOT NULL,
    "resolvido" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comentarios_versao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chaves_ia" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provedor" "ProvedorIA" NOT NULL,
    "chave_cifrada" TEXT NOT NULL,
    "ultimos4" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "valida_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chaves_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modelos_chefe" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "chefe" TEXT NOT NULL,
    "provedor" "ProvedorIA" NOT NULL,
    "modelo" TEXT NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "modelos_chefe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contas_conectadas" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "rede" "RedeSocial" NOT NULL,
    "token_cifrado" TEXT NOT NULL,
    "refresh_cifrado" TEXT,
    "app_cifrado" TEXT,
    "conta_externa_id" TEXT NOT NULL,
    "nome_exibicao" TEXT NOT NULL,
    "expira_em" TIMESTAMP(3),
    "valida_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contas_conectadas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "identidades_marca" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "estilo" TEXT NOT NULL DEFAULT '',
    "personagem" TEXT NOT NULL DEFAULT '',
    "provedor_imagem" TEXT,
    "referencia_url" TEXT,
    "cor_fundo" TEXT,
    "cor_texto" TEXT,
    "cor_destaque" TEXT,
    "fonte" TEXT,
    "atualizada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "identidades_marca_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imagens_marca" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "prompt" TEXT,
    "provedor" TEXT,
    "entrega_id" TEXT,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "imagens_marca_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "referencias_rede" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "rede" TEXT,
    "link" TEXT,
    "imagem" TEXT,
    "nota" TEXT NOT NULL,
    "criada_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "referencias_rede_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "accounts_email_key" ON "accounts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_dominioCustom_key" ON "accounts"("dominioCustom");

-- CreateIndex
CREATE INDEX "accounts_afiliadoIndicadorId_idx" ON "accounts"("afiliadoIndicadorId");

-- CreateIndex
CREATE INDEX "accounts_excluida_idx" ON "accounts"("excluida");

-- CreateIndex
CREATE INDEX "accounts_desativada_idx" ON "accounts"("desativada");

-- CreateIndex
CREATE INDEX "accounts_isDemo_idx" ON "accounts"("isDemo");

-- CreateIndex
CREATE INDEX "accounts_leadId_idx" ON "accounts"("leadId");

-- CreateIndex
CREATE INDEX "unidades_accountId_idx" ON "unidades"("accountId");

-- CreateIndex
CREATE INDEX "unidades_nicho_idx" ON "unidades"("nicho");

-- CreateIndex
CREATE INDEX "unidades_subdominioId_idx" ON "unidades"("subdominioId");

-- CreateIndex
CREATE UNIQUE INDEX "dominios_custom_dominio_key" ON "dominios_custom"("dominio");

-- CreateIndex
CREATE INDEX "dominios_custom_accountId_idx" ON "dominios_custom"("accountId");

-- CreateIndex
CREATE INDEX "dominios_custom_dominioStatus_idx" ON "dominios_custom"("dominioStatus");

-- CreateIndex
CREATE INDEX "dominio_status_logs_dominioCustomId_criadoEm_idx" ON "dominio_status_logs"("dominioCustomId", "criadoEm");

-- CreateIndex
CREATE INDEX "dominio_unidades_unidadeId_idx" ON "dominio_unidades"("unidadeId");

-- CreateIndex
CREATE UNIQUE INDEX "dominio_unidades_dominioCustomId_unidadeId_key" ON "dominio_unidades"("dominioCustomId", "unidadeId");

-- CreateIndex
CREATE INDEX "faqs_negocio_accountId_idx" ON "faqs_negocio"("accountId");

-- CreateIndex
CREATE INDEX "faqs_negocio_unidadeId_idx" ON "faqs_negocio"("unidadeId");

-- CreateIndex
CREATE INDEX "parametros_fiscais_unidadeId_idx" ON "parametros_fiscais"("unidadeId");

-- CreateIndex
CREATE UNIQUE INDEX "parametros_fiscais_unidadeId_ano_key" ON "parametros_fiscais"("unidadeId", "ano");

-- CreateIndex
CREATE INDEX "tenant_site_config_accountId_idx" ON "tenant_site_config"("accountId");

-- CreateIndex
CREATE INDEX "galeria_nicho_segmento_idx" ON "galeria_nicho"("segmento");

-- CreateIndex
CREATE UNIQUE INDEX "galeria_nicho_segmento_url_key" ON "galeria_nicho"("segmento", "url");

-- CreateIndex
CREATE INDEX "home_secao_imagens_secao_ativa_ordem_idx" ON "home_secao_imagens"("secao", "ativa", "ordem");

-- CreateIndex
CREATE INDEX "horario_config_accountId_idx" ON "horario_config"("accountId");

-- CreateIndex
CREATE INDEX "horarios_funcionamento_accountId_idx" ON "horarios_funcionamento"("accountId");

-- CreateIndex
CREATE INDEX "subscriptions_accountId_idx" ON "subscriptions"("accountId");

-- CreateIndex
CREATE INDEX "subscriptions_planId_idx" ON "subscriptions"("planId");

-- CreateIndex
CREATE INDEX "subscriptions_mpPreapprovalId_idx" ON "subscriptions"("mpPreapprovalId");

-- CreateIndex
CREATE INDEX "subscriptions_proximoPlanoId_idx" ON "subscriptions"("proximoPlanoId");

-- CreateIndex
CREATE INDEX "subscriptions_upgradeParaPlanoId_idx" ON "subscriptions"("upgradeParaPlanoId");

-- CreateIndex
CREATE INDEX "subscriptions_campanha_id_idx" ON "subscriptions"("campanha_id");

-- CreateIndex
CREATE INDEX "subscriptions_cortesiaAte_idx" ON "subscriptions"("cortesiaAte");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_mpIdempotencyKey_key" ON "subscriptions"("mpIdempotencyKey");

-- CreateIndex
CREATE INDEX "cortesias_subscriptionId_criadoEm_idx" ON "cortesias"("subscriptionId", "criadoEm");

-- CreateIndex
CREATE INDEX "cortesias_accountId_criadoEm_idx" ON "cortesias"("accountId", "criadoEm");

-- CreateIndex
CREATE INDEX "cortesias_tipo_criadoEm_idx" ON "cortesias"("tipo", "criadoEm");

-- CreateIndex
CREATE INDEX "cortesias_aplicadoPor_idx" ON "cortesias"("aplicadoPor");

-- CreateIndex
CREATE UNIQUE INDEX "payment_attempts_mpIdempotencyKey_key" ON "payment_attempts"("mpIdempotencyKey");

-- CreateIndex
CREATE INDEX "payment_attempts_subscriptionId_status_idx" ON "payment_attempts"("subscriptionId", "status");

-- CreateIndex
CREATE INDEX "payment_attempts_mpPaymentId_idx" ON "payment_attempts"("mpPaymentId");

-- CreateIndex
CREATE INDEX "payment_attempts_motivo_status_idx" ON "payment_attempts"("motivo", "status");

-- CreateIndex
CREATE INDEX "assinatura_eventos_accountId_criadaEm_idx" ON "assinatura_eventos"("accountId", "criadaEm");

-- CreateIndex
CREATE INDEX "assinatura_eventos_subscriptionId_idx" ON "assinatura_eventos"("subscriptionId");

-- CreateIndex
CREATE INDEX "financial_process_claims_accountId_status_idx" ON "financial_process_claims"("accountId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "financial_process_claims_operationKey_key" ON "financial_process_claims"("operationKey");

-- CreateIndex
CREATE UNIQUE INDEX "webhook_eventos_mp_chaveEvento_key" ON "webhook_eventos_mp"("chaveEvento");

-- CreateIndex
CREATE INDEX "webhook_eventos_mp_status_idx" ON "webhook_eventos_mp"("status");

-- CreateIndex
CREATE INDEX "webhook_eventos_mp_tipo_resourceId_idx" ON "webhook_eventos_mp"("tipo", "resourceId");

-- CreateIndex
CREATE INDEX "webhook_eventos_mp_resourceId_idx" ON "webhook_eventos_mp"("resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_resetToken_key" ON "users"("resetToken");

-- CreateIndex
CREATE INDEX "profissionais_accountId_idx" ON "profissionais"("accountId");

-- CreateIndex
CREATE INDEX "horarios_trabalho_profissionalId_idx" ON "horarios_trabalho"("profissionalId");

-- CreateIndex
CREATE INDEX "bloqueios_agenda_profissionalId_idx" ON "bloqueios_agenda"("profissionalId");

-- CreateIndex
CREATE INDEX "servicos_accountId_idx" ON "servicos"("accountId");

-- CreateIndex
CREATE INDEX "servico_combo_itens_comboServicoId_idx" ON "servico_combo_itens"("comboServicoId");

-- CreateIndex
CREATE INDEX "servico_combo_itens_servicoId_idx" ON "servico_combo_itens"("servicoId");

-- CreateIndex
CREATE UNIQUE INDEX "servico_combo_itens_comboServicoId_servicoId_key" ON "servico_combo_itens"("comboServicoId", "servicoId");

-- CreateIndex
CREATE UNIQUE INDEX "pessoas_globais_cpf_key" ON "pessoas_globais"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "pessoas_globais_telefone_key" ON "pessoas_globais"("telefone");

-- CreateIndex
CREATE INDEX "clientes_accountId_idx" ON "clientes"("accountId");

-- CreateIndex
CREATE INDEX "clientes_pessoaGlobalId_idx" ON "clientes"("pessoaGlobalId");

-- CreateIndex
CREATE INDEX "pets_clienteId_idx" ON "pets"("clienteId");

-- CreateIndex
CREATE INDEX "pets_unidadeId_idx" ON "pets"("unidadeId");

-- CreateIndex
CREATE INDEX "pet_vacinas_petId_idx" ON "pet_vacinas"("petId");

-- CreateIndex
CREATE INDEX "pacotes_sessoes_clienteId_idx" ON "pacotes_sessoes"("clienteId");

-- CreateIndex
CREATE INDEX "pacotes_sessoes_unidadeId_idx" ON "pacotes_sessoes"("unidadeId");

-- CreateIndex
CREATE INDEX "pacotes_sessoes_servicoId_idx" ON "pacotes_sessoes"("servicoId");

-- CreateIndex
CREATE INDEX "pacotes_sessoes_petId_idx" ON "pacotes_sessoes"("petId");

-- CreateIndex
CREATE INDEX "anamnese_templates_accountId_idx" ON "anamnese_templates"("accountId");

-- CreateIndex
CREATE INDEX "anamnese_respostas_clienteId_idx" ON "anamnese_respostas"("clienteId");

-- CreateIndex
CREATE INDEX "anamnese_respostas_unidadeId_idx" ON "anamnese_respostas"("unidadeId");

-- CreateIndex
CREATE INDEX "anamnese_respostas_templateId_idx" ON "anamnese_respostas"("templateId");

-- CreateIndex
CREATE INDEX "termo_templates_accountId_idx" ON "termo_templates"("accountId");

-- CreateIndex
CREATE INDEX "termo_aceites_clienteId_idx" ON "termo_aceites"("clienteId");

-- CreateIndex
CREATE INDEX "termo_aceites_unidadeId_idx" ON "termo_aceites"("unidadeId");

-- CreateIndex
CREATE INDEX "termo_aceites_termoId_idx" ON "termo_aceites"("termoId");

-- CreateIndex
CREATE INDEX "portfolio_itens_accountId_idx" ON "portfolio_itens"("accountId");

-- CreateIndex
CREATE INDEX "portfolio_itens_unidadeId_idx" ON "portfolio_itens"("unidadeId");

-- CreateIndex
CREATE INDEX "portfolio_itens_clienteId_idx" ON "portfolio_itens"("clienteId");

-- CreateIndex
CREATE INDEX "portfolio_itens_publicoOnePage_idx" ON "portfolio_itens"("publicoOnePage");

-- CreateIndex
CREATE INDEX "agendamentos_accountId_idx" ON "agendamentos"("accountId");

-- CreateIndex
CREATE INDEX "agendamentos_clienteId_idx" ON "agendamentos"("clienteId");

-- CreateIndex
CREATE INDEX "agendamentos_profissionalId_idx" ON "agendamentos"("profissionalId");

-- CreateIndex
CREATE INDEX "agendamentos_servicoId_idx" ON "agendamentos"("servicoId");

-- CreateIndex
CREATE INDEX "agendamentos_dataHoraInicio_idx" ON "agendamentos"("dataHoraInicio");

-- CreateIndex
CREATE INDEX "agendamentos_petId_idx" ON "agendamentos"("petId");

-- CreateIndex
CREATE INDEX "agendamento_itens_agendamentoId_idx" ON "agendamento_itens"("agendamentoId");

-- CreateIndex
CREATE INDEX "agendamento_itens_servicoId_idx" ON "agendamento_itens"("servicoId");

-- CreateIndex
CREATE INDEX "agendamento_itens_pacoteSessoesId_idx" ON "agendamento_itens"("pacoteSessoesId");

-- CreateIndex
CREATE INDEX "movimentos_financeiros_accountId_idx" ON "movimentos_financeiros"("accountId");

-- CreateIndex
CREATE INDEX "movimentos_financeiros_agendamentoId_idx" ON "movimentos_financeiros"("agendamentoId");

-- CreateIndex
CREATE INDEX "movimentos_financeiros_profissionalId_idx" ON "movimentos_financeiros"("profissionalId");

-- CreateIndex
CREATE INDEX "movimentos_financeiros_data_idx" ON "movimentos_financeiros"("data");

-- CreateIndex
CREATE INDEX "movimentos_financeiros_recorrenteId_idx" ON "movimentos_financeiros"("recorrenteId");

-- CreateIndex
CREATE UNIQUE INDEX "movimentos_financeiros_accountId_profissionalId_comissaoPer_key" ON "movimentos_financeiros"("accountId", "profissionalId", "comissaoPeriodoInicio", "comissaoPeriodoFim");

-- CreateIndex
CREATE INDEX "contas_recorrentes_accountId_idx" ON "contas_recorrentes"("accountId");

-- CreateIndex
CREATE INDEX "buscas_sem_resultado_negocioId_idx" ON "buscas_sem_resultado"("negocioId");

-- CreateIndex
CREATE INDEX "buscas_sem_resultado_termo_idx" ON "buscas_sem_resultado"("termo");

-- CreateIndex
CREATE INDEX "metas_financeiras_accountId_idx" ON "metas_financeiras"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "metas_financeiras_accountId_mes_ano_key" ON "metas_financeiras"("accountId", "mes", "ano");

-- CreateIndex
CREATE INDEX "metas_caixinha_unidadeId_ativa_idx" ON "metas_caixinha"("unidadeId", "ativa");

-- CreateIndex
CREATE INDEX "metas_separacoes_metaId_idx" ON "metas_separacoes"("metaId");

-- CreateIndex
CREATE INDEX "avaliacoes_accountId_idx" ON "avaliacoes"("accountId");

-- CreateIndex
CREATE INDEX "avaliacoes_clienteId_idx" ON "avaliacoes"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "afiliados_userId_key" ON "afiliados"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "afiliados_email_key" ON "afiliados"("email");

-- CreateIndex
CREATE UNIQUE INDEX "afiliados_codigoIndicacao_key" ON "afiliados"("codigoIndicacao");

-- CreateIndex
CREATE INDEX "afiliados_codigoIndicacao_idx" ON "afiliados"("codigoIndicacao");

-- CreateIndex
CREATE UNIQUE INDEX "cupons_codigo_key" ON "cupons"("codigo");

-- CreateIndex
CREATE INDEX "cupons_afiliadoId_idx" ON "cupons"("afiliadoId");

-- CreateIndex
CREATE INDEX "cupons_codigo_idx" ON "cupons"("codigo");

-- CreateIndex
CREATE INDEX "comissoes_afiliadoId_idx" ON "comissoes"("afiliadoId");

-- CreateIndex
CREATE INDEX "comissoes_accountId_idx" ON "comissoes"("accountId");

-- CreateIndex
CREATE INDEX "comissoes_mesReferencia_anoReferencia_idx" ON "comissoes"("mesReferencia", "anoReferencia");

-- CreateIndex
CREATE INDEX "comissoes_tipoOrigem_origemId_idx" ON "comissoes"("tipoOrigem", "origemId");

-- CreateIndex
CREATE INDEX "saques_afiliadoId_idx" ON "saques"("afiliadoId");

-- CreateIndex
CREATE UNIQUE INDEX "afiliado_indicacoes_account_id_key" ON "afiliado_indicacoes"("account_id");

-- CreateIndex
CREATE INDEX "afiliado_indicacoes_afiliado_id_criado_em_idx" ON "afiliado_indicacoes"("afiliado_id", "criado_em");

-- CreateIndex
CREATE INDEX "afiliado_indicacoes_afiliado_id_sub_idx" ON "afiliado_indicacoes"("afiliado_id", "sub");

-- CreateIndex
CREATE INDEX "afiliado_cliques_afiliado_id_criado_em_idx" ON "afiliado_cliques"("afiliado_id", "criado_em");

-- CreateIndex
CREATE INDEX "afiliado_cliques_afiliado_id_ip_hash_criado_em_idx" ON "afiliado_cliques"("afiliado_id", "ip_hash", "criado_em");

-- CreateIndex
CREATE INDEX "afiliado_links_afiliado_id_criado_em_idx" ON "afiliado_links"("afiliado_id", "criado_em");

-- CreateIndex
CREATE INDEX "afiliado_postbacks_afiliado_id_criado_em_idx" ON "afiliado_postbacks"("afiliado_id", "criado_em");

-- CreateIndex
CREATE INDEX "afiliado_postbacks_status_proxima_em_idx" ON "afiliado_postbacks"("status", "proxima_em");

-- CreateIndex
CREATE INDEX "afiliado_leads_afiliadoId_idx" ON "afiliado_leads"("afiliadoId");

-- CreateIndex
CREATE INDEX "afiliado_materiais_ativo_ordem_idx" ON "afiliado_materiais"("ativo", "ordem");

-- CreateIndex
CREATE INDEX "learning_modules_painel_nicho_ativo_ordem_idx" ON "learning_modules"("painel", "nicho", "ativo", "ordem");

-- CreateIndex
CREATE INDEX "learning_videos_moduloId_ativo_ordem_idx" ON "learning_videos"("moduloId", "ativo", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "learning_progress_userId_videoId_key" ON "learning_progress"("userId", "videoId");

-- CreateIndex
CREATE UNIQUE INDEX "afiliado_missoes_afiliadoId_missao_key" ON "afiliado_missoes"("afiliadoId", "missao");

-- CreateIndex
CREATE UNIQUE INDEX "niveis_comissao_nivel_key" ON "niveis_comissao"("nivel");

-- CreateIndex
CREATE UNIQUE INDEX "profissionais_plataforma_userId_key" ON "profissionais_plataforma"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "profissionais_plataforma_email_key" ON "profissionais_plataforma"("email");

-- CreateIndex
CREATE INDEX "notificacoes_profissional_profissionalId_lida_criadoEm_idx" ON "notificacoes_profissional"("profissionalId", "lida", "criadoEm");

-- CreateIndex
CREATE INDEX "chamados_accountId_idx" ON "chamados"("accountId");

-- CreateIndex
CREATE INDEX "chamados_atendenteId_idx" ON "chamados"("atendenteId");

-- CreateIndex
CREATE INDEX "chamados_status_idx" ON "chamados"("status");

-- CreateIndex
CREATE INDEX "chamados_areaDestino_idx" ON "chamados"("areaDestino");

-- CreateIndex
CREATE INDEX "chamados_areaDestino_status_idx" ON "chamados"("areaDestino", "status");

-- CreateIndex
CREATE INDEX "chamado_mensagens_chamadoId_idx" ON "chamado_mensagens"("chamadoId");

-- CreateIndex
CREATE INDEX "ia_logs_tipo_idx" ON "ia_logs"("tipo");

-- CreateIndex
CREATE INDEX "ia_logs_accountId_idx" ON "ia_logs"("accountId");

-- CreateIndex
CREATE INDEX "ia_logs_criadoEm_idx" ON "ia_logs"("criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerificationCode_email_tipo_key" ON "EmailVerificationCode"("email", "tipo");

-- CreateIndex
CREATE INDEX "produto_categorias_accountId_idx" ON "produto_categorias"("accountId");

-- CreateIndex
CREATE INDEX "produto_categorias_unidadeId_idx" ON "produto_categorias"("unidadeId");

-- CreateIndex
CREATE INDEX "produtos_accountId_idx" ON "produtos"("accountId");

-- CreateIndex
CREATE INDEX "produtos_unidadeId_idx" ON "produtos"("unidadeId");

-- CreateIndex
CREATE INDEX "produtos_categoriaId_idx" ON "produtos"("categoriaId");

-- CreateIndex
CREATE INDEX "produto_variacoes_produtoId_idx" ON "produto_variacoes"("produtoId");

-- CreateIndex
CREATE INDEX "venda_produtos_accountId_idx" ON "venda_produtos"("accountId");

-- CreateIndex
CREATE INDEX "venda_produtos_produtoId_idx" ON "venda_produtos"("produtoId");

-- CreateIndex
CREATE INDEX "venda_produtos_agendamentoId_idx" ON "venda_produtos"("agendamentoId");

-- CreateIndex
CREATE INDEX "reserva_produtos_accountId_idx" ON "reserva_produtos"("accountId");

-- CreateIndex
CREATE INDEX "reserva_produtos_produtoId_idx" ON "reserva_produtos"("produtoId");

-- CreateIndex
CREATE INDEX "movimentacoes_estoque_accountId_idx" ON "movimentacoes_estoque"("accountId");

-- CreateIndex
CREATE INDEX "movimentacoes_estoque_produtoId_idx" ON "movimentacoes_estoque"("produtoId");

-- CreateIndex
CREATE INDEX "planos_accountId_idx" ON "planos"("accountId");

-- CreateIndex
CREATE INDEX "planos_unidadeId_idx" ON "planos"("unidadeId");

-- CreateIndex
CREATE UNIQUE INDEX "plano_servicos_planoId_servicoId_key" ON "plano_servicos"("planoId", "servicoId");

-- CreateIndex
CREATE INDEX "plano_assinaturas_accountId_idx" ON "plano_assinaturas"("accountId");

-- CreateIndex
CREATE INDEX "plano_assinaturas_unidadeId_idx" ON "plano_assinaturas"("unidadeId");

-- CreateIndex
CREATE INDEX "plano_assinaturas_planoId_idx" ON "plano_assinaturas"("planoId");

-- CreateIndex
CREATE INDEX "plano_assinaturas_clienteId_idx" ON "plano_assinaturas"("clienteId");

-- CreateIndex
CREATE INDEX "plano_usos_assinaturaId_idx" ON "plano_usos"("assinaturaId");

-- CreateIndex
CREATE INDEX "account_pacotes_accountId_idx" ON "account_pacotes"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "account_pacotes_accountId_pacoteId_key" ON "account_pacotes"("accountId", "pacoteId");

-- CreateIndex
CREATE INDEX "campanhas_status_inicioEm_fimEm_idx" ON "campanhas"("status", "inicioEm", "fimEm");

-- CreateIndex
CREATE INDEX "campanha_alvos_campanhaId_idx" ON "campanha_alvos"("campanhaId");

-- CreateIndex
CREATE INDEX "campanha_alvos_tipoAlvo_alvoId_idx" ON "campanha_alvos"("tipoAlvo", "alvoId");

-- CreateIndex
CREATE INDEX "campanha_eventos_campanhaId_criadaEm_idx" ON "campanha_eventos"("campanhaId", "criadaEm");

-- CreateIndex
CREATE UNIQUE INDEX "subdominios_slug_key" ON "subdominios"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "subdominios_previa_id_key" ON "subdominios"("previa_id");

-- CreateIndex
CREATE INDEX "subdominios_accountId_idx" ON "subdominios"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "ferramentas_slug_key" ON "ferramentas"("slug");

-- CreateIndex
CREATE INDEX "ferramenta_versoes_ferramentaId_idx" ON "ferramenta_versoes"("ferramentaId");

-- CreateIndex
CREATE INDEX "compras_ferramenta_accountId_idx" ON "compras_ferramenta"("accountId");

-- CreateIndex
CREATE INDEX "compras_ferramenta_ferramentaId_idx" ON "compras_ferramenta"("ferramentaId");

-- CreateIndex
CREATE INDEX "compras_ferramenta_mpPaymentId_idx" ON "compras_ferramenta"("mpPaymentId");

-- CreateIndex
CREATE INDEX "compras_ferramenta_status_idx" ON "compras_ferramenta"("status");

-- CreateIndex
CREATE INDEX "avaliacoes_ferramenta_ferramentaId_idx" ON "avaliacoes_ferramenta"("ferramentaId");

-- CreateIndex
CREATE INDEX "avaliacoes_ferramenta_accountId_idx" ON "avaliacoes_ferramenta"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "avaliacoes_ferramenta_ferramentaId_accountId_key" ON "avaliacoes_ferramenta"("ferramentaId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "servicos_plataforma_slug_key" ON "servicos_plataforma"("slug");

-- CreateIndex
CREATE INDEX "contratos_servico_accountId_idx" ON "contratos_servico"("accountId");

-- CreateIndex
CREATE INDEX "contratos_servico_servicoId_idx" ON "contratos_servico"("servicoId");

-- CreateIndex
CREATE INDEX "contratos_servico_status_idx" ON "contratos_servico"("status");

-- CreateIndex
CREATE INDEX "contratos_servico_mpPaymentId_idx" ON "contratos_servico"("mpPaymentId");

-- CreateIndex
CREATE INDEX "contratos_servico_mpPreapprovalId_idx" ON "contratos_servico"("mpPreapprovalId");

-- CreateIndex
CREATE UNIQUE INDEX "leads_servico_linkCheckoutId_key" ON "leads_servico"("linkCheckoutId");

-- CreateIndex
CREATE INDEX "leads_servico_servicoId_idx" ON "leads_servico"("servicoId");

-- CreateIndex
CREATE INDEX "leads_servico_accountId_idx" ON "leads_servico"("accountId");

-- CreateIndex
CREATE INDEX "leads_servico_status_idx" ON "leads_servico"("status");

-- CreateIndex
CREATE INDEX "leads_servico_criadoEm_idx" ON "leads_servico"("criadoEm");

-- CreateIndex
CREATE INDEX "notas_fiscais_accountId_criadoEm_idx" ON "notas_fiscais"("accountId", "criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "notas_fiscais_transacaoTipo_transacaoId_key" ON "notas_fiscais"("transacaoTipo", "transacaoId");

-- CreateIndex
CREATE INDEX "acesso_admin_logs_adminId_encerradoEm_idx" ON "acesso_admin_logs"("adminId", "encerradoEm");

-- CreateIndex
CREATE INDEX "acesso_admin_logs_accountId_idx" ON "acesso_admin_logs"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "admin_notificacoes_chave_key" ON "admin_notificacoes"("chave");

-- CreateIndex
CREATE INDEX "admin_notificacoes_criadaEm_idx" ON "admin_notificacoes"("criadaEm");

-- CreateIndex
CREATE INDEX "admin_notificacoes_lida_idx" ON "admin_notificacoes"("lida");

-- CreateIndex
CREATE INDEX "leads_contato_criadoEm_idx" ON "leads_contato"("criadoEm");

-- CreateIndex
CREATE INDEX "leads_contato_whatsapp_idx" ON "leads_contato"("whatsapp");

-- CreateIndex
CREATE INDEX "leads_contato_placeId_idx" ON "leads_contato"("placeId");

-- CreateIndex
CREATE INDEX "leads_contato_etapa_idx" ON "leads_contato"("etapa");

-- CreateIndex
CREATE INDEX "leads_contato_whatsappJid_idx" ON "leads_contato"("whatsappJid");

-- CreateIndex
CREATE INDEX "gastos_prospeccao_em_idx" ON "gastos_prospeccao"("em");

-- CreateIndex
CREATE INDEX "gastos_prospeccao_agente_nome_em_idx" ON "gastos_prospeccao"("agente_nome", "em");

-- CreateIndex
CREATE UNIQUE INDEX "prospeccao_eventos_seq_key" ON "prospeccao_eventos"("seq");

-- CreateIndex
CREATE UNIQUE INDEX "prospeccao_eventos_wa_id_key" ON "prospeccao_eventos"("wa_id");

-- CreateIndex
CREATE INDEX "prospeccao_eventos_lead_id_criado_em_idx" ON "prospeccao_eventos"("lead_id", "criado_em");

-- CreateIndex
CREATE INDEX "prospeccao_eventos_criado_em_idx" ON "prospeccao_eventos"("criado_em");

-- CreateIndex
CREATE INDEX "prospeccao_eventos_por_agente_criado_em_idx" ON "prospeccao_eventos"("por_agente", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "chaves_agente_hash_chave_key" ON "chaves_agente"("hash_chave");

-- CreateIndex
CREATE UNIQUE INDEX "chaves_conta_hash_chave_key" ON "chaves_conta"("hash_chave");

-- CreateIndex
CREATE INDEX "chaves_conta_account_id_idx" ON "chaves_conta"("account_id");

-- CreateIndex
CREATE INDEX "eventos_agente_criado_em_idx" ON "eventos_agente"("criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "links_checkout_token_key" ON "links_checkout"("token");

-- CreateIndex
CREATE INDEX "links_checkout_grupo_id_idx" ON "links_checkout"("grupo_id");

-- CreateIndex
CREATE INDEX "links_checkout_email_idx" ON "links_checkout"("email");

-- CreateIndex
CREATE INDEX "links_checkout_mp_payment_id_idx" ON "links_checkout"("mp_payment_id");

-- CreateIndex
CREATE INDEX "links_checkout_previa_id_idx" ON "links_checkout"("previa_id");

-- CreateIndex
CREATE INDEX "links_checkout_status_criado_em_idx" ON "links_checkout"("status", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "cupons_checkout_codigo_key" ON "cupons_checkout"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "skills_agente_slug_key" ON "skills_agente"("slug");

-- CreateIndex
CREATE INDEX "lista_negra_ativo_idx" ON "lista_negra"("ativo");

-- CreateIndex
CREATE UNIQUE INDEX "lista_negra_tipo_termo_key" ON "lista_negra"("tipo", "termo");

-- CreateIndex
CREATE INDEX "posts_cronograma_status_agendado_para_idx" ON "posts_cronograma"("status", "agendado_para");

-- CreateIndex
CREATE INDEX "posts_cronograma_agendado_para_idx" ON "posts_cronograma"("agendado_para");

-- CreateIndex
CREATE UNIQUE INDEX "artigos_slug_key" ON "artigos"("slug");

-- CreateIndex
CREATE INDEX "artigos_status_publicadoEm_idx" ON "artigos"("status", "publicadoEm");

-- CreateIndex
CREATE INDEX "artigos_categoria_idx" ON "artigos"("categoria");

-- CreateIndex
CREATE INDEX "artigos_slug_idx" ON "artigos"("slug");

-- CreateIndex
CREATE INDEX "fundador_reservas_createdAt_idx" ON "fundador_reservas"("createdAt");

-- CreateIndex
CREATE INDEX "quiz_responses_origem_idx" ON "quiz_responses"("origem");

-- CreateIndex
CREATE INDEX "quiz_responses_sessaoId_idx" ON "quiz_responses"("sessaoId");

-- CreateIndex
CREATE UNIQUE INDEX "trial_emails_enviados_accountId_chave_key" ON "trial_emails_enviados"("accountId", "chave");

-- CreateIndex
CREATE UNIQUE INDEX "site_previas_slug_key" ON "site_previas"("slug");

-- CreateIndex
CREATE INDEX "site_previas_status_criadoEm_idx" ON "site_previas"("status", "criadoEm");

-- CreateIndex
CREATE INDEX "site_previas_leadId_idx" ON "site_previas"("leadId");

-- CreateIndex
CREATE UNIQUE INDEX "fichas_negocio_account_id_key" ON "fichas_negocio"("account_id");

-- CreateIndex
CREATE INDEX "execucoes_skill_account_id_departamento_criada_em_idx" ON "execucoes_skill"("account_id", "departamento", "criada_em");

-- CreateIndex
CREATE INDEX "execucoes_skill_status_criada_em_idx" ON "execucoes_skill"("status", "criada_em");

-- CreateIndex
CREATE UNIQUE INDEX "entregas_chefe_execucao_origem_id_key" ON "entregas_chefe"("execucao_origem_id");

-- CreateIndex
CREATE INDEX "entregas_chefe_account_id_departamento_criada_em_idx" ON "entregas_chefe"("account_id", "departamento", "criada_em");

-- CreateIndex
CREATE INDEX "entregas_chefe_account_id_programada_para_idx" ON "entregas_chefe"("account_id", "programada_para");

-- CreateIndex
CREATE INDEX "entregas_chefe_status_producao_prazo_idx" ON "entregas_chefe"("status", "producao_prazo");

-- CreateIndex
CREATE INDEX "versoes_entrega_account_id_entrega_id_idx" ON "versoes_entrega"("account_id", "entrega_id");

-- CreateIndex
CREATE UNIQUE INDEX "versoes_entrega_entrega_id_numero_key" ON "versoes_entrega"("entrega_id", "numero");

-- CreateIndex
CREATE INDEX "comentarios_versao_account_id_versao_id_idx" ON "comentarios_versao"("account_id", "versao_id");

-- CreateIndex
CREATE UNIQUE INDEX "chaves_ia_account_id_provedor_key" ON "chaves_ia"("account_id", "provedor");

-- CreateIndex
CREATE UNIQUE INDEX "modelos_chefe_account_id_chefe_key" ON "modelos_chefe"("account_id", "chefe");

-- CreateIndex
CREATE INDEX "contas_conectadas_rede_expira_em_idx" ON "contas_conectadas"("rede", "expira_em");

-- CreateIndex
CREATE UNIQUE INDEX "contas_conectadas_account_id_rede_key" ON "contas_conectadas"("account_id", "rede");

-- CreateIndex
CREATE UNIQUE INDEX "identidades_marca_account_id_key" ON "identidades_marca"("account_id");

-- CreateIndex
CREATE INDEX "imagens_marca_account_id_criada_em_idx" ON "imagens_marca"("account_id", "criada_em");

-- CreateIndex
CREATE INDEX "imagens_marca_account_id_entrega_id_idx" ON "imagens_marca"("account_id", "entrega_id");

-- CreateIndex
CREATE INDEX "referencias_rede_account_id_criada_em_idx" ON "referencias_rede"("account_id", "criada_em");

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads_contato"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_afiliadoIndicadorId_fkey" FOREIGN KEY ("afiliadoIndicadorId") REFERENCES "afiliados"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidades" ADD CONSTRAINT "unidades_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidades" ADD CONSTRAINT "unidades_subdominioId_fkey" FOREIGN KEY ("subdominioId") REFERENCES "subdominios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dominios_custom" ADD CONSTRAINT "dominios_custom_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dominio_status_logs" ADD CONSTRAINT "dominio_status_logs_dominioCustomId_fkey" FOREIGN KEY ("dominioCustomId") REFERENCES "dominios_custom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dominio_unidades" ADD CONSTRAINT "dominio_unidades_dominioCustomId_fkey" FOREIGN KEY ("dominioCustomId") REFERENCES "dominios_custom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dominio_unidades" ADD CONSTRAINT "dominio_unidades_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs_negocio" ADD CONSTRAINT "faqs_negocio_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faqs_negocio" ADD CONSTRAINT "faqs_negocio_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parametros_fiscais" ADD CONSTRAINT "parametros_fiscais_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_site_config" ADD CONSTRAINT "tenant_site_config_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_site_config" ADD CONSTRAINT "tenant_site_config_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_config" ADD CONSTRAINT "horario_config_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horario_config" ADD CONSTRAINT "horario_config_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_funcionamento" ADD CONSTRAINT "horarios_funcionamento_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_funcionamento" ADD CONSTRAINT "horarios_funcionamento_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_planId_fkey" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_proximoPlanoId_fkey" FOREIGN KEY ("proximoPlanoId") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_upgradeParaPlanoId_fkey" FOREIGN KEY ("upgradeParaPlanoId") REFERENCES "plans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cortesias" ADD CONSTRAINT "cortesias_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cortesias" ADD CONSTRAINT "cortesias_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assinatura_eventos" ADD CONSTRAINT "assinatura_eventos_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assinatura_eventos" ADD CONSTRAINT "assinatura_eventos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "financial_process_claims" ADD CONSTRAINT "financial_process_claims_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissionais" ADD CONSTRAINT "profissionais_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "horarios_trabalho" ADD CONSTRAINT "horarios_trabalho_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bloqueios_agenda" ADD CONSTRAINT "bloqueios_agenda_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_combo_itens" ADD CONSTRAINT "servico_combo_itens_comboServicoId_fkey" FOREIGN KEY ("comboServicoId") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "servico_combo_itens" ADD CONSTRAINT "servico_combo_itens_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_pessoaGlobalId_fkey" FOREIGN KEY ("pessoaGlobalId") REFERENCES "pessoas_globais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pets" ADD CONSTRAINT "pets_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pets" ADD CONSTRAINT "pets_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pet_vacinas" ADD CONSTRAINT "pet_vacinas_petId_fkey" FOREIGN KEY ("petId") REFERENCES "pets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pacotes_sessoes" ADD CONSTRAINT "pacotes_sessoes_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pacotes_sessoes" ADD CONSTRAINT "pacotes_sessoes_petId_fkey" FOREIGN KEY ("petId") REFERENCES "pets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pacotes_sessoes" ADD CONSTRAINT "pacotes_sessoes_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pacotes_sessoes" ADD CONSTRAINT "pacotes_sessoes_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anamnese_templates" ADD CONSTRAINT "anamnese_templates_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anamnese_respostas" ADD CONSTRAINT "anamnese_respostas_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "anamnese_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anamnese_respostas" ADD CONSTRAINT "anamnese_respostas_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anamnese_respostas" ADD CONSTRAINT "anamnese_respostas_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anamnese_respostas" ADD CONSTRAINT "anamnese_respostas_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termo_templates" ADD CONSTRAINT "termo_templates_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termo_aceites" ADD CONSTRAINT "termo_aceites_termoId_fkey" FOREIGN KEY ("termoId") REFERENCES "termo_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termo_aceites" ADD CONSTRAINT "termo_aceites_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termo_aceites" ADD CONSTRAINT "termo_aceites_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "termo_aceites" ADD CONSTRAINT "termo_aceites_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_atendimentoId_fkey" FOREIGN KEY ("atendimentoId") REFERENCES "agendamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_itens" ADD CONSTRAINT "portfolio_itens_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_petId_fkey" FOREIGN KEY ("petId") REFERENCES "pets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento_itens" ADD CONSTRAINT "agendamento_itens_agendamentoId_fkey" FOREIGN KEY ("agendamentoId") REFERENCES "agendamentos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento_itens" ADD CONSTRAINT "agendamento_itens_planoAssinaturaId_fkey" FOREIGN KEY ("planoAssinaturaId") REFERENCES "plano_assinaturas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento_itens" ADD CONSTRAINT "agendamento_itens_pacoteSessoesId_fkey" FOREIGN KEY ("pacoteSessoesId") REFERENCES "pacotes_sessoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento_itens" ADD CONSTRAINT "agendamento_itens_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_financeiros" ADD CONSTRAINT "movimentos_financeiros_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_financeiros" ADD CONSTRAINT "movimentos_financeiros_agendamentoId_fkey" FOREIGN KEY ("agendamentoId") REFERENCES "agendamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_financeiros" ADD CONSTRAINT "movimentos_financeiros_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_financeiros" ADD CONSTRAINT "movimentos_financeiros_recorrenteId_fkey" FOREIGN KEY ("recorrenteId") REFERENCES "contas_recorrentes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentos_financeiros" ADD CONSTRAINT "movimentos_financeiros_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contas_recorrentes" ADD CONSTRAINT "contas_recorrentes_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contas_recorrentes" ADD CONSTRAINT "contas_recorrentes_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buscas_sem_resultado" ADD CONSTRAINT "buscas_sem_resultado_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metas_financeiras" ADD CONSTRAINT "metas_financeiras_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metas_financeiras" ADD CONSTRAINT "metas_financeiras_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metas_caixinha" ADD CONSTRAINT "metas_caixinha_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metas_separacoes" ADD CONSTRAINT "metas_separacoes_metaId_fkey" FOREIGN KEY ("metaId") REFERENCES "metas_caixinha"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes" ADD CONSTRAINT "avaliacoes_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliados" ADD CONSTRAINT "afiliados_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissoes" ADD CONSTRAINT "comissoes_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comissoes" ADD CONSTRAINT "comissoes_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saques" ADD CONSTRAINT "saques_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_indicacoes" ADD CONSTRAINT "afiliado_indicacoes_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_indicacoes" ADD CONSTRAINT "afiliado_indicacoes_afiliado_id_fkey" FOREIGN KEY ("afiliado_id") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_cliques" ADD CONSTRAINT "afiliado_cliques_afiliado_id_fkey" FOREIGN KEY ("afiliado_id") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_links" ADD CONSTRAINT "afiliado_links_afiliado_id_fkey" FOREIGN KEY ("afiliado_id") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_postbacks" ADD CONSTRAINT "afiliado_postbacks_afiliado_id_fkey" FOREIGN KEY ("afiliado_id") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_leads" ADD CONSTRAINT "afiliado_leads_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_videos" ADD CONSTRAINT "learning_videos_moduloId_fkey" FOREIGN KEY ("moduloId") REFERENCES "learning_modules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_progress" ADD CONSTRAINT "learning_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_progress" ADD CONSTRAINT "learning_progress_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "learning_videos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "afiliado_missoes" ADD CONSTRAINT "afiliado_missoes_afiliadoId_fkey" FOREIGN KEY ("afiliadoId") REFERENCES "afiliados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissionais_plataforma" ADD CONSTRAINT "profissionais_plataforma_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacoes_profissional" ADD CONSTRAINT "notificacoes_profissional_profissionalId_fkey" FOREIGN KEY ("profissionalId") REFERENCES "profissionais_plataforma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_atendenteId_fkey" FOREIGN KEY ("atendenteId") REFERENCES "profissionais_plataforma"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_mensagens" ADD CONSTRAINT "chamado_mensagens_atendenteId_fkey" FOREIGN KEY ("atendenteId") REFERENCES "profissionais_plataforma"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chamado_mensagens" ADD CONSTRAINT "chamado_mensagens_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "chamados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produto_categorias" ADD CONSTRAINT "produto_categorias_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produto_categorias" ADD CONSTRAINT "produto_categorias_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "produto_categorias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "produto_variacoes" ADD CONSTRAINT "produto_variacoes_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produtos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda_produtos" ADD CONSTRAINT "venda_produtos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda_produtos" ADD CONSTRAINT "venda_produtos_agendamentoId_fkey" FOREIGN KEY ("agendamentoId") REFERENCES "agendamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venda_produtos" ADD CONSTRAINT "venda_produtos_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva_produtos" ADD CONSTRAINT "reserva_produtos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva_produtos" ADD CONSTRAINT "reserva_produtos_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produtos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimentacoes_estoque" ADD CONSTRAINT "movimentacoes_estoque_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "produtos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planos" ADD CONSTRAINT "planos_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planos" ADD CONSTRAINT "planos_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_servicos" ADD CONSTRAINT "plano_servicos_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "planos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_servicos" ADD CONSTRAINT "plano_servicos_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_assinaturas" ADD CONSTRAINT "plano_assinaturas_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_assinaturas" ADD CONSTRAINT "plano_assinaturas_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "clientes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_assinaturas" ADD CONSTRAINT "plano_assinaturas_planoId_fkey" FOREIGN KEY ("planoId") REFERENCES "planos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_assinaturas" ADD CONSTRAINT "plano_assinaturas_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "unidades"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_usos" ADD CONSTRAINT "plano_usos_agendamentoId_fkey" FOREIGN KEY ("agendamentoId") REFERENCES "agendamentos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plano_usos" ADD CONSTRAINT "plano_usos_assinaturaId_fkey" FOREIGN KEY ("assinaturaId") REFERENCES "plano_assinaturas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_pacotes" ADD CONSTRAINT "account_pacotes_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_pacotes" ADD CONSTRAINT "account_pacotes_pacoteId_fkey" FOREIGN KEY ("pacoteId") REFERENCES "pacotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campanha_alvos" ADD CONSTRAINT "campanha_alvos_campanhaId_fkey" FOREIGN KEY ("campanhaId") REFERENCES "campanhas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campanha_eventos" ADD CONSTRAINT "campanha_eventos_campanhaId_fkey" FOREIGN KEY ("campanhaId") REFERENCES "campanhas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subdominios" ADD CONSTRAINT "subdominios_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subdominios" ADD CONSTRAINT "subdominios_previa_id_fkey" FOREIGN KEY ("previa_id") REFERENCES "site_previas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ferramenta_versoes" ADD CONSTRAINT "ferramenta_versoes_ferramentaId_fkey" FOREIGN KEY ("ferramentaId") REFERENCES "ferramentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras_ferramenta" ADD CONSTRAINT "compras_ferramenta_ferramentaId_fkey" FOREIGN KEY ("ferramentaId") REFERENCES "ferramentas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras_ferramenta" ADD CONSTRAINT "compras_ferramenta_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_ferramenta" ADD CONSTRAINT "avaliacoes_ferramenta_ferramentaId_fkey" FOREIGN KEY ("ferramentaId") REFERENCES "ferramentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avaliacoes_ferramenta" ADD CONSTRAINT "avaliacoes_ferramenta_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos_servico" ADD CONSTRAINT "contratos_servico_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos_plataforma"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contratos_servico" ADD CONSTRAINT "contratos_servico_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads_servico" ADD CONSTRAINT "leads_servico_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "servicos_plataforma"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads_servico" ADD CONSTRAINT "leads_servico_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads_servico" ADD CONSTRAINT "leads_servico_linkCheckoutId_fkey" FOREIGN KEY ("linkCheckoutId") REFERENCES "links_checkout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notas_fiscais" ADD CONSTRAINT "notas_fiscais_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos_prospeccao" ADD CONSTRAINT "gastos_prospeccao_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos_prospeccao" ADD CONSTRAINT "gastos_prospeccao_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads_contato"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospeccao_eventos" ADD CONSTRAINT "prospeccao_eventos_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads_contato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prospeccao_eventos" ADD CONSTRAINT "prospeccao_eventos_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chaves_conta" ADD CONSTRAINT "chaves_conta_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_agente" ADD CONSTRAINT "eventos_agente_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "links_checkout" ADD CONSTRAINT "links_checkout_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cupons_checkout" ADD CONSTRAINT "cupons_checkout_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skills_agente" ADD CONSTRAINT "skills_agente_chave_agente_id_fkey" FOREIGN KEY ("chave_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "posts_cronograma" ADD CONSTRAINT "posts_cronograma_criado_por_agente_id_fkey" FOREIGN KEY ("criado_por_agente_id") REFERENCES "chaves_agente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artigos" ADD CONSTRAINT "artigos_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trial_emails_enviados" ADD CONSTRAINT "trial_emails_enviados_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_previas" ADD CONSTRAINT "site_previas_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "leads_contato"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fichas_negocio" ADD CONSTRAINT "fichas_negocio_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "execucoes_skill" ADD CONSTRAINT "execucoes_skill_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "execucoes_skill" ADD CONSTRAINT "execucoes_skill_execucao_pai_id_fkey" FOREIGN KEY ("execucao_pai_id") REFERENCES "execucoes_skill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "entregas_chefe" ADD CONSTRAINT "entregas_chefe_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "versoes_entrega" ADD CONSTRAINT "versoes_entrega_entrega_id_fkey" FOREIGN KEY ("entrega_id") REFERENCES "entregas_chefe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comentarios_versao" ADD CONSTRAINT "comentarios_versao_versao_id_fkey" FOREIGN KEY ("versao_id") REFERENCES "versoes_entrega"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chaves_ia" ADD CONSTRAINT "chaves_ia_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modelos_chefe" ADD CONSTRAINT "modelos_chefe_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contas_conectadas" ADD CONSTRAINT "contas_conectadas_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Índices parciais, que o schema do Prisma não descreve.
CREATE UNIQUE INDEX "financial_process_claims_one_open_per_account"
ON "financial_process_claims"("accountId") WHERE "status" = 'ABERTO';

CREATE UNIQUE INDEX "payment_attempts_one_open_pix_per_subscription"
ON "payment_attempts"("subscriptionId") WHERE "status" = 'PENDENTE' AND "metodoPagamento" = 'PIX';

-- Recursos desligados em Admin > Recursos do site (lida com SQL direto; fora do schema do Prisma).
CREATE TABLE "recursos_desligados" ("id" TEXT PRIMARY KEY);
