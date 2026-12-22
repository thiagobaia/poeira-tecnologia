"use client";

import type { SiteBrandLogos } from "@/lib/site-config";
import { applySiteTheme, getStoredSiteTheme } from "@/lib/site-theme";
import { navAuthDeSessao, type NavAuthSnapshot } from "@/lib/visitante-publico";
import { ChevronDown, Menu, X } from "lucide-react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { NavAuth } from "./nav-auth";
import "./site-header.css";

export type SiteHeaderProps = {
  /** Mantido por compatibilidade: a pílula já flutua sobre qualquer topo. */
  heroOverlay?: boolean;
  /**
   * A página abre com uma imagem por baixo do cabeçalho. Sem isso, entra um
   * espaço do tamanho da pílula para o conteúdo não ficar escondido.
   */
  heroEscuro?: boolean;
  logos: SiteBrandLogos;
  /** Sessão resolvida no servidor; sem ela o cabeçalho lê a sessão no navegador. */
  navAuth?: NavAuthSnapshot;
  /** Dias de teste grátis (platform_config). */
  diasTrial?: number;
};

type ItemSolucao = { href: string; titulo: string; sub: string };

const SOLUCOES: { grupo: string; itens: ItemSolucao[] }[] = [
  {
    grupo: "Tenho um negócio",
    itens: [
      { href: "/sistema-para-barbearia", titulo: "Barbearia", sub: "Corte, barba, comissão e clube" },
      { href: "/sistema-para-estetica", titulo: "Estética", sub: "Salão, estética, unhas, sobrancelha e cílios" },
      { href: "/sistema-para-pet-shop", titulo: "Pet shop", sub: "Banho e tosa, hotel, creche e dog walker" },
    ],
  },
];

const LINKS = [
  { href: "/ferramentas", label: "Projetos" },
  { href: "/planos", label: "Planos" },
  { href: "/afiliados", label: "Afiliados" },
  { href: "/artigos", label: "Artigos" },
];

type IdMenu = "solucoes";

/** Menu suspenso acessível: botão com aria-expanded, Esc fecha e devolve o foco. */
function MenuSuspenso({
  id,
  rotulo,
  aberto,
  onAbrir,
  onFechar,
  children,
}: {
  id: IdMenu;
  rotulo: string;
  aberto: boolean;
  onAbrir: (id: IdMenu) => void;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  const painelId = useId();
  const botaoRef = useRef<HTMLButtonElement>(null);
  const caixaRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpar = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  // Mouse: abre com um pequeno atraso e fecha ao sair (só ponteiro fino).
  const entrar = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    limpar();
    timer.current = setTimeout(() => onAbrir(id), 90);
  };
  const sair = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    limpar();
    timer.current = setTimeout(onFechar, 160);
  };

  useEffect(() => limpar, []);

  return (
    <div
      ref={caixaRef}
      className="kh__menu"
      onPointerEnter={entrar}
      onPointerLeave={sair}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberto) {
          e.stopPropagation();
          onFechar();
          botaoRef.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (aberto && !caixaRef.current?.contains(e.relatedTarget as Node)) onFechar();
      }}
    >
      <button
        ref={botaoRef}
        type="button"
        className="kh__link kh__gatilho"
        aria-expanded={aberto}
        aria-controls={painelId}
        onClick={() => (aberto ? onFechar() : onAbrir(id))}
      >
        {rotulo}
        <ChevronDown size={14} aria-hidden className="kh__seta" />
      </button>
      <div id={painelId} className="kh__painel" data-aberto={aberto || undefined} data-menu={id} hidden={!aberto}>
        {children}
      </div>
    </div>
  );
}

function PainelSolucoes({ onIr }: { onIr: () => void }) {
  return (
    <div className="kh-solucoes">
      {SOLUCOES.map((g) => (
        <div key={g.grupo} className="kh-solucoes__grupo">
          <p className="kh-solucoes__titulo">{g.grupo}</p>
          <ul>
            {g.itens.map((i) => (
              <li key={i.titulo}>
                <Link href={i.href} className="kh-solucoes__item" onClick={onIr}>
                  <span className="kh-solucoes__nome">{i.titulo}</span>
                  <span className="kh-solucoes__sub">{i.sub}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SiteHeader({ heroEscuro = false, heroOverlay = false, logos, navAuth: navAuthServer, diasTrial = 7 }: SiteHeaderProps) {
  const { data: sessao } = useSession();
  const navAuth = navAuthServer ?? navAuthDeSessao(sessao?.user);
  const perfil = navAuth.perfil;
  const pathname = usePathname();
  const [compacto, setCompacto] = useState(false);
  const [menu, setMenu] = useState<IdMenu | null>(null);
  const [folha, setFolha] = useState(false);
  const [folhaAberta, setFolhaAberta] = useState<IdMenu | null>(null);
  const folhaRef = useRef<HTMLDivElement>(null);
  const abrirFolhaRef = useRef<HTMLButtonElement>(null);

  const fecharMenu = useCallback(() => setMenu(null), []);
  const fecharFolha = useCallback(() => {
    setFolha(false);
    setFolhaAberta(null);
  }, []);

  const mostrarCatalogo = perfil !== "admin";
  const mostrarAfiliados = perfil === "anonimo" || perfil === "cliente" || perfil === "afiliado";
  const links = LINKS.filter((l) => (l.href === "/afiliados" ? mostrarAfiliados : mostrarCatalogo || l.href === "/artigos"));

  useEffect(() => {
    applySiteTheme(getStoredSiteTheme());
  }, []);

  useEffect(() => {
    const medir = () => setCompacto(window.scrollY > 24);
    medir();
    window.addEventListener("scroll", medir, { passive: true });
    return () => window.removeEventListener("scroll", medir);
  }, []);

  // Trocou de página: fecha tudo (ajuste durante a renderização, sem efeito).
  const [rotaAnterior, setRotaAnterior] = useState(pathname);
  if (rotaAnterior !== pathname) {
    setRotaAnterior(pathname);
    setMenu(null);
    setFolha(false);
  }

  // Clique fora fecha o menu suspenso.
  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest?.(".kh__menu")) setMenu(null);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [menu]);

  // Folha do celular: trava a rolagem, Esc fecha, foco fica dentro.
  useEffect(() => {
    if (!folha) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const botao = abrirFolhaRef.current;
    folhaRef.current?.querySelector<HTMLElement>("button, a")?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fecharFolha();
      if (e.key !== "Tab" || !folhaRef.current) return;
      const focaveis = folhaRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo?.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro?.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = anterior;
      document.removeEventListener("keydown", tecla);
      botao?.focus();
    };
  }, [folha, fecharFolha]);

  const textoTeste = `Testar ${diasTrial} dias`;

  const logo = (
    <Link href="/" className="kh__logo" aria-label="Poeira Tecnologia, página inicial" onClick={fecharFolha}>
      {logos.logoTextoBranco ? (
        <img src={logos.logoTextoBranco} alt="Poeira Tecnologia" width={779} height={261} />
      ) : (
        <span>Poeira Tecnologia</span>
      )}
    </Link>
  );

  const acoes = navAuth.logado ? (
    <NavAuth onDarkHero auth={navAuth} />
  ) : (
    <>
      <Link href="/login" className="kh__link kh__entrar">
        Entrar
      </Link>
      <Link href="/cadastro" className="kh__botao">
        {textoTeste}
      </Link>
    </>
  );

  return (
    <>
      <header className="kh" data-compacto={compacto || undefined}>
        <div className="kh__pilula">
          <div className="kh__esq">{logo}</div>

          <nav className="kh__nav" aria-label="Principal">
            {mostrarCatalogo ? (
              <>
                <MenuSuspenso id="solucoes" rotulo="Soluções" aberto={menu === "solucoes"} onAbrir={setMenu} onFechar={fecharMenu}>
                  <PainelSolucoes onIr={fecharMenu} />
                </MenuSuspenso>
              </>
            ) : null}
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="kh__link" aria-current={pathname === l.href ? "page" : undefined}>
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="kh__dir">
            <div className="kh__acoes">{acoes}</div>
            {navAuth.logado ? null : (
              <Link href="/cadastro" className="kh__botao kh__botao--celular">
                {textoTeste}
              </Link>
            )}
            <button
              ref={abrirFolhaRef}
              type="button"
              className="kh__abrir"
              aria-label="Abrir menu"
              aria-expanded={folha}
              aria-controls="kh-folha"
              onClick={() => setFolha(true)}
            >
              <Menu size={22} aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {heroEscuro || heroOverlay ? null : <div className="kh-espaco" aria-hidden />}

      {folha ? (
        <div
          id="kh-folha"
          ref={folhaRef}
          className="kh-folha"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <div className="kh-folha__topo">
            {logo}
            <button type="button" className="kh__abrir" aria-label="Fechar menu" onClick={fecharFolha}>
              <X size={22} aria-hidden />
            </button>
          </div>
          <nav className="kh-folha__nav" aria-label="Menu do celular">
            {mostrarCatalogo ? (
              <>
                {(["solucoes"] as const).map((id) => (
                  <div key={id} className="kh-folha__grupo">
                    <button
                      type="button"
                      className="kh-folha__link"
                      aria-expanded={folhaAberta === id}
                      aria-controls={`kh-folha-${id}`}
                      onClick={() => setFolhaAberta((a) => (a === id ? null : id))}
                    >
                      Soluções
                      <ChevronDown size={18} aria-hidden className="kh__seta" />
                    </button>
                    <div id={`kh-folha-${id}`} hidden={folhaAberta !== id} className="kh-folha__sub">
                      <PainelSolucoes onIr={fecharFolha} />
                    </div>
                  </div>
                ))}
              </>
            ) : null}
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="kh-folha__link" onClick={fecharFolha}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="kh-folha__base">
            {navAuth.logado ? (
              <NavAuth onDarkHero auth={navAuth} />
            ) : (
              <>
                <Link href="/cadastro" className="kh__botao kh__botao--grande" onClick={fecharFolha}>
                  {textoTeste}
                </Link>
                <Link href="/login" className="kh-folha__entrar" onClick={fecharFolha}>
                  Já tenho conta: entrar
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
