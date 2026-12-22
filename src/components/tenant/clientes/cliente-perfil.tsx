"use client";

import type { buscarHistoricoCliente } from "@/actions/tenant/clientes";
import { Costume, diaMes, Historico, lerHistorico, Numero, ProximoHorario, SEMANA, VisitasMes } from "@/components/tenant/clientes/ficha-partes";
import { ClienteFichaAtalhos } from "@/components/tenant/cliente-ficha-atalhos";
import { ClienteFichaEstetica } from "@/components/tenant/cliente-ficha-estetica";
import { useAbrirConversa } from "@/components/tenant/conversas/abrir-conversa";
import { ClientePetsSection } from "@/components/tenant/pets/cliente-pets-section";
import { AvatarIniciais } from "@/components/ui/avatar-iniciais";
import { ORIGEM_CADASTRO_LABELS } from "@/lib/clientes-segmentacao";
import { formatarMoeda } from "@/lib/format";
import { formatarTelefoneExibicao } from "@/lib/phone-mask";
import { resolveTenantHref } from "@/lib/tenant-href";
import { ArrowLeft, MessageCircle, Pencil, Star } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

type Dados = NonNullable<Awaited<ReturnType<typeof buscarHistoricoCliente>>>;

/** Página do cliente: quem é, quanto vem, quando volta. */
export function ClientePerfil({
  tenantSlug,
  basePath,
  hoje,
  dados,
  abaInicial,
  clube,
  avaliacoes,
}: {
  tenantSlug: string;
  basePath: string;
  /** Dia de hoje em Brasília (AAAA-MM-DD). */
  hoje: string;
  dados: Dados;
  abaInicial: "historico" | "anamnese" | "termos" | "portfolio";
  clube: { nome: string; usos: number; ate: string | null } | null;
  avaliacoes: { id: string; nota: number; comentario: string }[];
}) {
  const { cliente, resumo, historico, nicho, pets, temAnamnese, temTermo } = dados;
  const { abrir, abrindo } = useAbrirConversa(tenantSlug);
  const r = useMemo(() => lerHistorico(historico, hoje), [historico, hoje]);
  const estetica = nicho === "ESTETICA";
  const lista = <Historico itens={historico} />;

  return (
    <main className="pb-6">
      <header className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-4">
        <Link href={resolveTenantHref(basePath, "/clientes")} aria-label="Voltar para clientes" className="topo-pilula grid size-11 shrink-0 place-items-center">
          <ArrowLeft className="size-4.5" aria-hidden />
        </Link>
        <AvatarIniciais nome={cliente.nome} className="!size-16 !text-xl" />
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-balance text-[clamp(1.75rem,1.2rem+1.8vw,2.5rem)] font-normal leading-[1.05] tracking-[-0.045em]">{cliente.nome}</h1>
          <p className="mt-1.5 text-[15px] tabular-nums text-aco">{formatarTelefoneExibicao(cliente.telefone)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={resolveTenantHref(basePath, `/clientes/${cliente.id}/editar`)} aria-label="Editar cadastro" className="topo-pilula grid size-11 place-items-center">
            <Pencil className="size-4" aria-hidden />
          </Link>
          <button type="button" disabled={abrindo} onClick={() => void abrir({ clienteId: cliente.id })} className="topo-pilula inline-flex min-h-11 items-center gap-2 px-5 text-[15px] font-medium disabled:opacity-60">
            <MessageCircle className="size-4" aria-hidden />
            Conversar
          </button>
          <ClienteFichaAtalhos tenantSlug={tenantSlug} clienteId={cliente.id} clienteNome={cliente.nome} comPacote={estetica} />
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <VisitasMes r={r} />

        <div className="grid grid-cols-2 gap-4">
          <Numero rotulo="Já gastou aqui" valor={formatarMoeda(r.gasto)} />
          <Numero rotulo="Por visita" valor={r.visitas ? formatarMoeda(resumo.ticketMedio) : "–"} />
          <Numero rotulo="Visitas" valor={String(r.visitas)} />
          <Numero rotulo="Faltas" valor={String(r.faltas)} />
          <ProximoHorario proximo={r.proximo} hoje={hoje} />
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0">
          {estetica ? (
            <ClienteFichaEstetica tenantSlug={tenantSlug} clienteId={cliente.id} clienteNome={cliente.nome} abaInicial={abaInicial} historico={lista} />
          ) : (
            lista
          )}
        </div>
        <aside className="grid gap-4">
          {nicho === "PETSHOP" ? (
            <div className="cartao p-6">
              <ClientePetsSection basePath={basePath} clienteId={cliente.id} pets={pets} compact />
            </div>
          ) : null}
          <section className="cartao p-6">
            <h2 className="text-[17px] font-medium tracking-[-0.015em]">O de sempre</h2>
            <dl className="mt-2">
              {resumo.servicoMaisFrequente ? <Costume rotulo="Serviço">{resumo.servicoMaisFrequente}</Costume> : null}
              {r.profissional ? <Costume rotulo="Com">{r.profissional}</Costume> : null}
              {r.semana !== null ? (
                <Costume rotulo="Dia">
                  {SEMANA[r.semana]}, por volta das {Number(r.hora)}h
                </Costume>
              ) : null}
              {clube ? <Costume rotulo="Clube">{clube.nome}{clube.ate ? `, até ${diaMes(clube.ate)}` : ""}</Costume> : null}
              <Costume rotulo="Chegou por">{ORIGEM_CADASTRO_LABELS[cliente.criadoPor]}</Costume>
              {estetica ? <Costume rotulo="Anamnese">{temAnamnese ? "Preenchida" : "Falta preencher"}</Costume> : null}
              {estetica ? <Costume rotulo="Termo">{temTermo ? "Assinado" : "Falta assinar"}</Costume> : null}
            </dl>
          </section>
          <section className="cartao p-6">
            <h2 className="text-[17px] font-medium tracking-[-0.015em]">Anotações</h2>
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-aco">
              {cliente.observacoes || "Nada anotado."}
            </p>
            <Link href={resolveTenantHref(basePath, `/clientes/${cliente.id}/editar`)} className="btn-suave mt-4 inline-flex items-center">
              {cliente.observacoes ? "Mudar" : "Anotar algo"}
            </Link>
          </section>
          {avaliacoes.length > 0 ? (
            <section className="cartao p-6">
              <h2 className="text-[17px] font-medium tracking-[-0.015em]">O que achou</h2>
              <ul className="mt-3 grid gap-4">
                {avaliacoes.map((a) => (
                  <li key={a.id}>
                    <span className="flex gap-0.5" role="img" aria-label={`${a.nota} de 5`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="size-4" strokeWidth={0} fill={n <= a.nota ? "var(--pop)" : "var(--trilho)"} aria-hidden />
                      ))}
                    </span>
                    <p className="mt-1.5 text-[15px] leading-relaxed">{a.comentario}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
