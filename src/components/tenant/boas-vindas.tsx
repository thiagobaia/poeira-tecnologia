"use client";

import {
  concluirPrimeiraEntrada,
  salvarHorarioPrimeiraEntrada,
  salvarServicosPrimeiraEntrada,
} from "@/actions/tenant/boas-vindas";
import { salvarSlug } from "@/actions/tenant/subdominio";
import {
  SitePreviewView,
  type CoresPreviaCss,
  type ServicoPrevia,
} from "@/components/home/nova/site-preview";
import "@/components/home/nova/nova-home.css";
import {
  SubdominioCampo,
  urlComNovoSlug,
  useDisponibilidadeSlug,
} from "@/components/tenant/subdominio-campo";
import type { DiaSemana } from "@/generated/prisma/client";
import type { TextosPrimeiraEntrada } from "@/lib/primeira-entrada";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import s from "./boas-vindas.module.css";

export type PassoBoasVindas = "servicos" | "horario" | "pronto";
const PASSOS: PassoBoasVindas[] = ["servicos", "horario", "pronto"];

const DIAS: Array<{ id: DiaSemana; curto: string }> = [
  { id: "SEG", curto: "Seg" },
  { id: "TER", curto: "Ter" },
  { id: "QUA", curto: "Qua" },
  { id: "QUI", curto: "Qui" },
  { id: "SEX", curto: "Sex" },
  { id: "SAB", curto: "Sáb" },
  { id: "DOM", curto: "Dom" },
];

export type BoasVindasProps = {
  /** "configurar": aberto pelo painel ("Configurar em 2 minutos"). */
  modo?: "primeira" | "configurar";
  passoInicial?: PassoBoasVindas;
  tenantSlug: string;
  textos: TextosPrimeiraEntrada;
  nomeNegocio: string;
  /** Origem do site ({slug}.poeira.tech). */
  siteUrl: string;
  servicos: Array<{ id: string; nome: string; preco: number }>;
  horario: { dias: DiaSemana[]; inicio: string; fim: string };
  /** Hotel e creche: vagas por dia (null nos outros). */
  vagas: number | null;
  /** Dias grátis do banco (só na conta em teste). */
  trialDias: number | null;
  /** Tema e paleta do site da conta, pra prévia. */
  cores: CoresPreviaCss;
};

/** Preço no campo: "40", "85,50". */
function precoCampo(valor: number) {
  if (valor <= 0) return "";
  return Number.isInteger(valor) ? String(valor) : valor.toFixed(2).replace(".", ",");
}

const numero = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;

/** "Seg a Sáb · 09:00 às 19:00" (dias seguidos) ou "Seg, Qua, Sex · …". */
function linhaHorario(dias: DiaSemana[], inicio: string, fim: string): string | null {
  if (dias.length === 0) return null;
  const idx = DIAS.map((d, i) => (dias.includes(d.id) ? i : -1)).filter((i) => i >= 0);
  const seguidos = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  const nomes =
    seguidos && idx.length >= 3
      ? `${DIAS[idx[0]].curto} a ${DIAS[idx[idx.length - 1]].curto}`
      : idx.map((i) => DIAS[i].curto).join(", ");
  return `${nomes} · ${inicio} às ${fim}`;
}

type Linha = { chave: string; id: string | null; nome: string; preco: string };

/**
 * Casca das telas de primeira entrada: fundo claro, uma barra de progresso e,
 * ao lado (computador) ou em cima (celular), a prévia do site.
 */
export function TelaEntrada({
  total,
  indice,
  chave,
  previa,
  previaCelular,
  children,
}: {
  total: number;
  indice: number;
  /** Troca a cada passo: reinicia a animação de entrada. */
  chave: string;
  previa?: ReactNode;
  previaCelular?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={s.tela} data-com-previa={previa ? "" : undefined}>
      <div className={s.formulario}>
        <div className={s.conteudo}>
          {total > 1 ? (
            <div className={s.topo}>
              <div
                className={s.progresso}
                role="progressbar"
                aria-valuemin={1}
                aria-valuemax={total}
                aria-valuenow={indice + 1}
                aria-label={`Passo ${indice + 1} de ${total}`}
              >
                <span style={{ width: `${((indice + 1) / total) * 100}%` }} />
              </div>
              <p className={s.contador}>
                {indice + 1} de {total}
              </p>
            </div>
          ) : null}
          {previaCelular ? <div className={s.previaCelular}>{previaCelular}</div> : null}
          <div key={chave} className={s.passo}>
            {children}
          </div>
        </div>
      </div>
      {previa ? (
        <div className={s.previa} aria-hidden>
          <div className={s.previaMiolo}>{previa}</div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Primeira entrada, igual nos 3 nichos: serviços → dias e horário → site no
 * ar. A prévia do site acompanha cada tecla.
 */
export function BoasVindas(props: BoasVindasProps) {
  const [passo, setPasso] = useState<PassoBoasVindas>(props.passoInicial ?? "servicos");
  const [linhas, setLinhas] = useState<Linha[]>(() => {
    const existentes = props.servicos.map((sv) => ({
      chave: sv.id,
      id: sv.id,
      nome: sv.nome,
      preco: precoCampo(sv.preco),
    }));
    if (existentes.length > 0) return existentes;
    const sugeridos = props.textos.servicosSugeridos.length > 0 ? props.textos.servicosSugeridos : [""];
    return sugeridos.map((nome, i) => ({ chave: `novo-${i}`, id: null, nome, preco: "" }));
  });
  const [dias, setDias] = useState<DiaSemana[]>(props.horario.dias);
  const [inicio, setInicio] = useState(props.horario.inicio);
  const [fim, setFim] = useState(props.horario.fim);
  const [vagas, setVagas] = useState(props.vagas === null ? "" : String(props.vagas));
  const [comPreco, setComPreco] = useState(() => props.servicos.some((sv) => sv.preco > 0));
  const [saindo, startSaida] = useTransition();
  const indice = PASSOS.indexOf(passo);

  const slug = props.siteUrl.replace(/^https?:\/\//, "").split(".")[0];
  const servicosPrevia: ServicoPrevia[] = linhas
    .filter((l) => l.nome.trim() && numero(l.preco) > 0)
    .map((l) => ({ nome: l.nome.trim(), preco: numero(l.preco) }));
  const horarioPrevia = linhaHorario(dias, inicio, fim);
  const previa = (soCelular: boolean) => (
    <SitePreviewView
      nome={props.nomeNegocio}
      slug={slug}
      cores={props.cores}
      servicos={servicosPrevia}
      horario={horarioPrevia}
      soCelular={soCelular}
    />
  );

  function irPara(p: PassoBoasVindas) {
    setPasso(p);
    window.scrollTo({ top: 0 });
  }

  function concluir() {
    if (saindo) return;
    startSaida(async () => {
      await concluirPrimeiraEntrada(props.tenantSlug).catch(() => undefined);
      // Navegação completa: nunca fica preso aqui, mesmo se o aviso falhar.
      window.location.assign(`${window.location.pathname}?passo=painel`);
    });
  }

  return (
    <TelaEntrada
      total={PASSOS.length}
      indice={indice}
      chave={passo}
      previa={previa(false)}
      previaCelular={previa(true)}
    >
      {passo === "servicos" ? (
        <PassoServicos
          {...props}
          linhas={linhas}
          setLinhas={setLinhas}
          onSalvo={(temPreco) => {
            setComPreco(temPreco);
            irPara("horario");
          }}
          onDepois={() => irPara("pronto")}
        />
      ) : null}
      {passo === "horario" ? (
        <PassoHorario
          tenantSlug={props.tenantSlug}
          comVagas={props.vagas !== null}
          dias={dias}
          setDias={setDias}
          inicio={inicio}
          setInicio={setInicio}
          fim={fim}
          setFim={setFim}
          vagas={vagas}
          setVagas={setVagas}
          onSalvo={() => irPara("pronto")}
          onVoltar={() => irPara("servicos")}
          onDepois={() => irPara("pronto")}
        />
      ) : null}
      {passo === "pronto" ? (
        <PassoPronto
          {...props}
          slug={slug}
          comPreco={comPreco}
          saindo={saindo}
          onPrecos={() => irPara("servicos")}
          onConcluir={concluir}
        />
      ) : null}
    </TelaEntrada>
  );
}

/* 1 de 3: serviços e preços */
function PassoServicos({
  tenantSlug,
  linhas,
  setLinhas,
  onSalvo,
  onDepois,
}: BoasVindasProps & {
  linhas: Linha[];
  setLinhas: (f: (l: Linha[]) => Linha[]) => void;
  onSalvo: (temPreco: boolean) => void;
  onDepois: () => void;
}) {
  const [pendente, start] = useTransition();

  function mudar(chave: string, campo: "nome" | "preco", valor: string) {
    setLinhas((l) => l.map((x) => (x.chave === chave ? { ...x, [campo]: valor } : x)));
  }

  function salvar() {
    // Linha nova sem nome é ignorada (a que abre em branco, por exemplo).
    const novas = linhas.filter((l) => !l.id && l.nome.trim().length > 0);
    if (novas.some((l) => l.nome.trim().length < 2)) {
      toast.error("Coloque o nome de cada serviço.");
      return;
    }
    start(async () => {
      const r = await salvarServicosPrimeiraEntrada(tenantSlug, {
        servicos: linhas.filter((l) => l.id).map((l) => ({ id: l.id!, preco: numero(l.preco) })),
        novos: novas.map((l) => ({ nome: l.nome, preco: numero(l.preco) })),
      });
      if (!r.success) {
        toast.error(r.message);
        return;
      }
      // Os novos viram existentes: voltar e continuar de novo não duplica.
      const ids = r.criados ?? [];
      setLinhas((l) =>
        l.map((x) => {
          const i = novas.findIndex((n) => n.chave === x.chave);
          return i >= 0 && ids[i] ? { ...x, id: ids[i] } : x;
        }),
      );
      onSalvo(linhas.some((l) => l.nome.trim() && numero(l.preco) > 0));
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!pendente) salvar();
      }}
    >
      <h1 className={s.titulo}>Seus serviços</h1>
      <p className={s.texto}>É isso que seus clientes vão ver no seu site.</p>

      <ul className={s.precos}>
        {linhas.map((l, i) => (
          <li key={l.chave}>
            {l.id ? (
              <label htmlFor={`preco-${l.chave}`} className={s.nomeServico}>
                {l.nome}
              </label>
            ) : (
              <input
                className={s.campoNome}
                placeholder="Nome do serviço"
                aria-label="Nome do serviço"
                maxLength={80}
                value={l.nome}
                onChange={(e) => mudar(l.chave, "nome", e.target.value)}
              />
            )}
            <span className={s.campoPreco}>
              R$
              <input
                id={`preco-${l.chave}`}
                inputMode="decimal"
                placeholder="0"
                aria-label={l.id ? undefined : "Preço do serviço"}
                autoFocus={i === 0 && !!l.nome}
                value={l.preco}
                onChange={(e) => mudar(l.chave, "preco", e.target.value.replace(/[^\d.,]/g, ""))}
              />
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={s.adicionar}
        onClick={() =>
          setLinhas((l) => [...l, { chave: `novo-${Date.now()}`, id: null, nome: "", preco: "" }])
        }
      >
        + Adicionar serviço
      </button>
      <p className={s.dica}>Sem preço, o serviço fica fora do site até você colocar o valor.</p>

      <button type="submit" className={s.principal} disabled={pendente}>
        {pendente ? "Salvando…" : "Continuar →"}
      </button>
      <button type="button" className={s.textoPequeno} disabled={pendente} onClick={onDepois}>
        Fazer depois
      </button>
    </form>
  );
}

/* 2 de 3: dias e horário (e vagas, no hotel/creche) */
function PassoHorario({
  tenantSlug,
  comVagas,
  dias,
  setDias,
  inicio,
  setInicio,
  fim,
  setFim,
  vagas,
  setVagas,
  onSalvo,
  onVoltar,
  onDepois,
}: {
  tenantSlug: string;
  comVagas: boolean;
  dias: DiaSemana[];
  setDias: (f: (d: DiaSemana[]) => DiaSemana[]) => void;
  inicio: string;
  setInicio: (v: string) => void;
  fim: string;
  setFim: (v: string) => void;
  vagas: string;
  setVagas: (v: string) => void;
  onSalvo: () => void;
  onVoltar: () => void;
  onDepois: () => void;
}) {
  const [pendente, start] = useTransition();

  function salvar() {
    start(async () => {
      const r = await salvarHorarioPrimeiraEntrada(tenantSlug, {
        dias,
        inicio,
        fim,
        ...(comVagas ? { vagas: Number(vagas) || 0 } : {}),
      });
      if (!r.success) {
        toast.error(r.message);
        return;
      }
      onSalvo();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!pendente) salvar();
      }}
    >
      <h1 className={s.titulo}>Seus dias e horário</h1>
      <p className={s.texto}>Seus clientes só marcam nos dias e horas em que você atende.</p>

      <fieldset className={s.grupo}>
        <legend className={s.rotulo}>Dias que você atende</legend>
        <div className={s.dias}>
          {DIAS.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={dias.includes(d.id)}
              onClick={() =>
                setDias((atual) =>
                  atual.includes(d.id) ? atual.filter((x) => x !== d.id) : [...atual, d.id],
                )
              }
            >
              {d.curto}
            </button>
          ))}
        </div>
      </fieldset>
      <div className={s.horas}>
        <label>
          Abre às
          <input type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </label>
        <label>
          Fecha às
          <input type="time" value={fim} onChange={(e) => setFim(e.target.value)} />
        </label>
      </div>
      {comVagas ? (
        <label className={s.vagas}>
          Vagas por dia
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={500}
            value={vagas}
            onChange={(e) => setVagas(e.target.value.replace(/\D/g, ""))}
          />
        </label>
      ) : null}

      <button type="submit" className={s.principal} disabled={pendente}>
        {pendente ? "Salvando…" : "Continuar →"}
      </button>
      <div className={s.rodape}>
        <button type="button" className={s.textoPequeno} disabled={pendente} onClick={onVoltar}>
          ← Voltar
        </button>
        <button type="button" className={s.textoPequeno} disabled={pendente} onClick={onDepois}>
          Fazer depois
        </button>
      </div>
    </form>
  );
}

/* 3 de 3: site no ar, link e arte pro story */
function PassoPronto({
  tenantSlug,
  siteUrl,
  slug,
  trialDias,
  comPreco,
  saindo,
  onPrecos,
  onConcluir,
}: BoasVindasProps & {
  slug: string;
  comPreco: boolean;
  saindo: boolean;
  onPrecos: () => void;
  onConcluir: () => void;
}) {
  const host = siteUrl.replace(/^https?:\/\//, "");
  const [trocando, setTrocando] = useState(false);
  const [novoSlug, setNovoSlug] = useState(slug);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, startSalvar] = useTransition();
  const estado = useDisponibilidadeSlug(tenantSlug, novoSlug);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(siteUrl);
      toast.success("Link copiado");
    } catch {
      toast.error("Não deu pra copiar. Segure o link e copie.");
    }
  }

  function trocarEndereco() {
    setErro(null);
    startSalvar(async () => {
      const r = await salvarSlug(tenantSlug, novoSlug, "/painel?passo=pronto");
      if (!r.success || !r.slug) {
        setErro(r.message);
        return;
      }
      if (r.slug === slug) {
        setTrocando(false);
        return;
      }
      // O painel mora no endereço: segue logado no novo, de volta neste passo.
      if (r.link) {
        window.location.assign(r.link);
        return;
      }
      const url = new URL(urlComNovoSlug(tenantSlug, r.slug), window.location.href);
      url.searchParams.set("passo", "pronto");
      window.location.assign(url.toString());
    });
  }

  return (
    <>
      <h1 className={s.titulo}>Seu site está no ar</h1>
      {comPreco ? (
        <p className={s.texto}>Seus clientes já podem marcar pelo seu link.</p>
      ) : (
        <p className={s.texto}>
          Falta só o preço dos serviços pra receber agendamento.{" "}
          <button type="button" className={s.linkTexto} onClick={onPrecos}>
            Colocar preços
          </button>
        </p>
      )}

      <div className={s.caixaLink}>
        {trocando ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (estado.tipo === "ok" && !salvando) trocarEndereco();
            }}
          >
            <label htmlFor="trocar-endereco" className={s.srOnly}>
              Novo endereço do site
            </label>
            <SubdominioCampo
              id="trocar-endereco"
              valor={novoSlug}
              onChange={setNovoSlug}
              estado={erro ? { tipo: "erro", message: erro } : estado}
              autoFocus
              placeholder={slug}
            />
            <div className={s.trocarAcoes}>
              <button
                type="submit"
                className={s.secundario}
                disabled={estado.tipo !== "ok" || salvando}
              >
                {salvando ? "Salvando…" : "Salvar endereço"}
              </button>
              <button
                type="button"
                className={s.textoPequeno}
                onClick={() => {
                  setTrocando(false);
                  setNovoSlug(slug);
                  setErro(null);
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <>
            <p className={s.linkUrl}>{host}</p>
            <button type="button" className={s.linkTexto} onClick={() => setTrocando(true)}>
              trocar endereço
            </button>
          </>
        )}
      </div>

      <div className={s.acoes}>
        <button type="button" className={s.secundario} onClick={copiar}>
          Copiar meu link
        </button>
        <a
          className={s.secundario}
          href={`/api/arte-story?slug=${encodeURIComponent(slug)}`}
          download={`story-${slug}.png`}
        >
          Baixar arte pro story
        </a>
        <a className={s.secundario} href={siteUrl} target="_blank" rel="noopener noreferrer">
          Abrir meu site
        </a>
        <button type="button" className={s.principal} disabled={saindo} onClick={onConcluir}>
          {saindo ? "Abrindo seu painel…" : "Ir pro painel →"}
        </button>
      </div>
      {trialDias ? (
        <p className={s.nota}>{trialDias} dias grátis · sem cartão · cancela quando quiser</p>
      ) : null}
    </>
  );
}
