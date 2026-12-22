import { ServicoOrcamento } from "@/components/servicos/servico-orcamento";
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
import { prisma } from "@/lib/prisma";
import { contatoWhatsappPlataforma } from "@/lib/servicos-plataforma";
import { metadataPublica, schemaMigalhas, urlAbsoluta, type ItemFaq } from "@/lib/seo";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { Metadata } from "next";
import Link from "next/link";

// Estática com ISR: o admin revalida ao salvar um serviço.
export const revalidate = 300;

const CAMINHO = "/servicos";
const TITULO = "Desenvolvimento sob medida: sistema, site e app | Poeira Tecnologia";
const DESCRICAO =
  "A equipe que construiu a Poeira Tecnologia desenvolve o seu sistema, site ou aplicativo. Orçamento grátis, escopo e prazo fechados antes de começar.";

export const metadata: Metadata = metadataPublica({
  titulo: TITULO,
  descricao: DESCRICAO,
  caminho: CAMINHO,
  arte: { eyebrow: "Serviços sob medida", titulo: "Seu sistema, site ou app. Feito por quem fez a Poeira Tecnologia." },
  palavrasChave: [
    "desenvolvimento de sistemas sob medida",
    "criação de site",
    "desenvolvimento de aplicativo",
    "landing page",
    "software sob demanda",
  ],
});

const FOTO = "/publico/fotos";

const FOTOS_HERO: FotoPublica[] = [
  { src: `${FOTO}/servicos/reuniao.webp`, alt: "Reunião com cliente na frente do notebook", legenda: "Escopo com você" },
  { src: `${FOTO}/servicos/dev.webp`, alt: "Desenvolvedor sorrindo e apontando o código no monitor", legenda: "Desenvolvimento" },
  { src: `${FOTO}/servicos/design.webp`, alt: "Designers escolhendo cores e telas no notebook", legenda: "Design" },
  { src: `${FOTO}/servicos/equipe.webp`, alt: "Equipe planejando um projeto em volta da mesa", legenda: "Planejamento" },
];

const PUBLICOS = [
  {
    foto: { src: `${FOTO}/afiliados/dona.webp`, alt: "Dona de negócio na porta da loja" },
    tag: "Negócio local",
    titulo: "Site, loja ou app com a sua marca",
    texto: "Quando o pronto não cobre o seu jeito de vender, a gente faz do seu jeito.",
  },
  {
    foto: { src: `${FOTO}/servicos/reuniao.webp`, alt: "Reunião com cliente na frente do notebook" },
    tag: "Empresas",
    titulo: "Sistema interno que a equipe usa de verdade",
    texto: "Planilha que virou gargalo, processo no papel, dois sistemas que não conversam.",
  },
  {
    foto: { src: `${FOTO}/servicos/design.webp`, alt: "Designers revisando telas no notebook" },
    tag: "Agências",
    titulo: "O time técnico pro projeto do seu cliente",
    texto: "Você cuida da relação e da marca. A gente entrega a parte de código no prazo combinado.",
  },
  {
    foto: { src: `${FOTO}/servicos/dev.webp`, alt: "Desenvolvedor mostrando o código no monitor" },
    tag: "Startups e produtos",
    titulo: "Do protótipo ao produto no ar",
    texto: "A mesma equipe que mantém a Poeira Tecnologia rodando, cobrando e escalando todo dia.",
  },
];

const FAQ: ItemFaq[] = [
  {
    pergunta: "Quanto custa um projeto?",
    resposta:
      "Depende do tamanho. Por isso não tem preço na vitrine: você conta o que precisa, a gente devolve uma proposta com o que entra, o prazo e o valor. O orçamento não custa nada.",
  },
  {
    pergunta: "Quanto tempo leva?",
    resposta:
      "O prazo vem escrito na proposta, antes de começar. Uma landing page sai bem mais rápido que um sistema completo, e a gente diz isso logo na primeira conversa.",
  },
  {
    pergunta: "Como é o pagamento?",
    resposta:
      "Pelo Mercado Pago. O projeto pode ser avulso (paga pela entrega) ou mensal (quando inclui manutenção ou evolução contínua).",
  },
  {
    pergunta: "Preciso entender de tecnologia?",
    resposta:
      "Não. Você explica o problema do jeito que fala com um cliente. A parte técnica é com a gente.",
  },
];

export default async function ServicosPage() {
  const servicos = await prisma.servicoPlataforma.findMany({
    where: { ativo: true },
    orderBy: [{ destaque: "desc" }, { ordem: "asc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      slug: true,
      descricaoCurta: true,
      icone: true,
      imagemCapa: true,
      destaque: true,
    },
  });
  const whatsapp = contatoWhatsappPlataforma();
  const linkWhats = whatsapp
    ? buildWhatsAppLink(whatsapp, "Olá! Vi a página de Serviços da Poeira Tecnologia e quero um orçamento.")
    : null;

  const schemas = [
    schemaMigalhas([{ nome: "Serviços", caminho: CAMINHO }]),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: TITULO,
      description: DESCRICAO,
      url: urlAbsoluta(CAMINHO),
      inLanguage: "pt-BR",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: servicos.map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: urlAbsoluta(`/servicos/${s.slug}`),
          name: s.nome,
        })),
      },
    },
  ];

  return (
    <PaginaPublica schemas={schemas} tema="azul">
      <HeroPublico
        migalhas={[{ nome: "Serviços", caminho: CAMINHO }]}
        eyebrow="Serviços sob medida"
        titulo={
          <>
            Seu sistema, site ou app.{" "}
            <span className="pp-destaque">Feito por quem fez a Poeira Tecnologia.</span>
          </>
        }
        sub="Você explica o problema do seu jeito. A gente devolve, por escrito, o que entra, o prazo e o valor. Só depois do seu ok alguém escreve uma linha de código."
        fotos={FOTOS_HERO}
      >
        <div className="pp-acoes">
          <Link href="#orcamento" className="pp-btn pp-btn--grande">
            Pedir orçamento grátis
          </Link>
          {linkWhats ? (
            <a
              href={linkWhats}
              target="_blank"
              rel="noopener noreferrer"
              className="pp-btn pp-btn--fantasma pp-btn--grande"
            >
              Falar no WhatsApp
            </a>
          ) : null}
        </div>
        <ul className="pp-checks pp-garantias">
          <li>
            Orçamento <strong>sem custo</strong>
          </li>
          <li>
            Escopo e prazo <strong>antes de pagar</strong>
          </li>
          <li>
            Projeto <strong>avulso ou mensal</strong>
          </li>
        </ul>
      </HeroPublico>

      <Secao
        id="orcamento"
        tom="tinta"
        eyebrow="Orçamento grátis"
        titulo="Conte o que você precisa. A gente responde com caminho, prazo e valor."
        intro="Leva dois minutos e não precisa criar conta. Se ainda não sabe qual serviço, deixe em branco: a gente ajuda a decidir."
        estreita
      >
        <ServicoOrcamento servicos={servicos.map((s) => ({ id: s.id, nome: s.nome }))} />
        {servicos.length > 0 ? (
          <nav aria-label="Serviços" style={{ marginTop: 32, display: "grid", gap: 12, justifyItems: "center" }}>
            <p style={{ color: "var(--on-dark-2)", fontSize: "0.9375rem" }}>
              Quer ver o que entra em cada um?
            </p>
            <ul className="pp-chips pp-chips--escuro" style={{ flexWrap: "wrap", justifyContent: "center" }}>
              {servicos.map((s) => (
                <li key={s.id}>
                  <Link href={`/servicos/${s.slug}`} className="pp-chip">
                    {s.nome}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </Secao>

      <Secao
        id="pra-quem"
        eyebrow="Pra quem a gente constrói"
        titulo="Do negócio do bairro à empresa com várias equipes."
        intro="Cada projeto começa entendendo como o seu negócio ganha dinheiro. A tecnologia vem depois."
      >
        <ul className="pp-grade pp-grade--4">
          {PUBLICOS.map((p) => (
            <CardPessoa key={p.tag} {...p} />
          ))}
        </ul>
      </Secao>

      <FaixaFoto
        foto={{ src: `${FOTO}/servicos/equipe-larga.webp`, alt: "Equipe reunida em volta da mesa planejando um projeto" }}
        eyebrow="Sem surpresa no meio do caminho"
        titulo="Você sabe o que vai receber antes de pagar."
        texto="O que entra, o que não entra, quanto custa e quando fica pronto. Tudo por escrito, aprovado por você."
      />

      <Secao id="como-funciona" tom="quente" eyebrow="Como funciona" titulo="Quatro passos, nenhuma surpresa.">
        <ol className="pp-passos" style={{ ["--passos" as string]: 4 }}>
          <li className="pp-passo">
            <h3 className="pp-h3">Você conta</h3>
            <p className="pp-muted">
              Pelo formulário ou WhatsApp, do seu jeito. Sem documento técnico.
            </p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">A gente propõe</h3>
            <p className="pp-muted">
              O que entra, o que não entra, prazo e valor. Por escrito.
            </p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">Você aprova</h3>
            <p className="pp-muted">
              Só depois do seu ok o projeto começa. Pagamento pelo Mercado Pago.
            </p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">A gente entrega</h3>
            <p className="pp-muted">
              Com o mesmo cuidado de produto que você vê na Poeira Tecnologia.
            </p>
          </li>
        </ol>
      </Secao>

      <Secao id="perguntas" eyebrow="Perguntas frequentes" titulo="Antes de pedir o orçamento">
        <Faq itens={FAQ} />
      </Secao>

      <CtaFaixa
        titulo="Tem um projeto parado na cabeça?"
        texto="Conta em poucas linhas. A resposta vem com o caminho, o prazo e o valor."
      >
        <Link href="#orcamento" className="pp-btn pp-btn--grande">
          Pedir orçamento grátis
        </Link>
        {linkWhats ? (
          <a href={linkWhats} target="_blank" rel="noopener noreferrer" className="pp-btn pp-btn--fantasma pp-btn--grande">
            Falar no WhatsApp
          </a>
        ) : null}
      </CtaFaixa>
    </PaginaPublica>
  );
}
