import { ConfiguracoesShell } from "@/components/comercial/configuracoes/configuracoes-shell";
import {
  CONFIG_TABS_ORDER,
  isConfigTab,
  type ConfigTab,
} from "@/components/comercial/configuracoes/tabs";
import { requireComercialOuAdmin } from "@/lib/campanhas";
import { parsePreferenciasComercial } from "@/lib/comercial-preferencias";
import { resolveTemaPanel } from "@/lib/panel-theme";
import { prisma } from "@/lib/prisma";
import { readFileSync } from "node:fs";
import path from "node:path";

type ComercialConfiguracoesPageProps = {
  searchParams: Promise<{ tab?: string }>;
};

function resolverTab(raw: string | undefined): ConfigTab {
  if (raw && isConfigTab(raw)) return raw;
  return CONFIG_TABS_ORDER[0].id;
}

let cachedVersao: string | null = null;
function lerVersao(): string {
  if (cachedVersao != null) return cachedVersao;
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      version?: string;
    };
    cachedVersao = pkg.version ?? "0.0.0";
  } catch {
    cachedVersao = "0.0.0";
  }
  return cachedVersao;
}

export default async function ComercialConfiguracoesPage({
  searchParams,
}: ComercialConfiguracoesPageProps) {
  const sessao = await requireComercialOuAdmin();
  const { tab } = await searchParams;
  const tabInicial = resolverTab(tab);

  const [user, profissional] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: sessao.userId },
      select: {
        nome: true,
        email: true,
        fotoPerfil: true,
        temaPanel: true,
        temaEscuro: true,
      },
    }),
    prisma.profissionalPlataforma.findFirst({
      where: { userId: sessao.userId, ativo: true },
      select: {
        preferencias: true,
        cidade: true,
        estado: true,
        latitude: true,
        longitude: true,
      },
    }),
  ]);

  const buildDate = new Date().toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <ConfiguracoesShell
      nome={user.nome}
      email={user.email}
      fotoPerfil={user.fotoPerfil}
      temaPanel={resolveTemaPanel(user.temaPanel, user.temaEscuro)}
      preferencias={parsePreferenciasComercial(profissional?.preferencias)}
      temProfissional={Boolean(profissional)}
      localizacao={{
        cidade: profissional?.cidade ?? null,
        estado: profissional?.estado ?? null,
        latitude: profissional?.latitude ?? null,
        longitude: profissional?.longitude ?? null,
      }}
      versao={lerVersao()}
      buildDate={buildDate}
      tabInicial={tabInicial}
    />
  );
}
