import { isNichoEstetica, isNichoPetshop } from "@/lib/nicho";
import { PainelKpiEstetica } from "@/components/tenant/painel-kpi-estetica";
import {
  KpiCard,
  KpiNota,
  KpiNumero,
  KpiTexto,
  PainelKpiSecao,
  DiaCard,
  ReceitaHojeCard,
} from "@/components/tenant/painel-kpi-card";
import { vocabDe } from "@/lib/nicho-vocabulario";
import { iconeAtendimentoDoNicho } from "@/lib/segment-assets";
import type { PainelDashboardData } from "@/lib/painel-data";
import {
  CalendarClock,
  PackageMinus,
  RotateCcw,
  Star,
  Syringe,
} from "lucide-react";

type PainelKpiGridProps = {
  data: PainelDashboardData;
  nicho?: string | null;
  subSegmento?: string | null;
  compacto?: boolean;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ProximoCard({
  proximo,
}: {
  proximo: PainelDashboardData["proximoAtendimento"];
}) {
  return (
    <KpiCard icon={CalendarClock} rotulo="Próximo atendimento">
      {proximo ? (
        <>
          <div className="flex min-w-0 items-baseline gap-2">
            <KpiNumero>{proximo.dataHoraLabel}</KpiNumero>
            {proximo.tipoEntrada === "ENCAIXE" || proximo.tipoEntrada === "PRESENCIAL" ? (
              <span className="rounded-md bg-[color-mix(in_srgb,var(--ember)_12%,transparent)] px-1.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--ember)]">
                Sem horário
              </span>
            ) : null}
          </div>
          <KpiTexto>
            <strong>{proximo.clienteNome}</strong>
          </KpiTexto>
          <KpiNota>
            {proximo.servicoNome} · {proximo.profissionalNome}
          </KpiNota>
        </>
      ) : (
        <>
          <KpiNumero vazio>Livre</KpiNumero>
          <KpiTexto>Nada marcado nos próximos 7 dias.</KpiTexto>
        </>
      )}
    </KpiCard>
  );
}

function DestaqueCard({
  rotulo,
  destaque,
}: {
  rotulo: string;
  destaque: PainelDashboardData["clienteDestaque"];
}) {
  return (
    <KpiCard icon={Star} rotulo={rotulo}>
      {destaque ? (
        <>
          <div className="mt-3.5 flex min-w-0 items-center gap-3">
            <span className="painel-kpi-avatar" aria-hidden>
              {getInitials(destaque.nome)}
            </span>
            <p className="min-w-0 truncate text-lg font-semibold text-concreto">
              {destaque.nome}
            </p>
          </div>
          <KpiNota>
            {destaque.visitas === 1
              ? "1 visita nos últimos 7 dias"
              : `${destaque.visitas} visitas nos últimos 7 dias`}
          </KpiNota>
        </>
      ) : (
        <>
          <KpiNumero vazio>—</KpiNumero>
          <KpiTexto>Nenhuma visita registrada nos últimos 7 dias.</KpiTexto>
        </>
      )}
    </KpiCard>
  );
}

function PetshopKpiGrid({
  data,
  subSegmento,
}: {
  data: PainelDashboardData;
  subSegmento?: string | null;
}) {
  const extras = data.petshop;
  if (!extras) return null;

  const v = vocabDe("PETSHOP", subSegmento);
  const { petsHoje, retornosPendentes, vacinasAtrasadas, banhosHoje, tosasHoje } =
    extras;
  const temProdutos = data.alertas.produtosCadastrados > 0;
  const valorCard1 =
    subSegmento === "BANHO_TOSA"
      ? banhosHoje
      : subSegmento === "TOSADOR_AUTONOMO"
        ? tosasHoje
        : petsHoje.total;
  const banhoTosa = subSegmento === "BANHO_TOSA";
  const card3Valor = banhoTosa ? tosasHoje : retornosPendentes;

  return (
    <PainelKpiSecao>
      <DiaCard rotulo={v.kpiCard1} total={valorCard1} hoje={petsHoje} />

      <ReceitaHojeCard receitaHoje={data.receitaHoje} />

      <KpiCard
        icon={banhoTosa ? iconeAtendimentoDoNicho("PETSHOP") : RotateCcw}
        rotulo={banhoTosa ? "Tosas hoje" : v.kpiCard3}
      >
        <KpiNumero vazio={card3Valor === 0}>{card3Valor}</KpiNumero>
        <KpiTexto>
          {banhoTosa
            ? tosasHoje === 1
              ? "tosa marcada pra hoje"
              : "tosas marcadas pra hoje"
            : retornosPendentes === 1
              ? "pet aguardando retorno"
              : "pets aguardando retorno"}
        </KpiTexto>
      </KpiCard>

      {temProdutos ? (
        <KpiCard icon={PackageMinus} rotulo="Estoque baixo">
          <KpiNumero
            vazio={data.alertas.estoqueCritico === 0}
            className={data.alertas.estoqueCritico > 0 ? "text-error" : undefined}
          >
            {data.alertas.estoqueCritico}
          </KpiNumero>
          <KpiTexto>
            {data.alertas.estoqueCritico === 0
              ? "Estoque em dia."
              : data.alertas.estoqueCritico === 1
                ? "produto abaixo do mínimo"
                : "produtos abaixo do mínimo"}
          </KpiTexto>
        </KpiCard>
      ) : (
        <KpiCard icon={Syringe} rotulo="Vacinas atrasadas">
          <KpiNumero
            vazio={vacinasAtrasadas === 0}
            className={vacinasAtrasadas > 0 ? "text-error" : undefined}
          >
            {vacinasAtrasadas}
          </KpiNumero>
          <KpiTexto>
            {vacinasAtrasadas === 0
              ? "Carteirinhas em dia."
              : vacinasAtrasadas === 1
                ? "pet com vacina vencida"
                : "pets com vacina vencida"}
          </KpiTexto>
        </KpiCard>
      )}
    </PainelKpiSecao>
  );
}

export function PainelKpiGrid({
  data,
  nicho,
  subSegmento,
  compacto = false,
}: PainelKpiGridProps) {
  if (isNichoPetshop(nicho) && data.petshop) {
    return <PetshopKpiGrid data={data} subSegmento={subSegmento} />;
  }

  if (isNichoEstetica(nicho)) {
    return (
      <PainelKpiEstetica
        data={data}
        subSegmento={subSegmento}
        compacto={compacto}
      />
    );
  }

  const v = vocabDe(nicho, subSegmento);

  return (
    <PainelKpiSecao>
      <DiaCard rotulo="Atendimentos hoje" total={data.hoje.total} hoje={data.hoje} />
      <ReceitaHojeCard receitaHoje={data.receitaHoje} />
      <ProximoCard proximo={data.proximoAtendimento} />
      <DestaqueCard rotulo={`${v.cliente} destaque`} destaque={data.clienteDestaque} />
    </PainelKpiSecao>
  );
}

