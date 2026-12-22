import { HotelAcoesCabecalho } from "@/components/tenant/agenda-reservas-board";
import { EstadiaLista } from "@/components/tenant/hospedagem/estadia-linha";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { formatarDataCurta, getMonthGrid, toDateKeyBR } from "@/lib/agenda-date";
import { requireTenantUser } from "@/lib/auth-guards";
import { cn } from "@/lib/cn";
import {
  diasFechados,
  estadiasDoDia,
  ocupacaoPorDia,
} from "@/lib/hospedagem";
import { prisma } from "@/lib/prisma";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Hospedagem" };

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/**
 * Hotel e creche: ocupação de cada dia do mês ("7 de 10", com cor quando
 * lota), e as entradas, saídas, hóspedes e creche do dia escolhido.
 */
export default async function HospedagemPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ mes?: string; dia?: string }>;
}) {
  const { tenant } = await params;
  const sp = await searchParams;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { unidadeId } = await resolveQueryScope(account.id);
  if (!unidadeId) notFound();

  const hojeKey = toDateKeyBR(new Date());
  const dia = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : hojeKey;
  const mes = sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : dia.slice(0, 7);
  const [ano, mesNum] = mes.split("-").map(Number);
  const inicioMes = `${mes}-01`;
  const proximoMes = mesNum === 12 ? `${ano + 1}-01` : `${ano}-${String(mesNum + 1).padStart(2, "0")}`;
  const anteriorMes = mesNum === 1 ? `${ano - 1}-12` : `${ano}-${String(mesNum - 1).padStart(2, "0")}`;

  const diasDoMes = getMonthGrid(ano, mesNum).filter((k): k is string => Boolean(k));
  const [unidade, ocupacao, estadias, servicos, profissionais, fechados] = await Promise.all([
    prisma.unidade.findUniqueOrThrow({
      where: { id: unidadeId },
      select: { vagasHospedagem: true, vagasCreche: true },
    }),
    ocupacaoPorDia(unidadeId, inicioMes, `${proximoMes}-01`),
    estadiasDoDia(unidadeId, dia),
    prisma.servico.findMany({
      where: { unidadeId, ativo: true, tipo: { in: ["HOSPEDAGEM", "CRECHE"] } },
      orderBy: { tipo: "asc" },
      select: { id: true, nome: true, tipo: true, preco: true },
    }),
    prisma.profissional.findMany({
      where: { unidadeId, ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    diasFechados(unidadeId, diasDoMes),
  ]);

  const link = (q: { mes?: string; dia?: string }) =>
    `${resolveTenantHref(basePath, "/hospedagem")}?${new URLSearchParams({ mes: q.mes ?? mes, ...(q.dia ? { dia: q.dia } : { dia }) })}`;

  const hospedagem = estadias.filter((e) => e.tipo === "HOSPEDAGEM");
  const checkins = hospedagem.filter((e) => e.checkinKey === dia);
  const checkouts = hospedagem.filter((e) => e.checkoutKey === dia);
  const hospedados = hospedagem.filter((e) => e.checkinKey < dia && e.checkoutKey > dia);
  const creche = estadias.filter((e) => e.tipo === "CRECHE");
  const ocDia = ocupacao.get(dia);
  const tituloDia = dia === hojeKey ? "Hoje" : formatarDataCurta(dia);

  return (
    <main>
      <section>
        <PageHeader
          title="Hospedagem e creche"
          actions={
            <HotelAcoesCabecalho
              tenantSlug={tenant}
              profissionais={profissionais.map((p) => ({ value: p.id, label: p.nome }))}
            />
          }
        />
        {servicos.length === 0 ? (
          <p className="cartao mb-4 px-6 py-5 text-center text-[15px]">
            Falta pôr o preço da diária e da creche em{" "}
            <Link className="font-semibold underline" href={resolveTenantHref(basePath, "/catalogo")}>
              Serviços
            </Link>{" "}
            pra receber reservas.
          </p>
        ) : null}

        <Panel
          title={`${MESES[mesNum - 1]} de ${ano}`}
          action={
            <div className="flex gap-1">
              <Link
                href={link({ mes: anteriorMes, dia: `${anteriorMes}-01` })}
                aria-label="Mês anterior"
                className="cartao-icone flex size-11 items-center justify-center rounded-full text-foreground"
              >
                <ChevronLeft className="size-4" aria-hidden />
              </Link>
              <Link
                href={link({ mes: proximoMes, dia: `${proximoMes}-01` })}
                aria-label="Próximo mês"
                className="cartao-icone flex size-11 items-center justify-center rounded-full text-foreground"
              >
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {SEMANA.map((d, i) => (
              <p key={i} className="pb-1 text-center text-sm text-aco">
                {d}
              </p>
            ))}
            {getMonthGrid(ano, mesNum).map((key, i) => {
              if (!key) return <div key={`v-${i}`} />;
              const oc = ocupacao.get(key) ?? { hospedagem: 0, creche: 0 };
              const cheio = unidade.vagasHospedagem > 0 && oc.hospedagem >= unidade.vagasHospedagem;
              const crecheCheia = unidade.vagasCreche > 0 && oc.creche >= unidade.vagasCreche;
              const passado = key < hojeKey;
              const fechado = fechados.has(key);
              return (
                <Link
                  key={key}
                  href={link({ dia: key })}
                  aria-label={`${formatarDataCurta(key)}: ${fechado ? "fechado" : `${oc.hospedagem} de ${unidade.vagasHospedagem} no hotel, ${oc.creche} de ${unidade.vagasCreche} na creche${cheio ? ", lotado" : ""}`}`}
                  aria-current={key === dia ? "date" : undefined}
                  className={cn(
                    "flex min-h-16 min-w-0 flex-col items-center justify-center rounded-[18px] p-1 text-center transition-colors sm:min-h-20 sm:p-2",
                    cheio
                      ? "bg-[var(--cheio,var(--noite))] text-[var(--cheio-texto,#fff)]"
                      : oc.hospedagem > 0
                        ? "bg-[var(--suave)] text-foreground"
                        : "bg-[var(--trilho)] text-foreground",
                    key === dia && "ring-2 ring-foreground ring-offset-1",
                    passado && !cheio && "opacity-60",
                    fechado && "listras text-aco",
                  )}
                >
                  <span className="text-base tabular-nums sm:text-xl">{Number(key.slice(8))}</span>
                  {fechado ? (
                    <span className="text-[11px] leading-tight sm:text-xs">fechado</span>
                  ) : null}
                  <span className="text-[11px] leading-tight tabular-nums opacity-80 sm:text-sm">
                    <span className="sm:hidden">
                      {oc.hospedagem}/{unidade.vagasHospedagem}
                    </span>
                    <span className="hidden sm:inline">
                      {oc.hospedagem} de {unidade.vagasHospedagem}
                    </span>
                  </span>
                  {oc.creche > 0 ? (
                    <span
                      className={cn(
                        "hidden text-[11px] leading-tight tabular-nums sm:block",
                        cheio ? "text-white" : crecheCheia ? "font-semibold text-foreground" : "text-aco",
                      )}
                    >
                      creche {oc.creche}/{unidade.vagasCreche}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-aco">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full bg-[var(--cheio,var(--noite))]" aria-hidden /> Lotado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-full bg-[var(--suave)]" aria-hidden /> Com hóspedes
            </span>
          </p>
        </Panel>
      </section>

      <section className="mt-6">
        <h2 className="mb-4 text-xl font-normal tracking-[-0.03em] text-foreground">
          <span className="first-letter:uppercase">{tituloDia}</span>
          <span className="ml-3 text-[15px] tracking-normal text-aco">
            {ocDia?.hospedagem ?? 0} de {unidade.vagasHospedagem} no hotel,{" "}
            {ocDia?.creche ?? 0} de {unidade.vagasCreche} na creche
          </span>
        </h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <EstadiaLista titulo="Chegam" vazio="Ninguém chega nesse dia." itens={checkins} tenantSlug={tenant} hojeKey={hojeKey} />
          <EstadiaLista titulo="Saem" vazio="Ninguém sai nesse dia." itens={checkouts} tenantSlug={tenant} hojeKey={hojeKey} />
          <EstadiaLista titulo="Hospedados" vazio="Nenhum pet no meio da estadia." itens={hospedados} tenantSlug={tenant} hojeKey={hojeKey} />
          <EstadiaLista titulo="Creche" vazio="Nenhum pet na creche." itens={creche} tenantSlug={tenant} hojeKey={hojeKey} />
        </div>
      </section>
    </main>
  );
}
