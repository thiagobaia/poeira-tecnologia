import { BotaoWhatsapp } from "@/components/layout/botao-whatsapp";
import { RodapeCeu } from "@/components/layout/rodape-ceu";
import { SiteHeaderWrapper as SiteHeader } from "@/components/layout/site-header-wrapper";
import { BotaoMudarPlano } from "@/components/precos/botao-mudar-plano";
import { SolucoesHero } from "@/components/solucoes/solucoes-hero";
import { OrganizationSchema } from "@/components/seo/organization-schema";
import { Button } from "@/components/ui/button";
import { AccountStatus, SubscriptionStatus } from "@/generated/prisma/client";
import {
  encontrarUltimaAssinaturaAcreditadaEncerrada,
  fimPeriodoPago,
} from "@/lib/assinatura-acesso";
import { auth } from "@/lib/auth";
import {
  avisoCheckoutQueryDeEstado,
  podeAcessarCheckout,
} from "@/lib/checkout-guard";
import { cn } from "@/lib/cn";
import type { EstadoContaCanonico } from "@/lib/estado-conta-canonico";
import { resolverEstadoContaCanonico } from "@/lib/estado-conta-canonico-server";
import { formatarMoeda } from "@/lib/format";
import { nomesDosNichos } from "@/lib/nicho";
import { parsePlanoFeatures } from "@/lib/plan-features";
import { getPlatformConfig } from "@/lib/platform-config";
import { copyHeroPrecos } from "@/lib/precos-hero-copy";
import { prisma } from "@/lib/prisma";
import { resolverPrecosVigentesEmLote } from "@/lib/resolver-preco-vigente";
import { getSiteConfig, resolveSiteBrandLogos } from "@/lib/site-config";
import { navAuthDeSessao } from "@/lib/visitante-publico";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const { diasTrial, nichosDisponiveis } = await getPlatformConfig();
  return {
    title: "Planos e preços | Poeira Tecnologia",
    description: `Planos da Poeira Tecnologia: o sistema para ${nomesDosNichos(nichosDisponiveis)}. Comece com ${diasTrial} dias grátis, sem cartão.`,
    alternates: { canonical: "https://poeira.tech/planos" },
  };
}

export default async function PlanosPage() {
  const [planos, platformConfig, siteConfig, session] = await Promise.all([
    prisma.plan.findMany({
      where: { ativo: true, oculto: false },
      orderBy: { preco: "asc" },
    }),
    getPlatformConfig(),
    getSiteConfig(),
    auth(),
  ]);
  const precosVigentes = await resolverPrecosVigentesEmLote("PLANO", planos);
  const logos = resolveSiteBrandLogos(siteConfig);
  const diasTrial = platformConfig.diasTrial;

  let planoAtivoId: string | null = null;
  let ultimoPlanoId: string | null = null;
  let emTrial = false;
  let checkoutPermitido = true;
  let avisoCheckout: string | null = null;
  let estadoConta: EstadoContaCanonico | null = null;
  let planoNomeHero: string | null = null;
  let diasRestantesTrial: number | null = null;
  let acessoAte: Date | null = null;

  if (session?.user?.accountId) {
    const [account, resolvido] = await Promise.all([
      prisma.account.findUnique({
        where: { id: session.user.accountId },
        include: {
          subscriptions: {
            where: {
              status: {
                in: [SubscriptionStatus.ATIVA, SubscriptionStatus.CANCELADA],
              },
            },
            orderBy: { criadaEm: "desc" },
            select: { planId: true, status: true, mpStatus: true },
          },
        },
      }),
      resolverEstadoContaCanonico(session.user.accountId),
    ]);
    emTrial = account?.status === AccountStatus.TRIAL;
    if (resolvido) {
      estadoConta = resolvido.estado.estado;
      checkoutPermitido = podeAcessarCheckout(estadoConta);
      avisoCheckout = avisoCheckoutQueryDeEstado(estadoConta);
      planoNomeHero = resolvido.estado.planoNome;
      if (estadoConta === "TRIAL") {
        diasRestantesTrial = resolvido.estado.diasRestantes ?? null;
      }

      if (estadoConta === "ATIVO") {
        planoAtivoId =
          account?.subscriptions.find(
            (s) => s.status === SubscriptionStatus.ATIVA,
          )?.planId ?? null;
      } else if (estadoConta === "CANCELADO_COM_ACESSO") {
        ultimoPlanoId =
          account?.subscriptions.find(
            (s) =>
              s.status === SubscriptionStatus.CANCELADA &&
              s.mpStatus === "accredited",
          )?.planId ?? null;
        const ultima = encontrarUltimaAssinaturaAcreditadaEncerrada(
          resolvido.subscriptions,
        );
        acessoAte = ultima ? (fimPeriodoPago(ultima) ?? null) : null;
      }
    }
  }

  const navAuth = navAuthDeSessao(session?.user);
  const mostrarTrial =
    !session?.user ||
    !session.user.accountId ||
    estadoConta == null ||
    estadoConta === "NENHUM_PLANO";

  const hero = copyHeroPrecos({
    estado: mostrarTrial ? null : (estadoConta ?? "NENHUM_PLANO"),
    diasTrial,
    diasRestantesTrial,
    planoNome: planoNomeHero,
    acessoAte,
  });

  return (
    <div className="min-h-full bg-[var(--background)]">
      <OrganizationSchema />
      <SiteHeader heroEscuro logos={logos} navAuth={navAuth} />
      <main>
        {/* 1. Hero: segmentos */}
        <SolucoesHero nichosDisponiveis={platformConfig.nichosDisponiveis} />

        {/* 2. Planos */}
        <section id="planos" className="scroll-mt-20 py-16 sm:py-24">
          <div className="container-page">
            {mostrarTrial ? (
              /* Transição entre os cards de nicho e os planos (visitante). */
              <p className="mx-auto max-w-2xl text-balance text-center font-display text-2xl font-semibold leading-snug tracking-tight text-foreground sm:text-[28px]">
                Você não precisa pagar nada agora. Teste por {diasTrial}{" "}
                {diasTrial === 1 ? "dia" : "dias"}, sem compromisso.
              </p>
            ) : (
              /* Logado: mantém o título conforme o estado da conta. */
              <div className="mx-auto max-w-3xl text-center">
                <h2 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
                  {hero.titulo}
                </h2>
                <p className="mt-5 text-xl font-semibold text-foreground">
                  {hero.subtitulo}
                </p>
                {hero.subtexto ? (
                  <p className="mt-3 text-base leading-relaxed text-muted">
                    {hero.subtexto}
                  </p>
                ) : null}
              </div>
            )}

            {planos.length === 0 ? (
              <div className="mx-auto mt-16 max-w-md rounded-2xl border border-border bg-surface p-10 text-center shadow-card">
                <p className="text-base text-muted">
                  Nenhum plano disponível no momento.
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Você ainda pode criar sua conta e testar por {diasTrial} dias.
                </p>
                <Button href="/cadastro" className="mt-6">
                  Começar grátis — {diasTrial} dias
                </Button>
              </div>
            ) : (
              <div
                className={cn(
                  "mx-auto mt-16 grid max-w-6xl gap-6",
                  planos.length === 1
                    ? "max-w-md"
                    : planos.length === 2
                      ? "sm:grid-cols-2"
                      : "sm:grid-cols-2 lg:grid-cols-3",
                )}
              >
                {planos.map((plano) => {
                  const features = parsePlanoFeatures(plano.features);
                  const vigente = precosVigentes.get(plano.id)!;
                  const precoExibir = vigente.precoFinal;
                  const temPromo =
                    vigente.origem !== "normal" &&
                    vigente.precoFinal !== vigente.precoOriginal;
                  const ehPlanoAtivo =
                    estadoConta === "ATIVO" && planoAtivoId === plano.id;
                  const ehUltimoPlano =
                    estadoConta === "CANCELADO_COM_ACESSO" &&
                    ultimoPlanoId === plano.id;
                  const precoAtivo =
                    planoAtivoId != null
                      ? (precosVigentes.get(planoAtivoId)?.precoFinal ??
                        Number(
                          planos.find((p) => p.id === planoAtivoId)?.preco ?? 0,
                        ))
                      : null;
                  const modoMudanca =
                    estadoConta === "ATIVO" &&
                    !ehPlanoAtivo &&
                    precoAtivo != null
                      ? precoExibir > precoAtivo
                        ? ("upgrade" as const)
                        : precoExibir < precoAtivo
                          ? ("downgrade" as const)
                          : null
                      : null;
                  const ctaLabel = modoMudanca
                    ? modoMudanca === "upgrade"
                      ? "Fazer upgrade"
                      : "Fazer downgrade"
                    : emTrial
                      ? "Escolher este plano"
                      : estadoConta === "CANCELADO" ||
                          estadoConta === "CANCELADO_COM_ACESSO" ||
                          estadoConta === "VENCIDO" ||
                          estadoConta === "NENHUM_PLANO"
                        ? "Assinar este plano"
                        : "Escolher este plano";
                  const seloPromo =
                    vigente.origem === "campanha"
                      ? vigente.nomeCampanha
                        ? `Campanha ${vigente.nomeCampanha}`
                        : "Campanha"
                      : vigente.origem === "promocional_avulso"
                        ? "Promoção"
                        : null;

                  return (
                    <article
                      key={plano.id}
                      className={cn(
                        "relative flex flex-col rounded-3xl border p-8 transition-all duration-300",
                        plano.destaque
                          ? "border-[#1F5C3F] bg-[#1F5C3F] text-white shadow-[0_0_0_1px_#1F5C3F,0_24px_60px_rgba(47,106,247,0.25)] scale-[1.03]"
                          : "border-border bg-surface shadow-card hover:shadow-[0_12px_40px_rgba(0,0,0,0.10)] hover:-translate-y-1",
                      )}
                      style={
                        !plano.destaque
                          ? {
                              background:
                                "linear-gradient(145deg, var(--surface) 60%, color-mix(in srgb, var(--surface) 92%, #1F5C3F 8%) 100%)",
                            }
                          : undefined
                      }
                    >
                      {ehUltimoPlano ? (
                        <span
                          className={cn(
                            "absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-4 py-1 text-xs font-semibold shadow-sm",
                            plano.destaque
                              ? "bg-white text-[#1F5C3F]"
                              : "bg-[#1F5C3F] text-white",
                          )}
                        >
                          Seu último plano
                        </span>
                      ) : plano.destaque ? (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-white px-4 py-1 text-xs font-semibold text-[#1F5C3F] shadow-sm">
                          Mais popular
                        </span>
                      ) : null}

                      <header>
                        <h2
                          className={cn(
                            "font-display text-xl font-bold",
                            plano.destaque ? "text-white" : "text-foreground",
                          )}
                        >
                          {plano.nome}
                        </h2>
                        {temPromo && seloPromo ? (
                          <p
                            className={cn(
                              "mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                              plano.destaque
                                ? "bg-white/20 text-white"
                                : "bg-[var(--marca-operacional)]/15 text-[var(--marca-operacional)]",
                            )}
                          >
                            {seloPromo}
                          </p>
                        ) : null}
                        <p
                          className={cn(
                            "mt-3 text-4xl font-bold tracking-tight tabular-nums",
                            plano.destaque ? "text-white" : "text-foreground",
                          )}
                        >
                          {temPromo ? (
                            <>
                              <span
                                className={cn(
                                  "mr-2 text-lg font-medium line-through tabular-nums",
                                  plano.destaque
                                    ? "text-white/60"
                                    : "text-muted",
                                )}
                              >
                                {formatarMoeda(String(vigente.precoOriginal))}
                              </span>
                              {formatarMoeda(String(precoExibir))}
                            </>
                          ) : (
                            formatarMoeda(String(precoExibir))
                          )}
                          <span
                            className={cn(
                              "text-base font-normal",
                              plano.destaque ? "text-white/70" : "text-muted",
                            )}
                          >
                            /mês
                          </span>
                        </p>
                        <p
                          className={cn(
                            "mt-4 text-sm leading-relaxed",
                            plano.destaque ? "text-white/90" : "text-muted",
                          )}
                        >
                          {plano.descricao}
                        </p>
                      </header>

                      {features.length > 0 ? (
                        <div className="mt-6 flex-1">
                          <ul className="space-y-3">
                            {features.map((feature) => (
                              <li
                                key={feature}
                                className={cn(
                                  "flex items-start gap-3 text-sm",
                                  plano.destaque
                                    ? "text-[rgba(255,255,255,0.9)]"
                                    : "text-[var(--foreground)]",
                                )}
                              >
                                <span
                                  className={cn(
                                    "mt-0.5 shrink-0 text-[10px] leading-5",
                                    plano.destaque
                                      ? "text-[rgba(255,255,255,0.7)]"
                                      : "text-foreground/55",
                                  )}
                                  aria-hidden
                                >
                                  ●
                                </span>
                                <span>{feature}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="mt-6 flex-1" />
                      )}

                      {!session ? (
                        <Button
                          href="/cadastro"
                          className={cn(
                            "mt-8 w-full font-semibold",
                            plano.destaque
                              ? "bg-white !text-[#1F5C3F] hover:bg-white/90"
                              : "bg-[#1F5C3F] text-white hover:bg-[#2558d4]",
                          )}
                        >
                          Começar grátis — {diasTrial} dias
                        </Button>
                      ) : mostrarTrial ? (
                        <Button
                          href={`/cadastro/negocio?plano=${plano.id}`}
                          className={cn(
                            "mt-8 w-full font-semibold",
                            plano.destaque
                              ? "bg-white !text-[#1F5C3F] hover:bg-white/90"
                              : "bg-[#1F5C3F] text-white hover:bg-[#2558d4]",
                          )}
                        >
                          Testar {diasTrial} {diasTrial === 1 ? "dia" : "dias"}{" "}
                          grátis
                        </Button>
                      ) : ehPlanoAtivo ? (
                        <div
                          className={cn(
                            "mt-8 w-full rounded-xl py-3 text-center text-sm font-semibold",
                            plano.destaque
                              ? "bg-white/20 text-white"
                              : "bg-border text-muted",
                          )}
                        >
                          Meu plano
                        </div>
                      ) : (
                        <BotaoMudarPlano
                          planId={plano.id}
                          planoNome={plano.nome}
                          destaque={plano.destaque}
                          checkoutPermitido={checkoutPermitido}
                          avisoCheckout={avisoCheckout}
                          label={ctaLabel}
                          modoMudanca={modoMudanca}
                          planoAtualId={planoAtivoId}
                          campanhaId={vigente.campanhaId ?? null}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <p className="mx-auto mt-12 max-w-2xl text-center text-sm text-muted">
              Precisa de algo personalizado?{" "}
              <a
                href="mailto:thiagosb.py@gmail.com"
                className="font-medium text-[#1F5C3F] underline-offset-4 hover:underline"
              >
                Fale conosco
              </a>
            </p>
          </div>
        </section>
      </main>
      <RodapeCeu logos={logos} redes={siteConfig.redesSociais} topo="claro" />
      <BotaoWhatsapp />
    </div>
  );
}
