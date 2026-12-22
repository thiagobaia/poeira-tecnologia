import { plural } from "@/lib/plural";
import { PainelEspelhoCarrossel } from "@/components/tenant/painel-espelho-carrossel";
import { cn } from "@/lib/cn";
import type { NichoVocabulario } from "@/lib/nicho-vocabulario";
import type {
  EspelhoEquipe,
  EspelhoGanhoHora,
  EspelhoMelhorDia,
  EspelhoNaoVoltaram,
  EspelhoPrevisao,
  EspelhoRentabilidade,
  PainelEspelhoData,
} from "@/lib/painel-espelho";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Gauge,
  LineChart,
  Lock,
  UserRoundX,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type PainelEspelhoProps = {
  basePath: string;
  data: PainelEspelhoData;
  vocab: NichoVocabulario;
};

const DIAS_LONGOS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

function moeda(valor: number, centavos = valor < 100) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: centavos ? 2 : 0,
    maximumFractionDigits: centavos ? 2 : 0,
  });
}

function pct(valor: number) {
  return `${Math.round(valor * 100)}%`;
}

function Destaque({ children }: { children: ReactNode }) {
  return <span className="painel-espelho-destaque">{children}</span>;
}

// ─── Shell dos cards ────────────────────────────────────────────────────

function EspelhoCard({
  icon: Icon,
  rotulo,
  className,
  children,
}: {
  icon: LucideIcon;
  rotulo: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <article className={cn("painel-espelho-card", className)}>
      <p className="painel-espelho-rotulo">
        <Icon className="h-4 w-4" aria-hidden />
        {rotulo}
      </p>
      {children}
    </article>
  );
}

function EspelhoVazio({
  icon,
  rotulo,
  titulo,
  texto,
  acao,
  className,
}: {
  icon: LucideIcon;
  rotulo: string;
  titulo: string;
  texto: string;
  acao?: { href: string; label: string };
  className?: string;
}) {
  return (
    <EspelhoCard
      icon={icon}
      rotulo={rotulo}
      className={cn("painel-espelho-card--vazio", className)}
    >
      <div className="mt-4 flex items-start gap-3">
        <span className="painel-espelho-cadeado" aria-hidden>
          <Lock className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-semibold text-concreto">{titulo}</p>
          <p className="mt-1 text-sm leading-relaxed text-aco">{texto}</p>
        </div>
      </div>
      {acao ? (
        <Link href={acao.href} className="painel-espelho-cta mt-auto pt-4">
          {acao.label}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}
    </EspelhoCard>
  );
}

// ─── Métricas ───────────────────────────────────────────────────────────

function MelhorDiaCard({ dado }: { dado: EspelhoMelhorDia }) {
  const max = Math.max(...dado.dias.map((d) => d.mediaLiquida), 1);
  const nomeMelhor = DIAS_LONGOS[dado.melhor.dia];
  const vezes =
    dado.pior && dado.pior.mediaLiquida > 0
      ? dado.melhor.mediaLiquida / dado.pior.mediaLiquida
      : null;

  return (
    <EspelhoCard
      icon={CalendarDays}
      rotulo="Dia mais lucrativo"
      className="md:col-span-2"
    >
      <p className="painel-espelho-frase">
        {nomeMelhor} é seu melhor dia.{" "}
        <span className="text-aco">
          Rende <Destaque>{moeda(dado.melhor.mediaLiquida)}</Destaque> líquidos
          em média.
        </span>
      </p>
      <div
        className="painel-espelho-barras"
        role="img"
        aria-label={`Líquido médio por dia da semana: ${dado.dias
          .map((d) => `${DIAS_LONGOS[d.dia]} ${moeda(d.mediaLiquida)}`)
          .join(", ")}`}
      >
        {dado.dias.map((d, i) => {
          const melhor = d.dia === dado.melhor.dia;
          const altura = Math.max(4, Math.round((d.mediaLiquida / max) * 100));
          return (
            <div key={d.dia} className="painel-espelho-barra-col" aria-hidden>
              <span
                className={cn(
                  "painel-espelho-barra-valor",
                  melhor && "painel-espelho-barra-valor--melhor",
                )}
              >
                {d.mediaLiquida > 0 ? moeda(d.mediaLiquida, false) : "—"}
              </span>
              <div className="painel-espelho-barra-trilho">
                <div
                  className={cn(
                    "painel-espelho-barra",
                    melhor && "painel-espelho-barra--melhor",
                  )}
                  style={{
                    height: `${altura}%`,
                    animationDelay: `${i * 60}ms`,
                  }}
                />
              </div>
              <span
                className={cn(
                  "painel-espelho-barra-dia",
                  melhor && "font-semibold text-concreto",
                )}
              >
                {d.curto}
              </span>
            </div>
          );
        })}
      </div>
      <p className="painel-espelho-nota">
        {dado.pior && vezes && vezes >= 1.3
          ? `${DIAS_LONGOS[dado.pior.dia]} rende ${vezes.toFixed(1).replace(".", ",")}× menos — bom dia pra promoção ou folga. `
          : ""}
        Média das últimas {dado.semanas}{" "}
        {dado.semanas === 1 ? "semana" : "semanas"}, já descontadas as
        comissões.
      </p>
    </EspelhoCard>
  );
}

function PrevisaoCard({ dado }: { dado: EspelhoPrevisao }) {
  const escala = Math.max(dado.projecao, dado.mesAnterior ?? 0) * 1.05;
  const realizadoPct = (dado.realizado / escala) * 100;
  const projecaoPct = (dado.projecao / escala) * 100;
  const anteriorPct = dado.mesAnterior ? (dado.mesAnterior / escala) * 100 : null;
  const variacao = dado.mesAnterior
    ? (dado.projecao - dado.mesAnterior) / dado.mesAnterior
    : null;

  return (
    <EspelhoCard icon={LineChart} rotulo="Previsão do mês">
      <p className="painel-espelho-frase">
        No ritmo atual, você fecha {dado.nomeMes} com{" "}
        <Destaque>~{moeda(dado.projecao, false)}</Destaque>.
      </p>
      <div className="mt-5">
        <div
          className="painel-espelho-previsao"
          role="img"
          aria-label={`Realizado ${moeda(dado.realizado)} de ${moeda(dado.projecao)} projetados`}
        >
          <div
            className="painel-espelho-previsao-projecao"
            style={{ width: `${projecaoPct}%` }}
          />
          <div
            className="painel-espelho-previsao-realizado"
            style={{ width: `${realizadoPct}%` }}
          />
          {anteriorPct != null ? (
            <div
              className="painel-espelho-previsao-marco"
              style={{ left: `${anteriorPct}%` }}
              aria-hidden
            />
          ) : null}
        </div>
        <div className="mt-2 flex justify-between gap-2 text-xs text-aco">
          <span>
            <span className="font-semibold tabular-nums text-concreto">
              {moeda(dado.realizado, false)}
            </span>{" "}
            até agora
          </span>
          {dado.mesAnterior ? (
            <span className="text-right">
              ▏{dado.nomeMesAnterior}: {moeda(dado.mesAnterior, false)}
            </span>
          ) : null}
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="painel-espelho-mini">
          <dt>Média por dia</dt>
          <dd>{moeda(dado.mediaDia, false)}</dd>
        </div>
        <div className="painel-espelho-mini">
          <dt>Dias pela frente</dt>
          <dd>{dado.diasRestantes}</dd>
        </div>
      </dl>
      {variacao != null ? (
        <p className="painel-espelho-nota">
          {variacao >= 0
            ? `Se mantiver o ritmo, ${pct(variacao)} acima de ${dado.nomeMesAnterior}.`
            : `Faltam ${moeda(dado.mesAnterior! - dado.projecao, false)} pra empatar com ${dado.nomeMesAnterior} — ${pct(-variacao)} abaixo no ritmo atual.`}
        </p>
      ) : (
        <p className="painel-espelho-nota">
          Calculado pela média dos dias já fechados do mês.
        </p>
      )}
    </EspelhoCard>
  );
}

function RentabilidadeCard({
  dado,
  vocab,
}: {
  dado: EspelhoRentabilidade;
  vocab: NichoVocabulario;
}) {
  const [primeiro] = dado.ranking;
  const max = primeiro.porMinuto;
  const maisFeito = dado.maisFeito;
  const diferenca = maisFeito ? 1 - maisFeito.porMinuto / primeiro.porMinuto : 0;

  return (
    <EspelhoCard icon={Gauge} rotulo={`${vocab.servico} mais rentável`}>
      <p className="painel-espelho-frase">
        Cada minuto de {primeiro.nome} vale{" "}
        <Destaque>{moeda(primeiro.porMinuto, true)}</Destaque>.
      </p>
      <ol className="mt-4 space-y-3">
        {dado.ranking.map((s, i) => (
          <li key={s.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-concreto">
                {i + 1}. {s.nome}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-concreto">
                {moeda(s.porMinuto, true)}/min
              </span>
            </div>
            <div className="painel-espelho-hbar mt-1.5">
              <div
                className={cn(i === 0 && "painel-espelho-hbar--melhor")}
                style={{ width: `${(s.porMinuto / max) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-aco">
              {moeda(s.preco)} em {s.duracaoMinutos} min
              {s.vezes90d > 0
                ? ` · ${pct(s.fatia90d)} dos atendimentos`
                : " · ainda não saiu nos últimos 90 dias"}
            </p>
          </li>
        ))}
      </ol>
      {maisFeito && diferenca >= 0.15 ? (
        <p className="painel-espelho-nota">
          Seu mais pedido, {maisFeito.nome}, rende{" "}
          {moeda(maisFeito.porMinuto, true)}/min — {pct(diferenca)} menos.
          Vale oferecer {primeiro.nome} pra quem já vem.
        </p>
      ) : (
        <p className="painel-espelho-nota">
          Preço ÷ tempo estimado de cada {vocab.servico.toLowerCase()} do
          catálogo.
        </p>
      )}
    </EspelhoCard>
  );
}

function NaoVoltaramCard({
  dado,
  basePath,
  vocab,
}: {
  dado: EspelhoNaoVoltaram;
  basePath: string;
  vocab: NichoVocabulario;
}) {
  const clientes = vocab.clientes.toLowerCase();

  if (dado.total === 0) {
    return (
      <EspelhoCard icon={UserRoundX} rotulo="Quem não voltou">
        <p className="painel-espelho-frase">
          Todo mundo que veio nos últimos 90 dias voltou.
        </p>
        <p className="painel-espelho-nota">
          Nenhum {vocab.cliente.toLowerCase()} de uma visita só ficou pelo
          caminho. Raro — continue assim.
        </p>
      </EspelhoCard>
    );
  }

  return (
    <EspelhoCard icon={UserRoundX} rotulo="Quem não voltou">
      <p className="painel-espelho-numero">
        <Destaque>{dado.total}</Destaque>
      </p>
      <p className="mt-1 text-base font-semibold leading-snug text-concreto">
        {dado.total === 1
          ? `${vocab.cliente} veio uma única vez e não voltou.`
          : `${vocab.clientes} vieram uma única vez e não voltaram.`}
      </p>
      {dado.ticketMedio > 0 ? (
        <p className="mt-2 text-sm leading-relaxed text-aco">
          São{" "}
          <span className="font-semibold tabular-nums text-concreto">
            ~{moeda(dado.potencial, false)}
          </span>{" "}
          por rodada se voltarem ({dado.total} × ticket médio de{" "}
          {moeda(dado.ticketMedio)}).
        </p>
      ) : null}
      <Link
        href={resolveTenantHref(basePath, "/clientes?aba=nao-voltaram")}
        className="painel-espelho-cta mt-auto pt-4"
      >
        Ver quem são e chamar de volta
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
      <p className="sr-only">
        Considera {clientes} com uma visita entre 30 e 90 dias atrás e nenhum
        horário marcado.
      </p>
    </EspelhoCard>
  );
}

function GanhoHoraCard({ dado }: { dado: EspelhoGanhoHora }) {
  const delta =
    dado.valorHoraMesAnterior != null
      ? dado.valorHora - dado.valorHoraMesAnterior
      : null;
  const horas = Math.round(dado.horas);

  return (
    <EspelhoCard icon={Clock} rotulo="Ganho real por hora">
      <p className="painel-espelho-numero">
        <Destaque>{moeda(dado.valorHora, false)}</Destaque>
        <span className="painel-espelho-unidade">/hora</span>
      </p>
      <p className="mt-1 text-base font-semibold leading-snug text-concreto">
        é o que sobra pra você a cada hora de atendimento este mês.
      </p>
      {delta != null && Math.abs(delta) >= 1 ? (
        <p
          className={cn(
            "mt-2 text-sm font-medium",
            delta >= 0 ? "text-status-confirmado" : "text-error",
          )}
        >
          {delta >= 0 ? "↑" : "↓"} {moeda(Math.abs(delta), false)}/h vs o
          mesmo período do mês passado
        </p>
      ) : null}
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <div className="painel-espelho-mini">
          <dt>Por atendimento</dt>
          <dd>{moeda(dado.liquido / dado.atendimentos, false)}</dd>
        </div>
        <div className="painel-espelho-mini">
          <dt>Horas atendidas</dt>
          <dd>{horas}h</dd>
        </div>
      </dl>
      <p className="painel-espelho-nota">
        {moeda(dado.liquido, false)} líquidos de comissão em{" "}
        {dado.atendimentos}{" "}
        {plural(dado.atendimentos, "atendimento", "atendimentos")} este mês.
      </p>
    </EspelhoCard>
  );
}

function EquipeCard({
  dado,
  vocab,
}: {
  dado: EspelhoEquipe;
  vocab: NichoVocabulario;
}) {
  const solo = dado.ranking.length === 1;
  const [primeiro] = dado.ranking;
  const nome = primeiro.nome.trim().split(/\s+/)[0];

  return (
    <EspelhoCard
      icon={Users}
      rotulo={`${vocab.profissional} mais produtivo`}
      className="md:col-span-2 lg:col-span-3"
    >
      <p className="painel-espelho-frase">
        {solo ? (
          <>
            {nome} fez <Destaque>100%</Destaque> da receita de atendimentos
            este mês.
          </>
        ) : (
          <>
            {nome} lidera com <Destaque>{moeda(primeiro.receita, false)}</Destaque>{" "}
            este mês.
          </>
        )}
      </p>
      {dado.concentracao ? (
        <p className="painel-espelho-alerta">
          {nome} responde por {pct(dado.concentracao.fatia)} da sua receita. Se
          sair, é isso que vai embora.
        </p>
      ) : null}
      {solo ? null : (
        <ol className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {dado.ranking.map((p, i) => (
            <li key={p.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium text-concreto">
                  {p.nome}
                </span>
                <span className="shrink-0 tabular-nums text-aco">
                  <span className="font-semibold text-concreto">
                    {moeda(p.receita, false)}
                  </span>{" "}
                  · {pct(p.fatia)}
                </span>
              </div>
              <div className="painel-espelho-hbar mt-1.5">
                <div
                  className={cn(i === 0 && "painel-espelho-hbar--melhor")}
                  style={{ width: `${p.fatia * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="painel-espelho-nota">
        Receita dos atendimentos concluídos no mês, por {vocab.profissional.toLowerCase()}.
      </p>
    </EspelhoCard>
  );
}

// ─── Seção ──────────────────────────────────────────────────────────────

export function PainelEspelho({ basePath, data, vocab }: PainelEspelhoProps) {
  const href = (subpath: string) => resolveTenantHref(basePath, subpath);
  const servico = vocab.servico.toLowerCase();
  const servicos = vocab.servicos.toLowerCase();
  const registrar = {
    href: href("/atendimentos"),
    label: `Registrar ${vocab.atendimento.toLowerCase()}`,
  };

  const cards: ReactNode[] = [
    data.melhorDia ? (
      <MelhorDiaCard key="dia" dado={data.melhorDia} />
    ) : (
      <EspelhoVazio
        key="dia"
        icon={CalendarDays}
        rotulo="Dia mais lucrativo"
        className="md:col-span-2"
        titulo="Descubra qual dia da semana mais dá dinheiro"
        texto={
          data.temHistorico
            ? "Aparece com 1 semana completa e pelo menos 8 atendimentos concluídos. Continue registrando."
            : `Registre seus atendimentos por uma semana. Cada ${vocab.atendimento.toLowerCase()} concluído vira dado aqui.`
        }
        acao={registrar}
      />
    ),
    data.previsao ? (
      <PrevisaoCard key="previsao" dado={data.previsao} />
    ) : (
      <EspelhoVazio
        key="previsao"
        icon={LineChart}
        rotulo="Previsão do mês"
        titulo="Quanto você vai fechar o mês"
        texto="A previsão aparece a partir do 4º dia do mês com receita lançada — antes disso o ritmo engana."
        acao={{ href: href("/financeiro"), label: "Abrir financeiro" }}
      />
    ),
    data.rentabilidade ? (
      <RentabilidadeCard key="rent" dado={data.rentabilidade} vocab={vocab} />
    ) : (
      <EspelhoVazio
        key="rent"
        icon={Gauge}
        rotulo={`${vocab.servico} mais rentável`}
        titulo={`Qual ${servico} vale mais por minuto`}
        texto={`Cadastre seus ${servicos} com preço e tempo estimado pra ver o ranking de rentabilidade.`}
        acao={{
          href: href("/catalogo/servicos/novo"),
          label: `Cadastrar ${servico}`,
        }}
      />
    ),
    data.naoVoltaram ? (
      <NaoVoltaramCard
        key="voltaram"
        dado={data.naoVoltaram}
        basePath={basePath}
        vocab={vocab}
      />
    ) : (
      <EspelhoVazio
        key="voltaram"
        icon={UserRoundX}
        rotulo="Quem não voltou"
        titulo={`${vocab.clientes} que vieram uma vez e sumiram`}
        texto={`Aparece depois de 30 dias de atendimentos registrados com ${vocab.cliente.toLowerCase()} identificado.`}
        acao={registrar}
      />
    ),
    data.ganhoHora ? (
      <GanhoHoraCard key="hora" dado={data.ganhoHora} />
    ) : (
      <EspelhoVazio
        key="hora"
        icon={Clock}
        rotulo="Ganho real por hora"
        titulo="Quanto sobra por hora de trabalho"
        texto="Aparece a partir de 5 atendimentos concluídos no mês, já descontando comissões."
        acao={registrar}
      />
    ),
    data.equipe ? (
      <EquipeCard key="equipe" dado={data.equipe} vocab={vocab} />
    ) : (
      <EspelhoVazio
        key="equipe"
        icon={Users}
        rotulo={`${vocab.profissional} mais produtivo`}
        className="md:col-span-2 lg:col-span-3"
        titulo="Quem traz a receita"
        texto={
          data.profissionaisAtivos === 0
            ? `Cadastre sua equipe (se trabalha sozinho, cadastre você mesmo) pra ver quem responde por cada real.`
            : "Aparece quando o primeiro atendimento do mês for concluído."
        }
        acao={
          data.profissionaisAtivos === 0
            ? { href: href("/profissionais/novo"), label: `Cadastrar ${vocab.profissional.toLowerCase()}` }
            : registrar
        }
      />
    ),
  ];

  return (
    <section
      aria-labelledby="painel-espelho-titulo"
      className="painel-espelho space-y-4"
    >
      <div
        className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2"
        data-tour="espelho"
      >
        <div className="min-w-0">
          <p className="painel-espelho-eyebrow">O espelho do seu negócio</p>
          <h2
            id="painel-espelho-titulo"
            className="mt-1 text-lg font-semibold text-concreto sm:text-xl"
          >
            O que seus números estão dizendo
          </h2>
          <p className="mt-1 text-sm text-aco">
            Calculado com seus atendimentos reais. Nada estimado, nada
            inventado.
          </p>
        </div>
        <Link href={href("/relatorios")} className="painel-espelho-cta">
          Relatório completo
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <PainelEspelhoCarrossel>{cards}</PainelEspelhoCarrossel>
    </section>
  );
}
