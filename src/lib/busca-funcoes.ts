/**
 * Busca do painel: acha FUNÇÕES pelo jeito que o dono fala ("aluguel",
 * "a que horas abre", "porcentagem do barbeiro"), não só clientes.
 */

export type FuncaoBusca = {
  id: string;
  titulo: string;
  descricao: string;
  /** Subcaminho do painel. */
  href: string;
  palavras: string[];
};

export const FUNCOES_BUSCA: FuncaoBusca[] = [
  {
    id: "contas-fixas",
    titulo: "Contas fixas",
    descricao: "Aluguel, água, luz, internet: cadastre uma vez, volta todo mês",
    href: "/configuracoes?tab=custa",
    palavras: ["aluguel", "agua", "luz", "energia", "internet", "conta", "contas", "boleto", "despesa fixa", "custo fixo", "manter"],
  },
  {
    id: "despesa",
    titulo: "Lançar despesa",
    descricao: "Um gasto avulso do dia",
    href: "/financeiro",
    palavras: ["despesa", "gasto", "gastei", "paguei", "compra", "saida"],
  },
  {
    id: "horario",
    titulo: "Quando eu atendo",
    descricao: "Dias e horas em que o negócio abre",
    href: "/configuracoes?tab=atendo",
    palavras: ["horario", "hora", "abre", "abrir", "fecha", "fechar", "funcionamento", "expediente", "intervalo", "almoco"],
  },
  {
    id: "folgas",
    titulo: "Folgas e feriados",
    descricao: "Fechar um ou mais dias inteiros",
    href: "/configuracoes?tab=atendo",
    palavras: ["folga", "feriado", "fechado", "ferias", "nao vou abrir", "dia livre", "fechar dia"],
  },
  {
    id: "comissoes",
    titulo: "Comissões",
    descricao: "Quanto cada profissional ganha",
    href: "/configuracoes?tab=custa",
    palavras: ["comissao", "porcentagem", "percentual", "barbeiro", "repasse", "pagar equipe", "parte do profissional"],
  },
  {
    id: "servicos",
    titulo: "Serviços e preços",
    descricao: "Preço, duração e foto de cada serviço",
    href: "/catalogo?tab=servicos",
    palavras: ["preco", "valor", "corte", "servico", "servicos", "banho", "tosa", "sobrancelha", "quanto cobro", "tabela"],
  },
  {
    id: "plano",
    titulo: "Meu plano",
    descricao: "Plano da Poeira Tecnologia, pagamento e assinatura",
    href: "/configuracoes?tab=conta",
    palavras: ["plano", "assinar", "assinatura", "pagar plataforma", "mensalidade", "cartao", "teste gratis", "mudar plano"],
  },
  {
    id: "metas",
    titulo: "Metas",
    descricao: "Juntar dinheiro pra comprar algo ou bater o mês",
    href: "/metas",
    palavras: ["meta", "metas", "juntar", "guardar", "economizar", "objetivo", "comprar", "cadeira", "caixinha"],
  },
  {
    id: "sobrou",
    titulo: "Quanto sobrou no mês",
    descricao: "Receita menos comissões e contas",
    href: "/financeiro",
    palavras: ["sobrou", "lucro", "ganhei", "quanto fiz", "financeiro", "caixa", "faturamento", "receita"],
  },
  {
    id: "agenda",
    titulo: "Agenda",
    descricao: "Marcar, remarcar e cancelar horários",
    href: "/agenda",
    palavras: ["agenda", "agendar", "marcar", "remarcar", "cancelar", "horarios marcados"],
  },
  {
    id: "equipe",
    titulo: "Equipe",
    descricao: "Profissionais, foto e horário de cada um",
    href: "/profissionais",
    palavras: ["equipe", "profissional", "funcionario", "contratar", "barbeiro novo"],
  },
  {
    id: "site",
    titulo: "Meu site",
    descricao: "Fotos, cores e o que aparece pro cliente",
    href: "/meu-site",
    palavras: ["site", "pagina", "foto", "capa", "cores", "tema"],
  },
  {
    id: "link",
    titulo: "Link e QR code",
    descricao: "Divulgar no Instagram e WhatsApp",
    href: "/divulgar",
    palavras: ["link", "qr", "instagram", "divulgar", "bio", "story"],
  },
  {
    id: "whatsapp",
    titulo: "WhatsApp",
    descricao: "Conectar e mensagens automáticas",
    href: "/configuracoes?tab=acha",
    palavras: ["whatsapp", "zap", "mensagem", "aviso", "lembrete"],
  },
  {
    id: "clube",
    titulo: "Clube",
    descricao: "Assinatura mensal dos clientes",
    href: "/clube",
    palavras: ["clube", "assinante", "mensal do cliente", "plano do cliente", "pacote"],
  },
  {
    id: "produtos",
    titulo: "Produtos",
    descricao: "Estoque e venda no balcão",
    href: "/catalogo?tab=produtos",
    palavras: ["produto", "estoque", "pomada", "shampoo", "vender produto"],
  },
];

export function normalizarBusca(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const PALAVRAS_VAZIAS = new Set([
  "de", "do", "da", "dos", "das", "o", "a", "os", "as", "e", "em", "no", "na", "um", "uma",
  "que", "pra", "para", "por", "meu", "minha", "quero", "como", "onde", "ver", "mudar", "fazer",
]);

/** Funções que combinam com o texto (título, descrição ou sinônimo). */
export function buscarFuncoes(texto: string, limite = 6): FuncaoBusca[] {
  const q = normalizarBusca(texto);
  if (q.length < 2) return [];
  const termos = q.split(" ").filter((t) => t.length >= 2 && !PALAVRAS_VAZIAS.has(t));
  if (termos.length === 0) return [];
  const pontuadas = FUNCOES_BUSCA.map((f) => {
    const alvo = [f.titulo, f.descricao, ...f.palavras].map(normalizarBusca);
    let pontos = 0;
    for (const termo of termos) {
      if (f.palavras.some((p) => normalizarBusca(p) === termo)) pontos += 3;
      else if (alvo.some((a) => a.includes(termo))) pontos += 1;
    }
    if (alvo.some((a) => a.includes(q))) pontos += 2;
    return { f, pontos };
  }).filter((x) => x.pontos > 0);
  // Só o que chega perto do melhor resultado (evita lista de tudo um pouco).
  const melhor = Math.max(0, ...pontuadas.map((x) => x.pontos));
  return pontuadas
    .filter((x) => x.pontos >= Math.max(1, melhor - 2))
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, limite)
    .map((x) => x.f);
}

/** Pares de letras: "comisao" ainda parece "comissao". */
function bigramas(palavra: string): string[] {
  const p = ` ${palavra} `;
  const out: string[] = [];
  for (let i = 0; i < p.length - 1; i++) out.push(p.slice(i, i + 2));
  return out;
}

function parecido(a: string, b: string): number {
  const ba = bigramas(a);
  const bb = bigramas(b);
  if (ba.length === 0 || bb.length === 0) return 0;
  const resto = [...bb];
  let comuns = 0;
  for (const g of ba) {
    const i = resto.indexOf(g);
    if (i >= 0) {
      comuns += 1;
      resto.splice(i, 1);
    }
  }
  return (2 * comuns) / (ba.length + bb.length);
}

/** Sem resultado: os módulos mais parecidos com o que foi digitado ("Talvez:"). */
export function funcoesProximas(texto: string, limite = 3): FuncaoBusca[] {
  const q = normalizarBusca(texto);
  const termos = q.split(" ").filter((t) => t.length >= 2 && !PALAVRAS_VAZIAS.has(t));
  if (termos.length === 0) return FUNCOES_BUSCA.slice(0, limite);
  return FUNCOES_BUSCA.map((f) => {
    const palavras = [f.titulo, f.descricao, ...f.palavras]
      .flatMap((a) => normalizarBusca(a).split(" "))
      .filter((p) => p.length >= 2);
    const pontos = termos.reduce(
      (soma, t) => soma + Math.max(0, ...palavras.map((p) => parecido(t, p))),
      0,
    );
    return { f, pontos };
  })
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, limite)
    .map((x) => x.f);
}
