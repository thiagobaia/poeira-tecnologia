import { NovoAgendamentoBotao, PasseioMaisPet } from "@/components/tenant/passeio-mais-pet";
import { PetAlertaInline } from "@/components/tenant/pets/pet-alerta-inline";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PetAvatar } from "@/components/tenant/pets/pet-avatar";
import { Panel } from "@/components/ui/panel";
import { formatarDataCurta, formatarHora, toDateKeyBR } from "@/lib/agenda-date";
import { requireTenantUser } from "@/lib/auth-guards";
import { cn } from "@/lib/cn";
import { ocupaVaga } from "@/lib/passeio-turno";
import { turnosDePasseio, type TurnoPasseio } from "@/lib/passeios-grupo";
import { resolveTenantHref } from "@/lib/tenant-href";
import { getTenantBasePath } from "@/lib/tenant-paths";
import { resolveQueryScope } from "@/lib/unidade-scope";
import type { Metadata } from "next";
import { Dog } from "lucide-react";
import { headers } from "next/headers";

export const metadata: Metadata = { title: "Passeios em grupo" };

const DIAS = 7;

/** Passeios em grupo dos próximos 7 dias: cada turno com vagas, pets e alertas. */
export default async function PasseiosPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const { tenant } = await params;
  const { account } = await requireTenantUser(tenant);
  const headersList = await headers();
  const basePath = getTenantBasePath(tenant, headersList, headersList.get("host"));
  const { unidadeId } = await resolveQueryScope(account.id);
  const hojeKey = toDateKeyBR(new Date());
  const agoraHora = formatarHora(new Date());
  const turnos = unidadeId ? await turnosDePasseio(unidadeId, hojeKey, DIAS) : [];

  const porDia = new Map<string, TurnoPasseio[]>();
  for (const t of turnos) porDia.set(t.dateKey, [...(porDia.get(t.dateKey) ?? []), t]);

  return (
    <main>
      <section>
        <PageHeader
          title="Passeios em grupo"
          actions={
            <div className="acoes-linha flex items-center gap-2">
              <Button href={resolveTenantHref(basePath, "/catalogo")} variant="secondary">
                Vagas por passeio
              </Button>
              <NovoAgendamentoBotao tenantSlug={tenant} />
            </div>
          }
        />

        {turnos.length === 0 ? (
          <Panel>
            <EmptyState
              icone={<Dog strokeWidth={1.75} />}
              titulo={`Nenhum passeio nos próximos ${DIAS} dias`}
              texto="Quando um tutor agendar pelo site, ou você marcar na agenda, o passeio aparece aqui."
            />
          </Panel>
        ) : (
          <div className="space-y-6">
            {[...porDia.entries()].map(([dia, lista]) => (
              <Panel
                key={dia}
                title={
                  <span className="first-letter:uppercase">
                    {dia === hojeKey ? "Hoje" : formatarDataCurta(dia).replace(/ de \d{4}$/, "")}
                  </span>
                }
                padded={false}
              >
                <ul className="grid gap-7 px-5 pb-6 pt-2 sm:px-6">
                  {lista.map((t) => {
                    const livres = t.capacidade - t.ocupados;
                    const passou = t.dateKey === hojeKey && t.hora <= agoraHora;
                    return (
                      <li key={t.chave}>
                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                          <div className="flex min-w-0 items-center gap-4">
                            <p className="text-[34px] leading-none tracking-[-0.045em] tabular-nums">{t.hora}</p>
                            <div className="min-w-0">
                              <p className="truncate text-[17px] font-medium">{t.servicoNome}</p>
                              <p className="text-sm text-aco">com {t.profissionalNome}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-[15px] tabular-nums">
                                {t.ocupados} de {t.capacidade} pets
                              </p>
                              <p className="text-sm text-aco">
                                {livres <= 0 ? "Lotado" : `${livres} ${livres === 1 ? "vaga" : "vagas"}`}
                              </p>
                            </div>
                            <PasseioMaisPet
                              tenantSlug={tenant}
                              cheio={livres <= 0 || passou}
                              rotulo={`Pôr pet no passeio das ${t.hora}`}
                              prefill={{
                                servicoIds: t.servicoId ? [t.servicoId] : [],
                                dateKey: t.dateKey,
                                horaInicio: t.hora,
                                profissionalId: t.profissionalId,
                              }}
                            />
                          </div>
                        </div>
                        <ul className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                          {t.pets.map((pet) => (
                            <li
                              key={pet.agendamentoId}
                              className={cn("rounded-[22px] bg-[var(--trilho)] p-3.5", !ocupaVaga(pet.status) && "opacity-55")}
                            >
                              <div className="flex items-center gap-3">
                                <PetAvatar nome={pet.petNome} fotoUrl={pet.petFoto} />
                                <div className="min-w-0">
                                  <p className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-medium">{pet.petNome}</span>
                                    <span className="text-sm text-aco">
                                      {ocupaVaga(pet.status) ? pet.petRaca : "cancelado"}
                                    </span>
                                  </p>
                                  <p className="flex flex-wrap gap-x-2 text-sm text-aco">
                                    <span>{pet.tutorNome}</span>
                                    <span className="whitespace-nowrap tabular-nums">{pet.tutorTelefone}</span>
                                  </p>
                                </div>
                              </div>
                              <PetAlertaInline alergias={pet.alergias} observacoes={pet.observacoes} className="mt-2.5" />
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
