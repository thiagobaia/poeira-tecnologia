"use client";

import { useMenuRecolhido } from "@/components/layout/menu-recolhido";
import { MarcaNegocio, UnidadeSeletor, type UnidadeItem } from "@/components/layout/unidade-seletor";
import { cn } from "@/lib/cn";
import type { ContadorMenu, ContadoresMenu } from "@/lib/contadores-menu";
import { MODULOS_FIXOS } from "@/lib/modulos-unidade";
import { isNichoPetshop } from "@/lib/nicho";
import {
  ocultaProfissionaisSidebar,
  vocabDe,
} from "@/lib/nicho-vocabulario";
import { iconeAtendimentoDoNicho } from "@/lib/segment-assets";
import { resolveTenantHref } from "@/lib/tenant-href";
import {
  BedDouble,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Dog,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  type LucideIcon,
  MessageCircle,
  PawPrint,
  QrCode,
  Repeat,
  Settings,
  ShoppingBag,
  Star,
  Target,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)]";

type SidebarItem = {
  subpath: string;
  label: string;
  icone?: LucideIcon;
  exact?: boolean;
  externo?: boolean;
};

type SidebarGrupo = {
  id: string;
  /** Título do grupo (11px, maiúsculas). */
  rotulo: string;
  itens: SidebarItem[];
};

/** Ícone de linha por destino. */
const ICONE_POR_SUBPATH: Record<string, LucideIcon> = {
  "/painel": LayoutDashboard,
  "/agenda": CalendarDays,
  "/clientes": Users,
  "/conversas": MessageCircle,
  "/profissionais": UserRound,
  "/pets": PawPrint,
  "/passeios": Dog,
  "/hospedagem": BedDouble,
  "/catalogo": ShoppingBag,
  "/clube": Repeat,
  "/financeiro": Wallet,
  "/metas": Target,
  "/avaliacoes": Star,
  "/meu-site": Globe,
  "/divulgar": QrCode,
};

function IconeItem({ item, className }: { item: SidebarItem; className?: string }) {
  const Icone = item.icone ?? ICONE_POR_SUBPATH[item.subpath] ?? ClipboardList;
  return <Icone className={className} strokeWidth={1.6} aria-hidden />;
}

/**
 * Menu em 3 grupos (Dia a dia, Negócio, Divulgar). Com módulos, só aparece
 * o que está ligado; `ativos` null = conta sem o mecanismo (tudo ligado).
 * Dashboard, Configurações e Suporte ficam fora dos grupos.
 */
function buildGrupos(
  ativos: readonly string[] | null,
  nicho?: string | null,
  subSegmento?: string | null,
): SidebarGrupo[] {
  const v = vocabDe(nicho, subSegmento);
  const pet = isNichoPetshop(nicho);
  const barbearia = !pet && nicho !== "ESTETICA";
  const set = ativos ? new Set([...ativos, ...MODULOS_FIXOS]) : null;
  const ligado = (id: string) => !set || set.has(id);
  const so = (cond: boolean, item: SidebarItem) => (cond ? [item] : []);

  // Dog walker chama atendimento de "Passeios": vira "Atendimentos" pra não
  // confundir com o módulo Passeios em grupo.
  const rotuloAtendimentos =
    ligado("passeios") && pet && v.menuAtendimentos === "Passeios"
      ? "Atendimentos"
      : v.menuAtendimentos;

  const diaADia: SidebarItem[] = [
    ...so(ligado("agenda"), { subpath: "/agenda", label: v.menuAgenda }),
    ...so(ligado("atendimentos"), {
      subpath: "/atendimentos",
      label: rotuloAtendimentos,
      icone: iconeAtendimentoDoNicho(nicho, subSegmento),
    }),
    ...so(ligado(pet ? "tutores" : "clientes"), { subpath: "/clientes", label: v.clientes }),
    { subpath: "/conversas", label: "Conversas" },
    ...so(pet && ligado("pets"), { subpath: "/pets", label: "Pets" }),
    ...so(pet && Boolean(set?.has("passeios")), {
      subpath: "/passeios",
      label: "Passeios em grupo",
    }),
    ...so(pet && Boolean(set?.has("hospedagem")), {
      subpath: "/hospedagem",
      label: "Hospedagem",
    }),
  ];

  const negocio: SidebarItem[] = [
    { subpath: "/catalogo", label: "Serviços" },
    ...so(ligado(barbearia ? "planos" : "pacotes"), {
      subpath: "/clube",
      label: "Clube",
    }),
    ...so(ligado("equipe") && !ocultaProfissionaisSidebar(subSegmento), {
      subpath: "/profissionais",
      label: "Equipe",
    }),
    ...so(barbearia || ligado("financeiro"), { subpath: "/financeiro", label: "Financeiro" }),
    { subpath: "/metas", label: "Metas" },
  ];

  const divulgar: SidebarItem[] = [
    { subpath: "/meu-site", label: "Meu Site", exact: true },
    { subpath: "/divulgar", label: "Link e QR code" },
    ...so(ligado("avaliacoes"), { subpath: "/avaliacoes", label: "Avaliações" }),
  ];

  return [
    { id: "dia-a-dia", rotulo: "Dia a dia", itens: diaADia },
    { id: "negocio", rotulo: "Negócio", itens: negocio },
    { id: "divulgar", rotulo: "Divulgar", itens: divulgar },
  ];
}

type TenantSidebarProps = {
  basePath: string;
  accountNome: string;
  nicho?: string | null;
  subSegmento?: string | null;
  /** null = sidebar completa (contas que não passaram pela escolha de modo). */
  modulosAtivos?: readonly string[] | null;
  tenantSlug: string;
  unidades: UnidadeItem[];
  unidadeAtiva: UnidadeItem | null;
  /** Número ao lado de cada item, por destino. */
  contadores?: ContadoresMenu;
};

/** Âncoras do tour de primeira vez do painel (ver lib/painel-tour.ts). */
const TOUR_POR_SUBPATH: Record<string, string> = {
  "/catalogo": "nav-catalogo",
  "/profissionais": "nav-equipe",
  "/agenda": "nav-agenda",
  "/meu-site": "nav-site",
};

const ate99 = (n: number) => (n > 999 ? "999+" : n);

/** Uma linha do menu: ícone, nome e, quando há, o número. */
function LinhaMenu({
  icone,
  rotulo,
  expandida,
  contador,
}: {
  icone: React.ReactNode;
  rotulo: string;
  expandida: boolean;
  contador?: ContadorMenu;
}) {
  return (
    <>
      <span className="grid size-[18px] shrink-0 place-items-center [&_svg]:size-[18px]">{icone}</span>
      <span className={cn("min-w-0 flex-1 truncate", !expandida && "sr-only")}>{rotulo}</span>
      {contador && (expandida || contador.alerta) ? (
        <Contador contador={contador} mini={!expandida} />
      ) : null}
    </>
  );
}

/** Cinza informa; vermelho pede ação. */
function Contador({ contador, mini = false }: { contador: ContadorMenu; mini?: boolean }) {
  return (
    <span
      title={contador.dica}
      data-alerta={contador.alerta ? "" : undefined}
      className={cn(
        "menu-selo grid shrink-0 place-items-center rounded-full font-medium tabular-nums",
        mini ? "absolute right-0.5 top-0.5 h-4 min-w-4 px-1 text-[10px]" : "h-[22px] min-w-[22px] px-1.5 text-xs",
      )}
    >
      <span aria-hidden>{ate99(contador.n)}</span>
      <span className="sr-only">{contador.dica}</span>
    </span>
  );
}

function linkClass(isActive: boolean, expandida: boolean) {
  return cn(
    "menu-linha relative flex shrink-0 items-center rounded-xl text-sm font-medium",
    expandida ? "h-10 gap-3 pl-3 pr-2.5" : "mx-auto size-[42px] justify-center",
    FOCUS_RING,
    isActive && "menu-item-ativo",
  );
}

function subpathMatches(currentPath: string, targetHref: string, exact?: boolean) {
  if (exact) return currentPath === targetHref;
  return currentPath === targetHref || currentPath.startsWith(`${targetHref}/`);
}

/**
 * Itens que apontam pra uma aba do Catálogo (`/catalogo?tab=produtos`): ativos
 * na aba certa ou nas telas dela (`/catalogo/produtos/novo`).
 */
function itemAtivo(
  currentPath: string,
  tabAtual: string | null,
  targetHref: string,
  exact?: boolean,
) {
  const [path, query] = targetHref.split("?");
  // Telas de plano do clube moram em /catalogo/pacotes/...: acendem o Clube.
  const telaDoClube = currentPath.includes("/catalogo/pacotes/");
  if (path.endsWith("/clube")) return currentPath === path || telaDoClube;
  if (telaDoClube) return false;
  if (!query) return subpathMatches(currentPath, path, exact);
  const tabAlvo = new URLSearchParams(query).get("tab");
  if (currentPath === path) return (tabAtual ?? "servicos") === tabAlvo;
  return Boolean(tabAlvo) && currentPath.startsWith(`${path}/${tabAlvo}/`);
}

/** Header (botão ☰ no mobile) abre/fecha a gaveta por este evento. */
export const EVENTO_MENU_MOBILE = "plataforma-menu-mobile";

/** Abre a IA do painel (tenant-chat.tsx). */
export const EVENTO_ABRIR_SUPORTE = "plataforma-abrir-suporte";
/** Suporte com a equipe: leu a resposta / quantas novas há (suporte-aviso.tsx). */
export const EVENTO_SUPORTE_LIDO = "plataforma-suporte-lido";
export const EVENTO_SUPORTE_NOVAS = "plataforma-suporte-novas";

export function TenantSidebar({
  basePath,
  accountNome,
  nicho,
  subSegmento,
  modulosAtivos = null,
  tenantSlug,
  unidades,
  unidadeAtiva,
  contadores = {},
}: TenantSidebarProps) {
  const currentPath = usePathname();
  const tabAtual = useSearchParams().get("tab");
  const [mobileOpen, setMobileOpen] = useState(false);
  const { recolhido, alternar } = useMenuRecolhido();
  // Menu só com ícones: o nome aparece ao lado (fora da lista, que rola).
  const [dica, setDica] = useState<{ texto: string; top: number } | null>(null);
  function mostrarDica(e: React.SyntheticEvent<HTMLElement>) {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>("[data-dica]");
    if (!alvo) return setDica(null);
    const r = alvo.getBoundingClientRect();
    setDica({ texto: alvo.dataset.dica ?? "", top: r.top + r.height / 2 - e.currentTarget.getBoundingClientRect().top });
  }
  const fecharRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  useEffect(() => {
    function alternar() {
      setMobileOpen((open) => !open);
    }
    window.addEventListener(EVENTO_MENU_MOBILE, alternar);
    return () => window.removeEventListener(EVENTO_MENU_MOBILE, alternar);
  }, []);

  // Trocou de página: fecha a gaveta (ajuste no render, sem efeito).
  const rota = `${currentPath}?${tabAtual ?? ""}`;
  const [rotaAnterior, setRotaAnterior] = useState(rota);
  if (rota !== rotaAnterior) {
    setRotaAnterior(rota);
    setMobileOpen(false);
  }

  // Menu aberto no celular: some a barra fixa de ações do Dashboard
  // (globals.css), que fica no body e cobriria o fim do menu.
  useEffect(() => {
    if (mobileOpen) document.documentElement.dataset.menuAberto = "";
    else delete document.documentElement.dataset.menuAberto;
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    requestAnimationFrame(() => fecharRef.current?.focus());

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMobileMenu();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  function closeMobileMenu() {
    setMobileOpen(false);
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>('[data-tour="menu-mobile"]')?.focus(),
    );
  }

  const expandida = !recolhido;
  const painelHref = resolveTenantHref(basePath, "/painel");
  const painelAtivo =
    currentPath === painelHref || currentPath === resolveTenantHref(basePath, "/");
  const configHref = resolveTenantHref(basePath, "/configuracoes");
  const configAtiva = currentPath === configHref;
  const grupos = buildGrupos(modulosAtivos, nicho, subSegmento);
  const siteHref = resolveTenantHref(basePath, "/");

  const painelItem: SidebarItem = { subpath: "/painel", label: "Início" };


  const suporteHref = resolveTenantHref(basePath, "/suporte");
  const suporteAtivo = currentPath === suporteHref;
  const [novasSuporte, setNovasSuporte] = useState(contadores["/suporte"]?.n ?? 0);
  useEffect(() => {
    const ouvir = (e: Event) => setNovasSuporte((e as CustomEvent<number>).detail);
    window.addEventListener(EVENTO_SUPORTE_NOVAS, ouvir);
    return () => window.removeEventListener(EVENTO_SUPORTE_NOVAS, ouvir);
  }, []);
  const contadorSuporte: ContadorMenu | undefined = novasSuporte
    ? { n: novasSuporte, alerta: true, dica: novasSuporte === 1 ? "1 resposta nova do suporte" : `${novasSuporte} respostas novas do suporte` }
    : undefined;

  return (
    <>
      {/* ───────────── Mobile: gaveta ───────────── */}
      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!mobileOpen || undefined}
        inert={!mobileOpen || undefined}
      >
        <div
          className={cn(
            "tenant-drawer-overlay absolute inset-0 bg-black/55 backdrop-blur-[3px] transition-opacity duration-300",
            mobileOpen ? "opacity-100" : "opacity-0",
          )}
          onClick={closeMobileMenu}
          aria-hidden
        />
        <div
          id={drawerId}
          role="dialog"
          aria-modal="true"
          aria-label="Menu do painel"
          className={cn(
            "tenant-drawer absolute inset-y-0 left-0 flex w-[min(86vw,340px)] flex-col overflow-hidden rounded-r-[28px] bg-surface text-foreground",
            "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            mobileOpen
              ? "translate-x-0 shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
              : "-translate-x-full",
          )}
        >
          <div className="flex items-center gap-3 px-5 pb-4 pt-[max(env(safe-area-inset-top),1.25rem)]">
            <MarcaNegocio nicho={nicho} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-balance font-display text-[16px] font-semibold leading-tight">
                {accountNome}
              </p>
              <p className="mt-0.5 text-[12px] text-[color-mix(in_srgb,var(--foreground)_55%,transparent)]">
                Painel do negócio
              </p>
            </div>
            <button
              ref={fecharRef}
              type="button"
              onClick={closeMobileMenu}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--foreground)_8%,transparent)] transition-colors active:bg-[color-mix(in_srgb,var(--foreground)_14%,transparent)]",
                FOCUS_RING,
              )}
              aria-label="Fechar menu"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div className="px-4 pb-3">
            <a
              href={siteHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex h-11 items-center gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--foreground)_12%,transparent)] px-3.5 text-[14px] font-medium transition-colors active:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)]",
                FOCUS_RING,
              )}
            >
              <Globe className="size-4" aria-hidden />
              <span className="flex-1">Ver meu site</span>
              <ExternalLink
                className="size-3.5 text-[color-mix(in_srgb,var(--foreground)_45%,transparent)]"
                aria-hidden
              />
            </a>
          </div>

          <nav
            className="flex-1 overflow-y-auto overscroll-contain px-3 pb-4"
            aria-label="Navegação do painel"
          >
            <ItemGaveta
              item={painelItem}
              href={painelHref}
              ativo={painelAtivo}
            />
            {grupos.map((grupo) =>
              grupo.itens.length > 0 ? (
                <div key={grupo.id} className="mt-5">
                  <p className="px-3 pb-2 text-xs font-medium text-aco">
                    {grupo.rotulo}
                  </p>
                  <div className="flex flex-col gap-1">
                    {grupo.itens.map((item) => {
                      const href = resolveTenantHref(basePath, item.subpath);
                      return (
                        <ItemGaveta
                          key={`${grupo.id}-${item.subpath}`}
                          item={item}
                          href={href}
                          ativo={itemAtivo(currentPath, tabAtual, href, item.exact)}
                          contador={contadores[item.subpath]}
                        />
                      );
                    })}
                  </div>
                </div>
              ) : null,
            )}
          </nav>

          <div className="border-t border-[color-mix(in_srgb,var(--foreground)_10%,transparent)] px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={configHref}
                aria-current={configAtiva ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-2xl text-[14px] font-medium transition-colors",
                  configAtiva
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] active:bg-[color-mix(in_srgb,var(--foreground)_12%,transparent)]",
                  FOCUS_RING,
                )}
              >
                <Settings className="size-[18px]" strokeWidth={1.6} aria-hidden />
                Configurações
              </Link>
              <Link
                href={suporteHref}
                aria-current={suporteAtivo ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center justify-center gap-2 rounded-2xl text-[14px] font-medium transition-colors",
                  suporteAtivo
                    ? "bg-[var(--accent)] text-[var(--accent-contrast)]"
                    : "bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)] active:bg-[color-mix(in_srgb,var(--foreground)_12%,transparent)]",
                  FOCUS_RING,
                )}
              >
                <LifeBuoy className="size-[18px]" strokeWidth={1.6} aria-hidden />
                Suporte
                {contadorSuporte ? <Contador contador={contadorSuporte} mini /> : null}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ───────────── Desktop: sidebar ───────────── */}
      <aside
        data-so-icones={expandida ? undefined : ""}
        className="tenant-sidebar text-foreground max-lg:hidden"
        onMouseOver={mostrarDica}
        onFocus={mostrarDica}
        onMouseLeave={() => setDica(null)}
        onBlur={() => setDica(null)}
      >
        <div className="menu-marca mx-3 mb-2 shrink-0 pb-2.5 pt-3">
          {unidades.length > 1 ? (
            <UnidadeSeletor
              variante="menu"
              recolhido={recolhido}
              unidades={unidades}
              unidadeAtiva={unidadeAtiva}
              basePath={basePath}
              tenantSlug={tenantSlug}
            />
          ) : (
            <Link
              href={painelHref}
              data-dica={accountNome}
              className={cn("flex items-center gap-3 rounded-2xl p-1.5 text-sm text-foreground", recolhido && "justify-center", FOCUS_RING)}
            >
              <MarcaNegocio nicho={nicho} />
              <span className={cn("line-clamp-2 min-w-0 text-balance font-semibold leading-tight", recolhido && "sr-only")}>{accountNome}</span>
            </Link>
          )}
        </div>

        <nav className="flex min-h-0 flex-1 flex-col" aria-label="Navegação do painel">
          <div className="menu-rolagem flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:none]">
            <Link
              href={painelHref}
              data-dica="Início"
              aria-current={painelAtivo ? "page" : undefined}
              className={linkClass(painelAtivo, expandida)}
            >
              <LinhaMenu icone={<IconeItem item={painelItem} />} rotulo="Início" expandida={expandida} />
            </Link>
            {grupos.map((grupo) =>
              grupo.itens.length === 0 ? null : (
                <div key={grupo.id} className={cn("flex shrink-0 flex-col gap-0.5", expandida ? "mt-4" : "mt-2 border-t border-foreground/10 pt-2")}>
                  {expandida ? <p className="px-3 pb-1 text-xs font-medium text-aco">{grupo.rotulo}</p> : null}
                  {grupo.itens.map((item) => {
                    const href = resolveTenantHref(basePath, item.subpath);
                    const isActive = itemAtivo(currentPath, tabAtual, href, item.exact);
                    return (
                      <Link
                        key={`${grupo.id}-${item.subpath}`}
                        href={href}
                        data-dica={item.label}
                        target={item.externo ? "_blank" : undefined}
                        rel={item.externo ? "noopener noreferrer" : undefined}
                        aria-current={isActive ? "page" : undefined}
                        data-tour={TOUR_POR_SUBPATH[item.subpath]}
                        className={linkClass(isActive, expandida)}
                      >
                        <LinhaMenu
                          icone={<IconeItem item={item} />}
                          rotulo={item.label}
                          expandida={expandida}
                          contador={contadores[item.subpath]}
                        />
                      </Link>
                    );
                  })}
                </div>
              ),
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-0.5 px-3 pb-3 pt-2">
            <Link
              href={configHref}
              data-tour="nav-configuracoes"
              data-dica="Configurações"
              aria-current={configAtiva ? "page" : undefined}
              className={linkClass(configAtiva, expandida)}
            >
              <LinhaMenu icone={<Settings strokeWidth={1.6} aria-hidden />} rotulo="Configurações" expandida={expandida} />
            </Link>
            <Link href={suporteHref} data-dica="Suporte" aria-current={suporteAtivo ? "page" : undefined} className={linkClass(suporteAtivo, expandida)}>
              <LinhaMenu icone={<LifeBuoy strokeWidth={1.6} aria-hidden />} rotulo="Suporte" expandida={expandida} contador={contadorSuporte} />
            </Link>
          </div>
        </nav>

        <button
          type="button"
          onClick={alternar}
          aria-expanded={expandida}
          aria-label={expandida ? "Recolher menu" : "Expandir menu"}
          title={expandida ? "Recolher menu" : "Expandir menu"}
          className={cn("menu-aba absolute -right-3 top-1/2 grid h-12 w-6 -translate-y-1/2 place-items-center rounded-full", FOCUS_RING)}
        >
          {expandida ? <ChevronLeft className="size-[15px]" aria-hidden /> : <ChevronRight className="size-[15px]" aria-hidden />}
        </button>

        {dica && !expandida ? (
          <span
            className="pointer-events-none absolute left-full z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-background"
            style={{ top: dica.top }}
            aria-hidden
          >
            {dica.texto}
          </span>
        ) : null}
      </aside>
    </>
  );
}

function ItemGaveta({
  item,
  href,
  ativo,
  contador,
  nativo = false,
}: {
  item: SidebarItem;
  href: string;
  ativo: boolean;
  contador?: ContadorMenu;
  /** Link que sai do painel (outro domínio): <a> comum, sem prefetch. */
  nativo?: boolean;
}) {
  const Tag = nativo ? "a" : Link;
  return (
    <Tag
      href={href}
      target={item.externo ? "_blank" : undefined}
      rel={item.externo ? "noopener noreferrer" : undefined}
      aria-current={ativo ? "page" : undefined}
      className={cn(
        "flex h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-medium transition-colors",
        ativo
          ? "menu-item-ativo"
          : "text-[color-mix(in_srgb,var(--foreground)_85%,transparent)] active:bg-[color-mix(in_srgb,var(--foreground)_7%,transparent)]",
        FOCUS_RING,
      )}
    >
      <IconeItem item={item} className="size-[19px] shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {contador ? <Contador contador={contador} /> : null}
      {item.externo ? (
        <ExternalLink
          className="size-3.5 text-[color-mix(in_srgb,var(--foreground)_40%,transparent)]"
          aria-hidden
        />
      ) : null}
    </Tag>
  );
}
