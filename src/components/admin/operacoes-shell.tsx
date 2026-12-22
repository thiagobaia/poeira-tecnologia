"use client";

import { AdminCard, AdminPageShell } from "@/components/admin/admin-page-shell";
import {
  PremiumPagination,
  usePremiumPagination,
} from "@/components/ui/premium-pagination";
import { cn } from "@/lib/cn";
import {
  BadgeCheck, CircleDollarSign, Cloud, CreditCard, Database, HardDrive, Handshake, Mail, MessageCircle, Server, UserPlus, XCircle, Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";

const ICONE_SERVICO: Record<string, LucideIcon> = {
  database: Database, api: Zap, mercadopago: CreditCard, resend: Mail, cloudflare: Cloud, whatsapp: MessageCircle, storage: HardDrive,
};
const ICONE_EVENTO: Record<string, LucideIcon> = {
  cadastro: UserPlus, assinatura: BadgeCheck, cancelamento: XCircle, saque: CircleDollarSign, afiliado: Handshake,
};

type ServiceStatus = "online" | "offline" | "degradado" | "desconhecido" | "desconectado";

type MetricsData = {
  cpu?: { uso?: number | null };
  ram?: { usadoGB?: number | null; uso?: number | null };
  disco?: { usadoGB?: number | null; uso?: number | null };
  uptime?: number | null;
  origem?: "real";
};

type HealthData = {
  statusGeral: ServiceStatus;
  services?: Array<{
    slug: string;
    nome: string;
    status: ServiceStatus;
    latencia: number | null;
    icone: string;
  }>;
};

type Evento = {
  tipo?: string;
  icone: string;
  titulo: string;
  descricao: string;
  timestamp: string;
};

const STATUS_COR: Record<ServiceStatus, string> = {
  online: "bg-emerald-500",
  offline: "bg-red-500",
  degradado: "bg-amber-500",
  desconhecido: "bg-gray-400",
  desconectado: "bg-gray-400",
};

const STATUS_LABEL: Record<ServiceStatus, string> = {
  online: "Online",
  offline: "Offline",
  degradado: "Degradado",
  desconhecido: "Desconhecido",
  desconectado: "Não conectado",
};

function MetricCard({
  label,
  valor,
  unidade,
  uso,
}: {
  label: string;
  valor: number | null;
  unidade: string;
  uso: number | null;
}) {
  return (
    <AdminCard className="p-5">
      <p className="text-xs font-medium uppercase tracking-widest text-muted">
        {label}
      </p>
      {valor === null ? (
        <div className="mt-3">
          <p className="text-sm text-muted">Indisponível</p>
        </div>
      ) : (
        <>
          <p className="mt-2 font-display text-2xl font-bold text-foreground">
            {valor}
            <span className="ml-1 text-sm font-normal text-muted">{unidade}</span>
          </p>
          {uso !== null && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>Uso</span>
                <span>{uso}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-border">
                <div
                  className={cn(
                    "h-2 rounded-full transition-all",
                    uso > 85
                      ? "bg-red-500"
                      : uso > 70
                        ? "bg-amber-500"
                        : "bg-[#1F5C3F]",
                  )}
                  style={{ width: `${uso}%` }}
                />
              </div>
              {uso > 85 && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  Uso crítico — considere upgrade
                </p>
              )}
            </div>
          )}
        </>
      )}
    </AdminCard>
  );
}

export function OperacoesShell() {
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [events, setEvents] = useState<Evento[]>([]);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null);

  async function carregar() {
    const [m, h, e] = await Promise.all([
      fetch("/api/admin/system/metrics")
        .then((r) => r.json())
        .catch(() => null),
      fetch("/api/admin/system/health")
        .then((r) => r.json())
        .catch(() => null),
      fetch("/api/admin/system/events")
        .then((r) => r.json())
        .catch(() => null),
    ]);
    setMetrics(m);
    setHealth(h);
    setEvents(e?.eventos ?? []);
    setUltimaAtualizacao(new Date());
  }

  useEffect(() => {
    carregar();
    const interval = setInterval(carregar, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <AdminPageShell
      title="Centro de Operações"
      actions={
        <div className="flex items-center gap-3">
          {ultimaAtualizacao && (
            <p className="text-xs text-muted">
              Atualizado às {ultimaAtualizacao.toLocaleTimeString("pt-BR")}
            </p>
          )}
          <button
            type="button"
            onClick={carregar}
            className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-muted transition hover:text-foreground"
          >
            ↻ Atualizar
          </button>
        </div>
      }
    >
      <div className="space-y-8">
        {health && (
          <div
            className={cn(
              "flex items-center gap-3 rounded-2xl border p-4",
              health.statusGeral === "online"
                ? "border-emerald-500/20 bg-emerald-500/5"
                : health.statusGeral === "offline"
                  ? "border-red-500/20 bg-red-500/5"
                  : "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950",
            )}
          >
            <span
              className={cn(
                "h-3 w-3 rounded-full",
                STATUS_COR[health.statusGeral],
              )}
            />
            <p
              className={cn(
                "text-sm font-semibold",
                health.statusGeral === "online"
                  ? "text-emerald-600"
                  : health.statusGeral === "offline"
                    ? "text-red-600"
                    : "text-amber-900 dark:text-amber-200",
              )}
            >
              {health.statusGeral === "online"
                ? "Todos os sistemas operacionais"
                : health.statusGeral === "offline"
                  ? "Serviço crítico offline"
                  : "Sistema com degradação"}
            </p>
          </div>
        )}

        <div>
          <h2 className="mb-4 font-semibold text-foreground">Servidor</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="CPU"
              valor={metrics?.cpu?.uso ?? null}
              unidade="%"
              uso={metrics?.cpu?.uso ?? null}
            />
            <MetricCard
              label="RAM"
              valor={metrics?.ram?.usadoGB ?? null}
              unidade="GB"
              uso={metrics?.ram?.uso ?? null}
            />
            <MetricCard
              label="Disco"
              valor={metrics?.disco?.usadoGB ?? null}
              unidade="GB"
              uso={metrics?.disco?.uso ?? null}
            />
            <AdminCard className="p-5">
              <p className="text-xs font-medium uppercase tracking-widest text-muted">
                Uptime
              </p>
              {metrics?.uptime != null ? (
                <p className="mt-2 font-display text-2xl font-bold text-foreground">
                  {Math.floor(metrics.uptime / 3600)}h
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted">Indisponível</p>
              )}
            </AdminCard>
          </div>
        </div>

        <div>
          <h2 className="mb-4 font-semibold text-foreground">
            Integrações e serviços
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {health?.services?.map((service) => (
              <AdminCard
                key={service.slug}
                className="flex items-center gap-3 p-4"
              >
                {(() => {
                  const I = ICONE_SERVICO[service.slug] ?? Server;
                  return <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-foreground/[0.05] text-foreground"><I className="size-4.5" strokeWidth={1.75} aria-hidden /></span>;
                })()}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {service.nome}
                  </p>
                  {service.latencia && service.latencia > 0 && (
                    <p className="text-xs text-muted">{service.latencia}ms</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      STATUS_COR[service.status],
                    )}
                  />
                  <span
                    className={cn(
                      "text-xs font-medium",
                      service.status === "online"
                        ? "text-emerald-600"
                        : service.status === "offline"
                          ? "text-red-600"
                          : service.status === "degradado"
                            ? "text-amber-900 dark:text-amber-200"
                            : "text-muted",
                    )}
                  >
                    {STATUS_LABEL[service.status]}
                  </span>
                </div>
              </AdminCard>
            ))}
          </div>
        </div>

        <TimelineOperacoes events={events} />
      </div>
    </AdminPageShell>
  );
}

function TimelineOperacoes({ events }: { events: Evento[] }) {
  const pagination = usePremiumPagination(events, 20);
  return (
    <div>
      <h2 className="mb-4 font-semibold text-foreground">
        Timeline — últimas 24h
      </h2>
      {events.length === 0 ? (
        <p className="text-sm text-muted">Nenhum evento nas últimas 24 horas.</p>
      ) : (
        <>
          <div className="space-y-2">
            {pagination.paginatedItems.map((evento, i) => (
              <AdminCard
                key={i + (pagination.page - 1) * 20}
                static
                className="flex items-start gap-3 px-4 py-3"
              >
                {(() => {
                  const I = ICONE_EVENTO[evento.tipo ?? ""] ?? Server;
                  return <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground/[0.05] text-foreground"><I className="size-4" strokeWidth={1.75} aria-hidden /></span>;
                })()}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {evento.titulo}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {evento.descricao}
                  </p>
                </div>
                <p className="shrink-0 text-xs text-muted">
                  {new Date(evento.timestamp).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </AdminCard>
            ))}
          </div>
          {pagination.hasPagination ? (
            <div className="mt-4">
              <PremiumPagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.totalItems}
                onPrevious={pagination.goToPrevious}
                onNext={pagination.goToNext}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
