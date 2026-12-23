import { Entrar } from "@/components/inicio/entrar";
import { RodapeMarca, TopoMarca } from "@/components/layout/topo-marca";
import type { Segmento } from "@/lib/segmentos";
import { MARCA } from "@/marca";
import Link from "next/link";

import type { Recursos } from "@/lib/recursos";
import "./inicio.css";

/* eslint-disable @next/next/no-img-element -- fotos e telas já saem otimizadas em /inicio */

type Plano = { id: string; nome: string; preco: number; descricao: string; destaque: boolean };

const NICHOS = [
  {
    id: "barbearia", nome: "Barbearia", href: "/sistema-para-barbearia",
    titulo: "Barbearia com cara de marca.",
    texto: "Agenda por barbeiro, comissão calculada e clube de assinatura.",
    alt: "Barbeiro sorrindo atrás da cadeira",
  },
  {
    id: "petshop", nome: "Pet shop", href: "/sistema-para-pet-shop",
    titulo: "Cada pet, pelo nome.",
    texto: "Ficha do pet, vacinas, banho, tosa e hotel no mesmo lugar.",
    alt: "Cachorro na mesa de tosa",
  },
  {
    id: "estetica", nome: "Estética", href: "/sistema-para-estetica",
    titulo: "A cliente sempre volta.",
    texto: "Anamnese, termo assinado e pacote de sessões com saldo.",
    alt: "Profissional de beleza sorrindo no salão",
  },
] as const;

const DUVIDAS = [
  { p: "Preciso entender de tecnologia?", r: "Não. Se você usa WhatsApp, usa o sistema. Abre no celular e no computador." },
  { p: "Preciso de cartão para testar?", r: "Não. Você cria a conta, usa tudo no teste e decide depois." },
  { p: "O sistema responde no WhatsApp?", r: "Sim. As conversas chegam num painel só, e o atendente com IA pode responder, agendar e remarcar por você. Você liga e desliga quando quiser." },
  { p: "O meu cliente precisa baixar aplicativo?", r: "Não. Ele abre o seu link, escolhe o horário e pronto." },
  { p: "Posso ter mais de uma unidade?", r: "Sim, conforme o plano. Cada uma com agenda, equipe e financeiro próprios." },
];

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Selo({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`ini-selo ${className}`}>
      <i aria-hidden>✓</i>
      {children}
    </span>
  );
}

export function Inicio({ logo, diasTrial, planos, recursos, segmentos }: { logo: string; diasTrial: number; planos: Plano[]; recursos: Recursos; segmentos: Segmento[] }) {
  const visiveis = NICHOS.filter((n) => segmentos.some((x) => x.id === n.id));
  const primeiro = visiveis[0]?.id ?? "barbearia";
  const unico = visiveis.length === 1;
  return (
    <main className="ini">
      <Entrar />
      <TopoMarca logo={logo} recursos={recursos} />

      <section className="ini-topo">
        <div className="ini-chamada" data-entra>
          <h1>{MARCA.titulo}</h1>
          <p>{MARCA.apoio} Teste por {diasTrial} dias, sem cartão.</p>
          <div className="ini-acoes">
            <a className="ini-botao" href="/cadastro">Começar grátis</a>
            <a className="ini-botao ini-botao-leve" href="#sistemas">{unico ? "Ver o sistema" : "Ver os sistemas"}</a>
          </div>
        </div>
        <div className="ini-palco" data-entra>
          <div className="ini-palco-fundo" aria-hidden />
          <div className="ini-celular">
            <img src={`/inicio/tela-${primeiro}-celular.webp`} alt="O site de agendamento aberto no celular" fetchPriority="high" />
          </div>
          <Selo className="ini-selo-1">Horário confirmado</Selo>
          <Selo className="ini-selo-2">Lembrete no WhatsApp</Selo>
          <Selo className="ini-selo-3">Pix recebido</Selo>
        </div>
      </section>

      <section className="ini-para" data-entra>
        <p>Feito para quem atende o dia todo</p>
        <div id="segmentos" className="ini-nichos" data-total={visiveis.length}>
          {visiveis.map((n) => (
            <Link key={n.id} href={`/cadastro?nicho=${n.id}`} className="ini-nicho" data-nicho={n.id}>
              <img src={`/inicio/topo-${n.id}.webp`} alt={n.alt} />
              <span>{n.nome}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="ini-recursos">
        <h2 data-entra>Tudo do seu negócio, num lugar só.</h2>
        <div className="ini-cartoes">
          <article className="ini-cartao" data-entra>
            <h3>A agenda se enche sozinha</h3>
            <p>O cliente marca pelo link, recebe lembrete e você só confirma.</p>
            <div className="ini-recorte"><img src={`/inicio/tela-${primeiro}-agenda.webp`} alt="Agenda do dia no sistema" loading="lazy" /></div>
          </article>
          <article className="ini-cartao" data-entra>
            <h3>O financeiro sem planilha</h3>
            <p>Entradas, despesas e comissão por profissional, fechados no fim do mês.</p>
            <div className="ini-recorte"><img src={`/inicio/tela-${primeiro}-financeiro.webp`} alt="Resumo financeiro do mês" loading="lazy" /></div>
          </article>
          <article className="ini-cartao ini-cartao-largo ini-cartao-zap" data-entra>
            <div>
              <h3>O WhatsApp atendido, sem perder ninguém</h3>
              <p>
                Todas as conversas num painel só, separadas por etapa: novo, conversando, agendou. O atendente com IA
                responde, agenda e remarca sozinho, entende áudio e vê foto. Quando precisa de você, ele passa a conversa.
              </p>
              <p className="ini-zap-modo">Conecta pelo QR Code, em 1 minuto, ou pela API oficial da Meta.</p>
              <a className="ini-botao" href="/cadastro">Quero testar</a>
            </div>
            <div className="ini-zap" aria-label="Exemplo de conversa atendida pela IA">
              <div className="ini-zap-topo">
                <span className="ini-zap-avatar" aria-hidden>AP</span>
                <span>
                  <strong>Ana Paula</strong>
                  <small>IA atendendo</small>
                </span>
              </div>
              <div className="ini-zap-msgs">
                <p className="ini-zap-in">Oi! Tem horário amanhã à tarde?</p>
                <p className="ini-zap-out"><b>IA</b>Tenho 14h e 16h30. Qual fica melhor pra você?</p>
                <p className="ini-zap-in">16h30, pode ser</p>
                <p className="ini-zap-out"><b>IA</b>Pronto, marcado amanhã às 16h30. Te mando um lembrete antes.</p>
              </div>
              <Selo className="ini-selo-zap">Agendado pela IA</Selo>
            </div>
          </article>
          <article className="ini-cartao ini-cartao-largo" data-entra>
            <div>
              <h3>Um site com o nome da sua empresa</h3>
              <p>Serviços, equipe, fotos e o botão de agendar. Pronto para mandar no Instagram e no WhatsApp.</p>
              <a className="ini-botao" href="/cadastro">Quero o meu</a>
            </div>
            <div className="ini-recorte ini-recorte-site">
              <img src={`/inicio/tela-${primeiro}-site.webp`} alt="Site do negócio feito no sistema" loading="lazy" />
              <Selo className="ini-selo-site">Agendamento online</Selo>
            </div>
          </article>
        </div>
      </section>

      <section className="ini-vitrine" id="sistemas">
        <div className="ini-vitrine-lista" data-entra>
          <h2>{unico ? `Feito para ${visiveis[0]!.nome.toLowerCase()}.` : "Um sistema para cada segmento."}</h2>
          <a className="ini-botao" href="/cadastro">Começar grátis</a>
          {visiveis.map((n, i) => (
            <article key={n.id} className="ini-segmento" data-nicho={n.id} data-ativo={i === 0 || undefined}>
              <h3>{n.titulo}</h3>
              <p>{n.texto}</p>
              <Link href={n.href}>Ver o sistema de {n.nome.toLowerCase()}</Link>
            </article>
          ))}
        </div>
        <div className="ini-vitrine-tela" data-entra>
          {visiveis.map((n) => (
            <img key={n.id} data-nicho={n.id} src={`/inicio/tela-${n.id}-site.webp`} alt={`Site de ${n.nome.toLowerCase()} feito no sistema`} loading="lazy" />
          ))}
        </div>
      </section>

      {planos.length ? (
        <section className="ini-precos" id="planos">
          <h2 data-entra>Um horário salvo já paga o mês.</h2>
          <div className="ini-menu">
            {planos.map((p) => (
              <div key={p.id} data-entra className="ini-plano" data-destaque={p.destaque}>
                <h3>{p.nome}</h3>
                <p className="ini-preco">{reais(p.preco)}<span>/mês</span></p>
                <p className="ini-inclui">{p.descricao}</p>
                <a className="ini-botao" href="/cadastro">Testar {diasTrial} dias grátis</a>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="ini-duvidas">
        <div className="ini-perguntas" data-entra>
          <h2>Antes de começar</h2>
          {DUVIDAS.map((d) => (
            <details key={d.p}>
              <summary>{d.p}</summary>
              <p>{d.r}</p>
            </details>
          ))}
        </div>
        <figure className="ini-retrato" data-entra>
          <img src="/inicio/duvidas.webp" alt="Dona de salão no seu espaço" loading="lazy" />
          <figcaption><strong>Seu cliente marca sozinho</strong>Você só aparece para atender.</figcaption>
        </figure>
      </section>

      <section className="ini-final" data-entra>
        <img className="ini-final-marca" src={MARCA.foto} alt="" />
        <h2>O próximo horário entra sozinho.</h2>
        <p>Crie a conta agora e teste {diasTrial} dias sem cartão.</p>
        <a className="ini-botao" href="/cadastro">Criar meu sistema grátis</a>
      </section>

      <RodapeMarca logo={logo} recursos={recursos} segmentos={segmentos} />
    </main>
  );
}
