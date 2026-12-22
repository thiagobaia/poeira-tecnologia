"use client";

import {
  BarChart3,
  BookOpen,
  ChevronsUpDown,
  Images,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  Store,
  TicketPercent,
  UserPlus,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Avatar, type UsuarioMenu } from "@/components/afiliados/painel/avatar";
import { TemaBotao } from "@/components/afiliados/painel/tema-botao";
import type { OutroPainel } from "@/lib/painel-da-pessoa";

type Item = { href: string; rotulo: string; icone: LucideIcon; tour?: string };

export const BASE = "/afiliados/painel";

const GRUPOS: Array<{ rotulo: string | null; itens: Item[] }> = [
  {
    rotulo: null,
    itens: [
      { href: BASE, rotulo: "Início", icone: LayoutDashboard },
      { href: `${BASE}/links`, rotulo: "Links", icone: Link2 },
      { href: `${BASE}/campanhas`, rotulo: "Campanhas", icone: BarChart3 },
    ],
  },
  {
    rotulo: "Clientes",
    itens: [
      { href: `${BASE}/indicacoes`, rotulo: "Indicados", icone: Users },
      { href: `${BASE}/cupons`, rotulo: "Cupons", icone: TicketPercent, tour: "nav-cupons" },
      { href: `${BASE}/leads`, rotulo: "Leads", icone: UserPlus },
    ],
  },
  {
    rotulo: "Dinheiro",
    itens: [
      { href: `${BASE}/comissoes`, rotulo: "Comissões", icone: ReceiptText },
      { href: `${BASE}/saques`, rotulo: "Saques", icone: Wallet, tour: "nav-saques" },
    ],
  },
  {
    rotulo: "Divulgar",
    itens: [
      { href: `${BASE}/materiais`, rotulo: "Materiais", icone: Images },
      { href: `${BASE}/como-funciona`, rotulo: "Como funciona", icone: BookOpen },
    ],
  },
];

/**
 * Barra lateral do afiliado (mesmas classes da Central). Abaixo de 900px vira
 * barra no topo com menu. Rodapé: conta, painel do negócio (se houver) e Sair.
 */
export function BarraAfiliado({
  logo,
  logoEscuro,
  tema,
  nome,
  detalhe,
  usuario,
  outroPainel,
}: {
  logo: string;
  logoEscuro: string;
  tema: "claro" | "escuro";
  nome: string;
  detalhe: string;
  usuario: UsuarioMenu;
  outroPainel: OutroPainel | null;
}) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  const ativo = (href: string) => (href === BASE ? caminho === BASE : caminho.startsWith(href));

  return (
    <aside className="cx-lateral" data-aberto={aberto ? "true" : "false"}>
      <div className="cx-lateral-topo">
        <Link href={BASE} className="cx-logo" aria-label="Poeira Tecnologia Afiliados · Início">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cx-logo-claro" src={logo} alt="Poeira Tecnologia" width={779} height={261} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cx-logo-escuro" src={logoEscuro} alt="" aria-hidden="true" width={779} height={261} />
        </Link>
        <div className="cx-lateral-topo-acoes">
          <TemaBotao inicial={tema} />
          <button
            type="button"
            className="cx-menu-botao"
            aria-expanded={aberto}
            aria-controls="af-navegacao"
            data-tour="menu-conta"
            onClick={() => setAberto((a) => !a)}
          >
            {aberto ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            <span className="cx-so-leitor">{aberto ? "Fechar menu" : "Abrir menu"}</span>
          </button>
        </div>
      </div>

      <div
        className="cx-lateral-corpo"
        id="af-navegacao"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setAberto(false);
        }}
      >
        <div className="cx-negocio">
          <span className="cx-negocio-nome">{nome}</span>
          <span className="cx-negocio-detalhe">{detalhe}</span>
        </div>

        <nav aria-label="Afiliados" className="cx-nav">
          {GRUPOS.map((g, i) => (
            <div key={i} className="cx-nav-grupo">
              {g.rotulo ? <p className="cx-nav-rotulo">{g.rotulo}</p> : null}
              <ul>
                {g.itens.map(({ href, rotulo, icone: I, tour }) => (
                  <li key={href}>
                    <Link href={href} className="cx-nav-item" aria-current={ativo(href) ? "page" : undefined} data-tour={tour}>
                      <I size={20} strokeWidth={1.8} aria-hidden="true" />
                      <span>{rotulo}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <MenuContaAfiliado usuario={usuario} outroPainel={outroPainel} />
      </div>
    </aside>
  );
}

function MenuContaAfiliado({ usuario, outroPainel }: { usuario: UsuarioMenu; outroPainel: OutroPainel | null }) {
  const [aberto, setAberto] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!aberto) return;
    menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    const itens = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = itens.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      setAberto(false);
      botao.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      itens[(i + 1) % itens.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      itens[(i - 1 + itens.length) % itens.length]?.focus();
    } else if (e.key === "Tab") setAberto(false);
  }

  return (
    <div className="cx-conta" ref={raiz}>
      {aberto ? (
        <div className="cx-conta-menu" role="menu" id={id} aria-label="Conta" ref={menu} onKeyDown={teclas}>
          <div className="cx-conta-menu-topo" role="presentation">
            <Avatar u={usuario} tamanho={40} />
            <span className="cx-conta-menu-quem">
              <span className="cx-conta-nome">{usuario.nome}</span>
              <span className="cx-conta-email">{usuario.email}</span>
            </span>
          </div>
          <Link href={`${BASE}/configuracoes`} role="menuitem" className="cx-conta-item" onClick={() => setAberto(false)}>
            <Settings size={18} strokeWidth={1.9} aria-hidden="true" />
            Configurações
          </Link>
          {outroPainel ? (
            <Link href={outroPainel.href} role="menuitem" className="cx-conta-item" onClick={() => setAberto(false)}>
              <Store size={18} strokeWidth={1.9} aria-hidden="true" />
              {outroPainel.label}
            </Link>
          ) : null}
          <span className="cx-conta-sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="cx-conta-item cx-conta-item--sair"
            disabled={saindo}
            onClick={() => {
              setSaindo(true);
              void signOut({ callbackUrl: "/" });
            }}
          >
            <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
            {saindo ? "Saindo…" : "Sair"}
          </button>
        </div>
      ) : null}
      <button
        ref={botao}
        type="button"
        className="cx-conta-botao"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        onClick={() => setAberto((a) => !a)}
      >
        <Avatar u={usuario} />
        <span className="cx-conta-quem">
          <span className="cx-conta-nome">{usuario.nome}</span>
          <span className="cx-conta-email">{usuario.email}</span>
        </span>
        <ChevronsUpDown size={16} className="cx-conta-seta" aria-hidden="true" />
      </button>
    </div>
  );
}
