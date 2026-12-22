import type { Recursos } from "@/lib/recursos";
import {
  BarChart3, BookOpen, Bot, Building2, CloudDownload, FileText, GraduationCap, Handshake, LifeBuoy, Megaphone, Plug,
  MessageCircle, Package, Settings, ToggleRight, Users, Wallet, Wrench, type LucideIcon,
} from "lucide-react";

export type ItemNav = { href: string; rotulo: string; Icone: LucideIcon; tambem?: string[]; aviso?: "whats" | "chamados" | "saques" };
export type GrupoNav = { id: string; titulo: string; itens: ItemNav[] };

/** O menu do admin, em grupos. O trilho mostra os ícones; o topo mostra as páginas do grupo aberto. */
export function gruposNav(b: Recursos): GrupoNav[] {
  const so = <T,>(x: T | false): x is T => Boolean(x);
  const grupos: GrupoNav[] = [
    {
      id: "negocio",
      titulo: "Negócio",
      itens: [
        { href: "/admin", rotulo: "Visão geral", Icone: BarChart3 },
        { href: "/admin/contas", rotulo: "Clientes", Icone: Building2, tambem: ["/admin/clientes", "/admin/dominios", "/admin/pacotes"] },
        { href: "/admin/planos", rotulo: "Planos", Icone: BookOpen },
        { href: "/admin/financeiro", rotulo: "Financeiro", Icone: Wallet, tambem: ["/admin/cortesias", "/admin/dashboard"] },
      ],
    },
    {
      id: "atendimento",
      titulo: "Atendimento",
      itens: [
        { href: "/admin/atendimento", rotulo: "WhatsApp", Icone: MessageCircle, aviso: "whats" },
        { href: "/admin/chamados", rotulo: "Chamados", Icone: LifeBuoy, aviso: "chamados" },
      ],
    },
    {
      id: "crescimento",
      titulo: "Crescimento",
      itens: ([
        b.artigos && { href: "/admin/artigos", rotulo: "Artigos", Icone: FileText },
        b.afiliados && { href: "/admin/afiliados", rotulo: "Afiliados", Icone: Handshake, aviso: "saques" },
        b.campanhas && { href: "/admin/campanhas", rotulo: "Campanhas", Icone: Megaphone },
        b.aulas && { href: "/admin/conteudo", rotulo: "Aulas", Icone: GraduationCap, tambem: ["/admin/aprendizado"] },
        b.ferramentas && { href: "/admin/ferramentas", rotulo: "Ferramentas", Icone: Package },
        b.servicos && { href: "/admin/servicos", rotulo: "Serviços", Icone: Wrench },
        b.ia && { href: "/admin/ia", rotulo: "IA e FAQ", Icone: Bot, tambem: ["/admin/buscas"] },
      ] as (ItemNav | false)[]).filter(so),
    },
    {
      id: "sistema",
      titulo: "Sistema",
      itens: [
        { href: "/admin/conexoes", rotulo: "Conexões", Icone: Plug },
        { href: "/admin/atualizacoes", rotulo: "Atualizações", Icone: CloudDownload },
        { href: "/admin/recursos", rotulo: "Recursos do site", Icone: ToggleRight },
        { href: "/admin/equipe", rotulo: "Equipe", Icone: Users, tambem: ["/admin/profissionais"] },
        { href: "/admin/configuracoes", rotulo: "Configurações", Icone: Settings, tambem: ["/admin/perfil", "/admin/site", "/admin/operacoes"] },
      ],
    },
  ];
  return grupos.filter((g) => g.itens.length > 0);
}

export function itemAtivo(caminho: string, i: ItemNav) {
  if (i.href === "/admin") return caminho === "/admin";
  return [i.href, ...(i.tambem ?? [])].some((p) => caminho === p || caminho.startsWith(`${p}/`));
}
