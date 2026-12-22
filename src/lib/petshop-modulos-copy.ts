import {
  isNichoPetshop,
  isSubSegmentoPetshop,
  type SubSegmentoPetshopValue,
} from "@/lib/nicho";

export type PetshopWelcomeCopy = {
  titulo: string;
  subtitulo: string;
  cta: string;
};

type PetshopModulo =
  | "painel"
  | "agenda"
  | "atendimentos"
  | "profissionais"
  | "tutores"
  | "pets"
  | "servicos"
  | "planos"
  | "produtos"
  | "catalogo"
  | "avaliacoes"
  | "financeiro"
  | "relatorios"
  | "storefront";

const COPY_UNIVERSAL: Record<
  Exclude<PetshopModulo, "agenda" | "atendimentos" | "planos">,
  PetshopWelcomeCopy
> = {
  painel: {
    titulo: "Seu petshop começa aqui",
    subtitulo:
      "Cadastre seus serviços, profissionais e tutores — o sistema transforma tudo em inteligência pro seu negócio.",
    cta: "Começar a configurar",
  },
  profissionais: {
    titulo: "Cada profissional cadastrado fortalece sua operação",
    subtitulo:
      "Nome, especialidade e comissão — o sistema organiza a agenda e calcula tudo automaticamente.",
    cta: "Cadastrar primeiro profissional",
  },
  // Alias novo pra manter em linha com a renomeação Profissionais → Equipe.
  // Mantemos a chave "profissionais" acima pra compatibilidade com quem já usa.
  tutores: {
    titulo: "Cada tutor que passar por aqui vira parte da história do seu petshop",
    subtitulo:
      "Nome, telefone e pets — cada cadastro organiza a agenda, alimenta insights e garante continuidade no cuidado.",
    cta: "Cadastrar primeiro tutor",
  },
  pets: {
    titulo: "Cada pet cadastrado é um cuidado a mais que você oferece",
    subtitulo:
      "Nome, raça, porte, vacinas — o histórico completo do pet garante atendimento seguro e personalizado.",
    cta: "Cadastrar primeiro pet",
  },
  servicos: {
    titulo: "Seus serviços são a vitrine do seu petshop",
    subtitulo:
      "Cadastre o que você oferece com preço e duração — aparece na agenda, no site e nos relatórios.",
    cta: "Cadastrar primeiro serviço",
  },
  catalogo: {
    titulo: "Monte o catálogo do seu petshop",
    subtitulo:
      "Serviços, pacotes e produtos — tudo que você oferece num lugar só.",
    cta: "Cadastrar primeiro serviço",
  },
  produtos: {
    titulo: "Cada produto vendido é receita extra pro seu petshop",
    subtitulo:
      "Cadastre seus produtos com preço e estoque — o sistema registra a venda e alimenta o financeiro.",
    cta: "Cadastrar primeiro produto",
  },
  avaliacoes: {
    titulo: "Cada avaliação que chegar aqui conta a história real do seu petshop",
    subtitulo:
      "Nota, comentário e resposta pública — cada avaliação fortalece sua reputação na página e prepara insights sobre satisfação.",
    cta: "Cadastrar primeira avaliação",
  },
  financeiro: {
    titulo: "Seu financeiro ganha vida com o primeiro atendimento",
    subtitulo:
      "Receitas, comissões e movimentações aparecem aqui automaticamente conforme você opera.",
    cta: "Realizar primeiro atendimento",
  },
  relatorios: {
    titulo: "Seus relatórios nascem da sua operação",
    subtitulo:
      "Com atendimentos e vendas registrados, o sistema monta seus relatórios automaticamente.",
    cta: "Ir pro dashboard",
  },
  storefront: {
    titulo: "Sua página pública é a vitrine online do seu petshop",
    subtitulo:
      "Escolha o tema, personalize cores e conteúdo — seus tutores agendam direto pelo site.",
    cta: "Personalizar página",
  },
};

const COPY_AGENDA: Record<SubSegmentoPetshopValue, PetshopWelcomeCopy> = {
  BANHO_TOSA: {
    titulo: "Cada banho no horário certo conta a história do seu petshop",
    subtitulo: "Cadastre profissionais e serviços pra liberar sua agenda",
    cta: "Cadastrar primeiro serviço",
  },
  TOSADOR_AUTONOMO: {
    titulo: "Cada banho no horário certo conta a história do seu petshop",
    subtitulo: "Cadastre profissionais e serviços pra liberar sua agenda",
    cta: "Cadastrar primeiro serviço",
  },
  DOG_WALKER: {
    titulo: "Cada passeio organizado é um tutor que confia",
    subtitulo: "Cadastre seus passeios e horários — o sistema monta sua agenda de rotas",
    cta: "Cadastrar primeiro passeio",
  },
  HOTEL_CRECHE: {
    titulo: "Cada reserva é um pet seguro e um tutor tranquilo",
    subtitulo: "Configure suas vagas e o sistema organiza seu quadro de reservas",
    cta: "Configurar vagas",
  },
};

const COPY_ATENDIMENTOS: Record<SubSegmentoPetshopValue, PetshopWelcomeCopy> = {
  BANHO_TOSA: {
    titulo: "Cada pet atendido aqui vira parte do histórico do seu petshop",
    subtitulo:
      "Com a agenda ativa, os atendimentos do dia aparecem aqui automaticamente",
    cta: "Ir pra agenda",
  },
  TOSADOR_AUTONOMO: {
    titulo: "Cada pet atendido aqui vira parte do histórico do seu petshop",
    subtitulo:
      "Com a agenda ativa, os atendimentos do dia aparecem aqui automaticamente",
    cta: "Ir pra agenda",
  },
  DOG_WALKER: {
    titulo: "Cada passeio registrado aqui mostra seu compromisso com os tutores",
    subtitulo:
      "Com passeios agendados, eles aparecem aqui pra você controlar saída e entrega",
    cta: "Ir pra agenda",
  },
  HOTEL_CRECHE: {
    titulo: "Cada estadia registrada aqui é confiança acumulada",
    subtitulo:
      "Com reservas ativas, check-ins e check-outs aparecem aqui automaticamente",
    cta: "Ir pra reservas",
  },
};

const COPY_PLANOS: Record<SubSegmentoPetshopValue, PetshopWelcomeCopy> = {
  BANHO_TOSA: {
    titulo: "Pacotes de banho fidelizam seus tutores",
    subtitulo:
      "Crie pacotes com sessões incluídas — o sistema desconta automaticamente a cada uso.",
    cta: "Criar primeiro pacote",
  },
  DOG_WALKER: {
    titulo: "Pacotes de passeio garantem recorrência",
    subtitulo:
      "Crie pacotes com sessões incluídas — o sistema desconta automaticamente a cada uso.",
    cta: "Criar primeiro pacote",
  },
  HOTEL_CRECHE: {
    titulo: "Pacotes de diárias facilitam pra quem viaja sempre",
    subtitulo:
      "Crie pacotes com diárias incluídas — o sistema desconta automaticamente a cada uso.",
    cta: "Criar primeiro pacote",
  },
  TOSADOR_AUTONOMO: {
    titulo: "Pacotes de tosa fidelizam seus clientes",
    subtitulo:
      "Crie pacotes com sessões incluídas — o sistema desconta automaticamente a cada uso.",
    cta: "Criar primeiro pacote",
  },
};

function subOuBanho(
  subSegmento?: string | null,
): SubSegmentoPetshopValue {
  return isSubSegmentoPetshop(subSegmento) ? subSegmento : "BANHO_TOSA";
}

export function copyWelcomePetshop(
  modulo: PetshopModulo,
  subSegmento?: string | null,
): PetshopWelcomeCopy {
  if (modulo === "agenda") return COPY_AGENDA[subOuBanho(subSegmento)];
  if (modulo === "atendimentos") return COPY_ATENDIMENTOS[subOuBanho(subSegmento)];
  if (modulo === "planos") return COPY_PLANOS[subOuBanho(subSegmento)];
  return COPY_UNIVERSAL[modulo];
}

export function usarCopyPetshop(
  nicho?: string | null,
): boolean {
  return isNichoPetshop(nicho);
}
