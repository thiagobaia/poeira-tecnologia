"use client";

import { Arco, Arte, BarraDaMeta, Marca, type NichoPainel } from "@/components/tenant/inicio/arte";
import { Cartao, NumeroCentral } from "@/components/tenant/inicio/cartao";
import { useHoraAgora } from "@/components/tenant/inicio/hora-agora";
import { ReguaDoDia, situacaoDo } from "@/components/tenant/inicio/regua-do-dia";
import { useHorarioAcoes } from "@/components/tenant/painel-agenda-acoes";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { cn } from "@/lib/cn";
import { formatarMoeda } from "@/lib/format";
import type { PainelClima } from "@/lib/painel-clima";
import type { PainelDinheiroData } from "@/lib/painel-dinheiro";
import { PAINEL_TIMEZONE, getSaudacaoPorHorario } from "@/lib/painel-greeting";
import { CalendarDays, ChartNoAxesColumn, CircleCheck, Target, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

function dataPorExtenso(date = new Date()): string {
  const texto = new Intl.DateTimeFormat("pt-BR", {
    timeZone: PAINEL_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Sem os centavos: "R$ 1.140". */
const reais = (v: number) => formatarMoeda(Math.round(v)).replace(/,00$/, "");
const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

/** A semana de segunda a domingo e quanto ela está à frente da anterior. */
function semanaDe(receitaDias: PainelDinheiroData["receitaDias"]) {
  const ultimo = receitaDias.length - 1;
  const hoje = (new Date(`${receitaDias[ultimo].dia}T12:00:00Z`).getUTCDay() + 6) % 7;
  const soma = (ate: number) =>
    receitaDias.slice(Math.max(0, ate - hoje), ate + 1).reduce((total, d) => total + d.valor, 0);
  const anterior = soma(ultimo - 7);
  return {
    hoje,
    valores: DIAS.map((_, i) => (i <= hoje ? (receitaDias[ultimo - hoje + i]?.valor ?? 0) : 0)),
    diferenca: anterior > 0 ? Math.round(((soma(ultimo) - anterior) / anterior) * 100) : null,
  };
}

/** Cartão escuro: quem vem agora ou, com o dia fechado, o próximo marcado. */
function ASeguir({
  nicho,
  item,
  quando,
  depois,
  agendaHref,
  onAbrir,
  semBanho = false,
}: {
  nicho: NichoPainel;
  item: { petNome?: string | null; petFoto?: string | null; clienteNome: string; servico: string; hora: string } | null;
  /** "Hoje", "Amanhã", "Quarta, 23 de dez". */
  quando: string;
  depois: string | null;
  agendaHref: string;
  /** Só pro horário de hoje: abre o detalhe com as ações. */
  onAbrir?: () => void;
  semBanho?: boolean;
}) {
  return (
    <section data-tom="noite" className="cartao flex flex-col p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-medium tracking-[-0.015em]">A seguir</h2>
        {item ? <span className="cartao-apoio text-[15px]">{quando}</span> : null}
      </div>
      <div className="my-auto flex items-center gap-5 py-5">
        {item?.petNome && item.petFoto ? (
          <PetAvatar nome={item.petNome} fotoUrl={item.petFoto} className="foto-a-seguir ring-0" />
        ) : (
          <Arte nicho={nicho} peca={item && !semBanho ? "atendidos" : "sumidos"} className="size-[88px] shrink-0" />
        )}
        {item ? (
          <div className="min-w-0">
            <p className="text-[44px] leading-none tracking-[-0.045em] tabular-nums">{item.hora}</p>
            <p className="mt-2 truncate text-[17px] font-medium">{item.petNome ?? item.clienteNome}</p>
            <p className="cartao-apoio truncate text-[15px]">
              {item.petNome ? `${item.servico}, com ${item.clienteNome.split(" ")[0]}` : item.servico}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-[17px] font-medium">Ninguém marcado</p>
            <p className="cartao-apoio mt-1 text-[15px]">Divulgue seu link e os horários aparecem aqui.</p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-4">
        {depois ? <p className="cartao-apoio min-w-0 truncate text-[15px]">{depois}</p> : null}
        {onAbrir ? (
          <button type="button" onClick={onAbrir} className={cn("btn-pop", depois ? "shrink-0" : "w-full justify-center")}>Abrir horário</button>
        ) : (
          <Link href={agendaHref} className={cn("btn-pop", depois ? "shrink-0" : "w-full justify-center")}>Ver agenda</Link>
        )}
      </div>
    </section>
  );
}

/**
 * Primeira dobra do Início: saudação e ações, quem vem a seguir, os números
 * com o gráfico de cada um e a régua do dia.
 */
export function HeroiDoDia({
  nicho,
  tenantSlug,
  nome,
  clima,
  acoes,
  data,
  comDinheiro,
  agendaHref,
  financeiroHref,
  metasHref,
  onCriarMeta,
  semBanho = false,
}: {
  nicho: NichoPainel;
  tenantSlug: string;
  nome: string;
  clima: PainelClima;
  acoes?: ReactNode;
  data: PainelDinheiroData;
  /** false = negócio sem o financeiro ligado: não mostra dinheiro nem meta. */
  comDinheiro: boolean;
  agendaHref: string;
  financeiroHref: string;
  metasHref: string;
  onCriarMeta: () => void;
  /** Passeador e hotel: sem a banheira nos desenhos. */
  semBanho?: boolean;
}) {
  const [topo] = useState(() => ({ saudacao: getSaudacaoPorHorario(), data: dataPorExtenso() }));
  const agora = useHoraAgora();
  const acoesHorario = useHorarioAcoes(tenantSlug);
  const itens = data.itensHoje;
  const validos = itens.filter((i) => i.status !== "FALTOU");
  const feitos = validos.filter((i) => i.status === "COMPARECEU").length;
  const faltas = itens.length - validos.length;
  const abertos = validos.filter((i) => i.status !== "COMPARECEU").sort((a, b) => a.hora.localeCompare(b.hora));
  const previsto = abertos.reduce((soma, i) => soma + i.valor, 0);
  const vindo = agora ? abertos.filter((i) => i.hora >= agora) : [];
  const proximo = vindo[0];
  const seguinte = vindo[1];
  const meta = data.meta && !data.meta.conquistadaEm ? data.meta : null;
  const { hoje } = data.receita;
  const semana = semanaDe(data.receitaDias);
  // Contra as duas últimas semanas: senão a segunda-feira sempre apareceria cheia.
  const maiorDia = Math.max(1, ...data.receitaDias.slice(-14).map((d) => d.valor));
  // Fileiras do mesmo tamanho: 11 vira 6 e 5, nunca 5, 5 e 1 sobrando.
  const [porFileira, larguraMarca] = itens.length <= 12 ? [6, 32] : itens.length <= 24 ? [8, 26] : itens.length <= 48 ? [12, 18] : [16, 14];
  const colunas = Math.ceil(itens.length / Math.max(1, Math.ceil(itens.length / porFileira)));
  const marcas = [...itens].sort((a, b) => a.hora.localeCompare(b.hora));
  const fileiras = colunas ? Array.from({ length: Math.ceil(marcas.length / colunas) }, (_, i) => marcas.slice(i * colunas, (i + 1) * colunas)) : [];

  const resumo =
    validos.length === 0
      ? "Nenhum horário marcado pra hoje."
      : abertos.length === 0
        ? `Dia fechado: ${feitos} ${feitos === 1 ? "atendimento" : "atendimentos"}${faltas ? "" : " e nenhuma falta"}.`
        : `${abertos.length} ${abertos.length === 1 ? "horário" : "horários"} pela frente${proximo ? `, o próximo às ${proximo.hora}` : ""}.`;

  return (
    <section aria-label="Resumo de hoje" className="heroi-dia grid gap-4">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-center py-2 lg:col-span-7 lg:py-4">
          <p className="text-[15px] text-aco">
            {topo.data}
            {clima.kind === "loaded" ? `, ${clima.temperatura}°` : ""}
          </p>
          <h1 className="mt-2 text-balance text-[40px] font-normal leading-[1.05] tracking-[-0.05em] text-foreground sm:text-[60px]">
            {topo.saudacao}
            {nome ? `, ${nome}` : ""}
          </h1>
          <p className="mt-3 text-[17px] text-aco">{resumo}</p>
          {acoes ? <div className="mt-6 max-sm:mt-0">{acoes}</div> : null}
        </div>
        <div className="grid lg:col-span-5">
          <ASeguir
            semBanho={semBanho}
            nicho={nicho}
            item={proximo ?? data.proximoDia}
            quando={proximo ? "Hoje" : (data.proximoDia?.quando ?? "")}
            depois={seguinte ? `Depois, ${(seguinte.petNome ?? seguinte.clienteNome).split(" ")[0]} às ${seguinte.hora}` : null}
            agendaHref={agendaHref}
            onAbrir={proximo ? () => acoesHorario.abrir(proximo.id) : undefined}
          />
        </div>
      </div>

      <div className={cn("grid gap-4", comDinheiro && "sm:grid-cols-2 xl:grid-cols-4")}>
        {comDinheiro ? (
          <Cartao centro icone={Wallet} titulo="Entrou hoje" href={financeiroHref} hrefRotulo="Abrir o financeiro">
            <NumeroCentral
              valor={reais(hoje)}
              apoio={previsto > 0 ? `Ainda entram ${reais(previsto)}` : hoje > 0 ? "Entrou tudo de hoje" : "Nada previsto pra hoje"}
            >
              <Arco parte={hoje + previsto > 0 ? hoje / (hoje + previsto) : 0}>
                <span className="block text-[26px] leading-none tracking-[-0.04em] tabular-nums">
                  {hoje + previsto > 0 ? Math.round((hoje / (hoje + previsto)) * 100) : 0}%
                </span>
                <span className="cartao-apoio mt-1.5 block text-[13px]">do previsto</span>
              </Arco>
            </NumeroCentral>
          </Cartao>
        ) : null}

        <Cartao centro icone={CircleCheck} titulo="Atendidos" href={agendaHref} hrefRotulo="Abrir a agenda">
          <NumeroCentral
            valor={feitos}
            apoio={`de ${validos.length}, ${faltas > 0 ? `${faltas} ${faltas === 1 ? "falta" : "faltas"}` : "nenhuma falta"}`}
          >
            <div className="my-auto grid gap-2">
              {fileiras.map((fileira) => (
                <div key={fileira[0].id} className="mx-auto flex w-full justify-center" style={{ maxWidth: colunas * (larguraMarca + 4) }}>
                  {fileira.map((i) => (
                    <span key={i.id} className="grid place-items-center" style={{ width: `${100 / colunas}%` }}>
                      <Marca nicho={nicho} situacao={situacaoDo(i, proximo?.id ?? null)} className="block w-[90%]" />
                    </span>
                  ))}
                </div>
              ))}
              {itens.length === 0 ? <Arte nicho={nicho} peca={semBanho ? "sumidos" : "atendidos"} className="mx-auto size-24" /> : null}
            </div>
          </NumeroCentral>
        </Cartao>

        {comDinheiro ? (
          <Cartao centro icone={ChartNoAxesColumn} titulo="Na semana" href={financeiroHref} hrefRotulo="Abrir o financeiro">
            <NumeroCentral
              valor={reais(data.receita.semana)}
              apoio={
                <span title="Comparado com os mesmos dias da semana passada">
                  {semana.diferenca === null
                    ? "De segunda até hoje"
                    : semana.diferenca === 0
                      ? "Igual à semana passada"
                      : `${Math.abs(semana.diferenca)}% ${semana.diferenca > 0 ? "acima" : "abaixo"} da passada`}
                </span>
              }
            >
              <ul className="-mx-2 grid grid-cols-7">
                {semana.valores.map((v, i) => (
                  <li key={DIAS[i]} className="flex flex-col items-center gap-2.5" title={`${DIAS[i]}: ${i > semana.hoje ? "ainda vem" : reais(v)}`}>
                    <span className="relative h-[106px] w-2.5 overflow-hidden rounded-full bg-[var(--trilho)]">
                      {v > 0 ? (
                        <span
                          className={cn("absolute inset-x-0 bottom-0 rounded-full", i === semana.hoje ? "bg-[var(--accent)]" : "bg-[var(--dado)]")}
                          style={{ height: `${Math.max(10, (v / maiorDia) * 100)}%` }}
                        />
                      ) : null}
                    </span>
                    <span className={cn("text-xs", i === semana.hoje ? "font-medium" : "cartao-apoio")}>{DIAS[i]}</span>
                  </li>
                ))}
              </ul>
            </NumeroCentral>
          </Cartao>
        ) : null}

        {comDinheiro ? (
          <Cartao centro icone={Target} titulo={meta ? meta.nome : "Sua meta"} href={metasHref} hrefRotulo="Abrir as metas">
            {meta ? (
              <NumeroCentral valor={`${Math.floor(meta.percentual)}%`} apoio={`de ${reais(meta.valorTotal)}`}>
                <div className="my-auto">
                  <BarraDaMeta nicho={nicho} percentual={meta.percentual} />
                  <p className="cartao-apoio mt-4 text-center text-[13px]">Faltam {reais(Math.max(0, meta.valorTotal - meta.acumulado))}</p>
                </div>
              </NumeroCentral>
            ) : (
              <div className="flex flex-1 flex-col items-center pt-6 text-center">
                <p className="text-balance text-[17px] leading-snug">O que você quer comprar pro negócio?</p>
                <Arte nicho={nicho} peca="meta" className="my-auto size-24" />
                <button type="button" onClick={onCriarMeta} className="btn-tinta">Criar meta</button>
              </div>
            )}
          </Cartao>
        ) : null}
      </div>

      <Cartao icone={CalendarDays} titulo="O dia" href={agendaHref} hrefRotulo="Abrir a agenda">
        {itens.length > 0 ? (
          <>
            <div className="mt-6">
              <ReguaDoDia itens={itens} agora={agora} proximoId={proximo?.id ?? null} onAbrir={acoesHorario.abrir} />
            </div>
            <ul className="cartao-apoio mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]" aria-label="Legenda">
              {(
                [
                  ["atendido", feitos, "atendido"],
                  ["proximo", proximo ? 1 : 0, "próximo"],
                  ["marcado", abertos.length - (proximo ? 1 : 0), "marcado"],
                  ["faltou", faltas, "falta"],
                ] as const
              ).map(([situacao, n, rotulo]) =>
                n > 0 ? (
                  <li key={situacao} className="flex items-center gap-2 tabular-nums">
                    <span className="regua-bloco h-3 w-5 rounded-full" data-situacao={situacao} aria-hidden />
                    {n} {n > 1 ? `${rotulo}s` : rotulo}
                  </li>
                ) : null,
              )}
            </ul>
          </>
        ) : (
          <div className="grid place-content-center justify-items-center py-10 text-center">
            <Arte nicho={nicho} peca={semBanho ? "sumidos" : "atendidos"} className="size-24" />
            <p className="mt-4 text-[17px] font-medium">Dia livre por enquanto</p>
            <p className="cartao-apoio mt-1 text-[15px]">Quem marcar pelo seu link entra aqui na hora.</p>
          </div>
        )}
      </Cartao>
      {acoesHorario.elementos}
    </section>
  );
}
