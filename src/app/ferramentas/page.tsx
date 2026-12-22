import { CardFerramenta } from "@/components/ferramentas/card-ferramenta";
import { VitrineFerramentas } from "@/components/ferramentas/vitrine-ferramentas";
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
import {
  metadataPublica,
  schemaMigalhas,
  urlAbsoluta,
  type ItemFaq,
} from "@/lib/seo";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

// Estática com ISR: o admin revalida ao salvar uma ferramenta.
export const revalidate = 300;

const CAMINHO = "/ferramentas";
const TITULO = "Ferramentas digitais prontas: pague uma vez | Poeira Tecnologia";
const DESCRICAO =
  "Aplicativos, templates e materiais prontos pra usar hoje no seu negócio. Pagamento único, código-fonte, atualizações incluídas e documentação aberta antes da compra.";

export const metadata: Metadata = metadataPublica({
  titulo: TITULO,
  descricao: DESCRICAO,
  caminho: CAMINHO,
  arte: { eyebrow: "Ferramentas", titulo: "Pronto pra usar hoje. Pague uma vez." },
  palavrasChave: [
    "ferramentas digitais",
    "templates prontos",
    "aplicativo pronto",
    "código-fonte",
    "produtos digitais para negócios",
  ],
});

const FOTO = "/publico/fotos";

const FOTOS_HERO: FotoPublica[] = [
  { src: `${FOTO}/ferramentas/cafe.webp`, alt: "Equipe de uma cafeteria usando o notebook na mesa", legenda: "Cafeteria" },
  { src: `${FOTO}/ferramentas/codigo.webp`, alt: "Desenvolvedores programando no escritório", legenda: "Desenvolvedores" },
  { src: `${FOTO}/ferramentas/estudio.webp`, alt: "Empreendedora embalando pedidos ao lado do notebook", legenda: "Loja online" },
  { src: `${FOTO}/ferramentas/loja.webp`, alt: "Duas sócias trabalhando juntas no notebook", legenda: "Pequeno negócio" },
];

const PUBLICOS = [
  {
    foto: { src: `${FOTO}/ferramentas/loja.webp`, alt: "Duas sócias trabalhando juntas no notebook" },
    tag: "Donos de negócio",
    titulo: "Resolva hoje, sem contratar ninguém",
    texto: "Templates, materiais e aplicativos prontos pro que o seu negócio precisa agora.",
  },
  {
    foto: { src: `${FOTO}/ferramentas/codigo.webp`, alt: "Desenvolvedores programando no escritório" },
    tag: "Desenvolvedores",
    titulo: "Comece do meio, não do zero",
    texto: "Leia a documentação antes de comprar e confira o que vem em cada ferramenta.",
  },
  {
    foto: { src: `${FOTO}/servicos/design.webp`, alt: "Designers revisando telas no notebook" },
    tag: "Agências e freelancers",
    titulo: "Entregue mais rápido",
    texto: "Ganhe semanas no projeto. A licença de cada ferramenta está na página dela.",
  },
  {
    foto: { src: `${FOTO}/ferramentas/estudio.webp`, alt: "Empreendedora embalando pedidos ao lado do notebook" },
    tag: "Empreendedores digitais",
    titulo: "Lance antes da concorrência",
    texto: "Pague uma vez, receba as atualizações e foque no que vende.",
  },
];

const FAQ: ItemFaq[] = [
  {
    pergunta: "O que é uma ferramenta da Poeira Tecnologia?",
    resposta:
      "É um produto digital pronto, como aplicativo, template, material ou plugin, que você compra uma vez e usa no seu negócio. Não é assinatura.",
  },
  {
    pergunta: "Preciso ser cliente do sistema Poeira Tecnologia pra comprar?",
    resposta:
      "Não. Basta criar uma conta grátis pra receber os arquivos. O sistema de gestão é contratado à parte, só se você quiser.",
  },
  {
    pergunta: "Como funciona o pagamento?",
    resposta:
      "Pagamento único pelo Mercado Pago. Depois da confirmação, os arquivos ficam liberados na sua conta e as atualizações futuras entram sem custo.",
  },
  {
    pergunta: "Dá pra ver como funciona antes de comprar?",
    resposta:
      "Dá. Cada ferramenta mostra telas, vídeo quando tem, a documentação completa e, em várias, um link pra ver funcionando.",
  },
];

export default async function FerramentasPage() {
  const ferramentas = await prisma.ferramenta.findMany({
    where: { ativa: true },
    orderBy: [{ destaque: "desc" }, { nome: "asc" }],
    select: {
      id: true,
      nome: true,
      slug: true,
      descricaoCurta: true,
      preco: true,
      imagemCapa: true,
      tags: true,
      badge: true,
      categoria: true,
      statusPublicacao: true,
      avaliacoes: { select: { nota: true } },
    },
  });

  const itens = ferramentas.map(({ avaliacoes, preco, ...f }) => ({
    ...f,
    preco: preco.toString(),
    totalAvaliacoes: avaliacoes.length,
    notaMedia: avaliacoes.length
      ? avaliacoes.reduce((s, a) => s + a.nota, 0) / avaliacoes.length
      : null,
  }));

  const whatsapp = contatoWhatsappPlataforma();
  const schemas = [
    schemaMigalhas([{ nome: "Ferramentas", caminho: CAMINHO }]),
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: TITULO,
      description: DESCRICAO,
      url: urlAbsoluta(CAMINHO),
      inLanguage: "pt-BR",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: itens.map((f, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: urlAbsoluta(`/ferramentas/${f.slug}`),
          name: f.nome,
        })),
      },
    },
  ];

  return (
    <PaginaPublica schemas={schemas} tema="ambar">
      <HeroPublico
        migalhas={[{ nome: "Ferramentas", caminho: CAMINHO }]}
        eyebrow="Ferramentas Poeira Tecnologia"
        titulo={
          <>
            Pronto pra usar hoje. <span className="pp-destaque">Pague uma vez.</span>
          </>
        }
        sub="Aplicativos, templates e materiais que a gente já construiu e testou no próprio negócio. Você compra, baixa e usa. Sem mensalidade e sem esperar meses de desenvolvimento."
        fotos={FOTOS_HERO}
      >
        <div className="pp-acoes">
          <Link href="#catalogo" className="pp-btn pp-btn--grande">
            Ver as ferramentas
          </Link>
        </div>
        <ul className="pp-checks pp-garantias">
          <li>
            <strong>Pagamento único</strong>
          </li>
          <li>
            Atualizações <strong>incluídas</strong>
          </li>
          <li>
            Documentação <strong>aberta antes da compra</strong>
          </li>
        </ul>
      </HeroPublico>

      <Secao
        id="catalogo"
        eyebrow="Vitrine"
        titulo="Escolha, confira e use no mesmo dia."
        intro="Cada ferramenta mostra telas, o que vem incluído e a documentação completa antes de você pagar."
      >
        {itens.length === 0 ? (
          <div className="pp-vazio" style={{ display: "grid", gap: 16, justifyItems: "center" }}>
            <p className="pp-h3">As primeiras ferramentas estão chegando.</p>
            <p>Quer ser avisado ou precisa de algo específico? Fala com a gente.</p>
            {whatsapp ? (
              <a
                href={buildWhatsAppLink(whatsapp, "Olá! Vi a página de Ferramentas da Poeira Tecnologia e quero saber mais.")}
                target="_blank"
                rel="noopener noreferrer"
                className="pp-btn pp-btn--whats"
              >
                Chamar no WhatsApp
              </a>
            ) : null}
          </div>
        ) : (
          <Suspense
            fallback={
              <ul className="pp-grade pp-grade--3">
                {itens.map((f, i) => (
                  <CardFerramenta key={f.id} f={f} prioridade={i < 3} />
                ))}
              </ul>
            }
          >
            <VitrineFerramentas itens={itens} />
          </Suspense>
        )}
      </Secao>

      <FaixaFoto
        foto={{ src: `${FOTO}/ferramentas/loja-larga.webp`, alt: "Duas sócias sorrindo enquanto trabalham no notebook" }}
        eyebrow="Sem assinatura"
        titulo="O que levaria meses pra construir, pronto hoje."
        texto="Você paga uma vez, baixa na sua conta e recebe as versões novas sem custo."
      />

      <Secao
        id="pra-quem"
        tom="quente"
        eyebrow="Pra quem é"
        titulo="Pra quem prefere usar a ter que construir."
      >
        <ul className="pp-grade pp-grade--4">
          {PUBLICOS.map((p) => (
            <CardPessoa key={p.tag} {...p} />
          ))}
        </ul>
      </Secao>

      <Secao id="como-funciona" tom="tinta" eyebrow="Como funciona" titulo="Da compra ao uso em minutos.">
        <ol className="pp-passos">
          <li className="pp-passo">
            <h3 className="pp-h3">Escolha e confira</h3>
            <p style={{ color: "var(--on-dark-2)" }}>Veja as telas, o vídeo e a documentação completa antes de pagar.</p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">Pague uma vez</h3>
            <p style={{ color: "var(--on-dark-2)" }}>Pagamento seguro pelo Mercado Pago. As grátis saem só com a conta.</p>
          </li>
          <li className="pp-passo">
            <h3 className="pp-h3">Baixe e use</h3>
            <p style={{ color: "var(--on-dark-2)" }}>Os arquivos ficam na sua conta, junto de todas as versões novas.</p>
          </li>
        </ol>
      </Secao>

      <Secao id="perguntas" eyebrow="Perguntas frequentes" titulo="Antes de comprar">
        <Faq itens={FAQ} />
      </Secao>

      <CtaFaixa
        titulo="Não achou o que precisava?"
        texto="A Poeira Tecnologia também desenvolve sob medida: sistema, site ou aplicativo, com escopo e prazo combinados antes."
      >
        <Link href="/servicos" className="pp-btn pp-btn--grande">
          Ver serviços sob medida
        </Link>
      </CtaFaixa>
    </PaginaPublica>
  );
}
