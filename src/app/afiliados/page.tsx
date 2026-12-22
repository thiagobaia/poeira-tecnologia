import { AfiliadoCadastroRapido } from "@/components/afiliados/afiliado-cadastro-rapido";
import { AFILIADO_REF_DIAS } from "@/lib/afiliado-ref";
import { CalculadoraAfiliado } from "@/components/afiliados/calculadora-afiliado";
import {
  CardPessoa,
  CtaFaixa,
  FaixaFoto,
  Faq,
  HeroPublico,
  PaginaPublica,
  Secao,
  type FotoPublica,
} from "@/components/publico/pagina-publica";
import { formatarMoeda } from "@/lib/format";
import { getPlatformConfig } from "@/lib/platform-config";
import { prisma } from "@/lib/prisma";
import { resolverPrecoVigente } from "@/lib/resolver-preco-vigente";
import { metadataPublica, schemaMigalhas, urlAbsoluta, type ItemFaq } from "@/lib/seo";
import { Clock, Store, Ticket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Estática com ISR: níveis, saque mínimo e preço do plano vêm do banco.
export const revalidate = 3600;

const CAMINHO = "/afiliados";
const TITULO = "Programa de afiliados Poeira Tecnologia: comissão recorrente";
const DESCRICAO =
  "Indique a Poeira Tecnologia para barbearias, pet shops e estéticas e ganhe comissão todo mês enquanto o cliente continuar ativo. Cadastro grátis em 30 segundos.";

export const metadata: Metadata = metadataPublica({
  titulo: TITULO,
  descricao: DESCRICAO,
  caminho: CAMINHO,
  arte: { eyebrow: "Programa de afiliados", titulo: "Indique negócios locais. Ganhe todo mês." },
  palavrasChave: [
    "programa de afiliados",
    "afiliado saas",
    "comissão recorrente",
    "renda extra indicação",
    "afiliado Poeira Tecnologia",
  ],
});

const FOTO = "/publico/fotos";

const FOTOS_HERO: FotoPublica[] = [
  { src: `${FOTO}/afiliados/criadora.webp`, alt: "Criadora de conteúdo gravando um vídeo com o celular", legenda: "Criadora de conteúdo" },
  { src: `${FOTO}/afiliados/consultor.webp`, alt: "Consultora mostrando um tablet para a dona de uma floricultura", legenda: "Consultora" },
  { src: `${FOTO}/afiliados/dona.webp`, alt: "Dona de negócio sorrindo na porta da loja com a placa de aberto", legenda: "Cliente Poeira Tecnologia" },
  { src: `${FOTO}/afiliados/comissao.webp`, alt: "Homem sorrindo enquanto olha o celular", legenda: "Comissão no Pix" },
];

const PUBLICOS = [
  {
    foto: { src: `${FOTO}/afiliados/consultor.webp`, alt: "Consultora mostrando um tablet para a dona de uma floricultura" },
    tag: "Consultores e contadores",
    titulo: "Seu cliente organiza. Você ganha junto.",
    texto: "Quem pede ajuda com agenda e financeiro já é meio caminho de uma assinatura.",
  },
  {
    foto: { src: `${FOTO}/afiliados/criadora.webp`, alt: "Criadora de conteúdo gravando com o celular" },
    tag: "Criadores de conteúdo",
    titulo: "Seu público vira renda que se repete.",
    texto: "Fala com barbeiros, tosadores ou esteticistas? Um link na bio paga todo mês.",
  },
  {
    foto: { src: `${FOTO}/sobre/agencia.webp`, alt: "Equipe de agência trabalhando junta num escritório" },
    tag: "Agências e freelancers",
    titulo: "Some uma receita fixa aos seus projetos.",
    texto: "Atende negócio local com site ou tráfego? Indique o sistema e receba enquanto ele usar.",
  },
  {
    foto: { src: `${FOTO}/afiliados/dona.webp`, alt: "Dona de negócio sorrindo na porta da loja" },
    tag: "Quem já usa a Poeira Tecnologia",
    titulo: "Indique o vizinho e ganhe com isso.",
    texto: "Conhece outro dono que ainda anota horário no caderno? Mostre o que você usa.",
  },
];

/** Validade do cookie de indicação (ver proxy.ts: plataforma_ref, 60 dias). */
const DIAS_COOKIE = AFILIADO_REF_DIAS;

async function planoReferencia() {
  const plano =
    (await prisma.plan.findFirst({
      where: { destaque: true, ativo: true, oculto: false },
      orderBy: { preco: "desc" },
    })) ??
    (await prisma.plan.findFirst({
      where: { ativo: true, oculto: false, preco: { gt: 0 } },
      orderBy: { preco: "desc" },
    }));
  if (!plano) return null;
  const vigente = await resolverPrecoVigente("PLANO", plano);
  return { nome: plano.nome, preco: vigente.precoFinal };
}

export default async function AfiliadosPage() {
  const [platform, niveisDb, plano] = await Promise.all([
    getPlatformConfig(),
    prisma.nivelComissao.findMany({ orderBy: { nivel: "asc" } }),
    planoReferencia().catch(() => null),
  ]);
  const niveis = niveisDb.map((n) => ({
    nome: n.nome,
    percentual: Number(n.percentual),
    clientesMinimos: n.clientesMinimos,
  }));
  const pctInicial = niveis[0]?.percentual ?? null;
  const pctMaximo = niveis.length ? Math.max(...niveis.map((n) => n.percentual)) : null;
  const saqueMinimo = formatarMoeda(platform.valorMinimoSaque);
  const { diasTrial, descontoMaximoCupom } = platform;

  const faq: ItemFaq[] = [
    {
      pergunta: "Quanto eu ganho?",
      resposta:
        pctInicial != null && pctMaximo != null
          ? `Você começa com ${pctInicial}% do valor que cada negócio indicado paga, todo mês, enquanto ele continuar cliente. Conforme você junta mais clientes ativos, o percentual sobe até ${pctMaximo}%.`
          : "Você ganha um percentual do valor que cada negócio indicado paga, todo mês, enquanto ele continuar cliente.",
    },
    {
      pergunta: "Quando e como eu recebo?",
      resposta: `As comissões aparecem no seu painel. Quando o saldo disponível passa de ${saqueMinimo}, você pede o saque e recebe no Pix.`,
    },
    {
      pergunta: "E se a pessoa não assinar na hora?",
      resposta: `Seu link guarda a indicação por ${DIAS_COOKIE} dias no navegador dela. Ela pode testar os ${diasTrial} dias grátis e assinar depois: a comissão continua sendo sua.`,
    },
    {
      pergunta: "Preciso ser cliente da Poeira Tecnologia?",
      resposta:
        "Não. Qualquer pessoa pode ser afiliada, de graça. Se você já tem conta na Poeira Tecnologia, ativa o programa na mesma conta, sem criar outra.",
    },
    {
      pergunta: "Posso indicar ferramentas e serviços também?",
      resposta:
        "Pode. O percentual do seu nível vale pra tudo: no sistema, todo mês; nas ferramentas, em cada venda; nos serviços, em cada contrato.",
    },
    {
      pergunta: "O que não é permitido?",
      resposta:
        "Spam, anúncio enganoso e indicar a própria conta (ou contas suas). Essas práticas encerram a participação, como dizem os Termos de Uso.",
    },
  ];

  const schemas = [
    schemaMigalhas([{ nome: "Afiliados", caminho: CAMINHO }]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: TITULO,
      description: DESCRICAO,
      url: urlAbsoluta(CAMINHO),
      inLanguage: "pt-BR",
    },
  ];

  return (
    <PaginaPublica schemas={schemas} tema="verde">
      <HeroPublico
        migalhas={[{ nome: "Afiliados", caminho: CAMINHO }]}
        eyebrow="Programa de afiliados Poeira Tecnologia"
        titulo={
          <>
            Indique negócios do seu bairro.{" "}
            <span className="pp-destaque">Receba todo mês.</span>
          </>
        }
        sub="Cada barbearia, pet shop ou estética que assinar pelo seu link vira comissão no seu Pix, todo mês, enquanto continuar cliente. Você não vende nada: só apresenta."
        fotos={FOTOS_HERO}
        aside={<AfiliadoCadastroRapido />}
      >
        <ul className="pp-checks pp-garantias">
          {pctMaximo != null ? (
            <li>
              <strong>Até {pctMaximo}%</strong> recorrente
            </li>
          ) : null}
          <li>
            <strong>Saque no Pix</strong> a partir de {saqueMinimo}
          </li>
          <li>
            Indicação guardada <strong>{DIAS_COOKIE} dias</strong>
          </li>
          <li>
            <strong>Grátis</strong>, sem meta
          </li>
        </ul>
      </HeroPublico>

      <Secao
        id="facil"
        eyebrow="Por que o seu link converte"
        titulo="Você não precisa convencer ninguém. O teste grátis convence."
        intro="Quem recebe o seu link não arrisca um centavo pra experimentar. É por isso que indicação vira assinatura."
      >
        <ul className="pp-grade pp-grade--3">
          <li className="pp-card pp-recurso">
            <span className="pp-icone">
              <Clock aria-hidden size={28} />
            </span>
            <h3 className="pp-card__titulo">{diasTrial} dias grátis, sem cartão</h3>
            <p className="pp-card__texto">
              O dono testa tudo antes de pagar. Sem pedir cartão, ninguém tem medo de clicar no seu link.
            </p>
          </li>
          <li className="pp-card pp-recurso">
            <span className="pp-icone">
              <Ticket aria-hidden size={28} />
            </span>
            <h3 className="pp-card__titulo">Cupom com o seu nome</h3>
            <p className="pp-card__texto">
              Crie cupons de até {descontoMaximoCupom}% de desconto. O cupom também marca a indicação como sua.
            </p>
          </li>
          <li className="pp-card pp-recurso">
            <span className="pp-icone">
              <Store aria-hidden size={28} />
            </span>
            <h3 className="pp-card__titulo">Cliente em cada esquina</h3>
            <p className="pp-card__texto">
              Barbearia, pet shop, salão, esmalteria, clínica de estética. Conte quantos tem só na sua rua.
            </p>
          </li>
        </ul>
      </Secao>

      <FaixaFoto
        foto={{ src: "/publico/fotos/afiliados/consultor-larga.webp", alt: "Duas mulheres olhando juntas um tablet no balcão de uma floricultura" }}
        eyebrow="O jeito mais natural de indicar"
        titulo="Você mostra no celular. Ela cria a conta ali mesmo. A comissão é sua."
        texto="Em minutos o negócio indicado já tem site, agenda online e comissão funcionando. Você continua recebendo enquanto ele usar."
      />

      {plano && niveis.length > 0 ? (
        <Secao
          id="simulador"
          tom="quente"
          eyebrow="Simulador"
          titulo="Quanto o seu link pode render?"
          intro="Arraste e veja. A comissão se repete todo mês, e o percentual sobe conforme você junta clientes ativos."
        >
          <CalculadoraAfiliado niveis={niveis} plano={plano} />
        </Secao>
      ) : null}

      <Secao id="como-funciona" eyebrow="Como funciona" titulo="Do link ao Pix em quatro passos.">
        <ol className="pp-passos" style={{ ["--passos" as string]: 4 }}>
          <li className="pp-passo">
            <h3 className="pp-h3">Crie seu link</h3>
            <p className="pp-muted">Nome, e-mail e um código. Leva 30 segundos.</p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">Compartilhe</h3>
            <p className="pp-muted">No WhatsApp, no Instagram, no balcão ou com o seu cupom.</p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">O negócio testa</h3>
            <p className="pp-muted">{diasTrial} dias grátis. Quando assina, a indicação fica com você.</p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">Você recebe</h3>
            <p className="pp-muted">Todo mês, enquanto ele for cliente. Saque direto no Pix.</p>
          </li>
        </ol>
      </Secao>

      {niveis.length > 0 ? (
        <Secao
          id="niveis"
          tom="tinta"
          eyebrow="Níveis de comissão"
          titulo="Quanto mais clientes ativos, maior o seu percentual."
          intro="O percentual do seu nível vale pro sistema (todo mês), pras ferramentas (por venda) e pros serviços (por contrato)."
        >
          <ol className="pp-niveis" style={{ ["--niveis" as string]: niveis.length }}>
            {niveis.map((n) => (
              <li key={n.nome} className="pp-nivel">
                <p style={{ fontFamily: "var(--f-display)", fontWeight: 700 }}>{n.nome}</p>
                <p className="pp-nivel__pct">{n.percentual.toLocaleString("pt-BR")}%</p>
                <p style={{ color: "var(--on-dark-2)", fontSize: "0.9375rem" }}>
                  {n.clientesMinimos <= 1 ? "A partir do 1º cliente" : `${n.clientesMinimos}+ clientes ativos`}
                </p>
              </li>
            ))}
          </ol>
        </Secao>
      ) : null}

      <Secao
        id="pra-quem"
        eyebrow="Pra quem é"
        titulo="Feito pra quem já conversa com dono de negócio."
        intro="Se o seu dia tem conversa com barbeiro, tosador, cabeleireira ou esteticista, você já tem a lista de indicação pronta."
      >
        <ul className="pp-grade pp-grade--4">
          {PUBLICOS.map((p) => (
            <CardPessoa key={p.tag} {...p} />
          ))}
        </ul>
      </Secao>

      <Secao id="perguntas" tom="quente" eyebrow="Perguntas frequentes" titulo="Tudo sobre o programa">
        <Faq itens={faq} />
      </Secao>

      <CtaFaixa
        titulo="Seu link pode estar rodando em 30 segundos."
        texto="Grátis, sem meta e sem mensalidade. A única coisa que muda na sua vida é o Pix no fim do mês."
      >
        <Link href="#pp-hero-titulo" className="pp-btn pp-btn--grande">
          Quero meu link de afiliado
        </Link>
        <Link href="/termos-de-uso#afiliados" className="pp-btn pp-btn--fantasma pp-btn--grande">
          Ler as regras do programa
        </Link>
      </CtaFaixa>
    </PaginaPublica>
  );
}
