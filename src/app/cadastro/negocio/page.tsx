import { CadastroFechado } from "@/components/forms/cadastro-fechado";
import { AFILIADO_REF_COOKIE, codigoDoRefCookie, normalizarCodigo } from "@/lib/afiliado-ref";
import { CadastroWizard } from "@/components/forms/cadastro-wizard";
import { auth } from "@/lib/auth";
import { getContaNavFlags } from "@/lib/conta-nav-flags";
import {
  cadastroPermitido,
  getPlatformConfig,
} from "@/lib/platform-config";
import { isNichoValue } from "@/lib/nicho";
import { resolverPlanoParaCadastro } from "@/lib/plans";
import { getSiteBrandLogos } from "@/lib/site-config";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getPlatformConfig();
  return {
    title: "Cadastrar negócio | Poeira Tecnologia",
    description: `Crie sua conta Poeira Tecnologia e teste por ${config.diasTrial} dias sem pagar.`,
  };
}

type CadastroNegocioPageProps = {
  searchParams: Promise<{ plano?: string; ref?: string; nicho?: string }>;
};

export default async function CadastroNegocioPage({
  searchParams,
}: CadastroNegocioPageProps) {
  const { plano: planoId, ref, nicho: nichoParam } = await searchParams;
  // Landings de nicho (ex.: /sistema-para-barbearia) mandam ?nicho= pra pular a escolha.
  const nichoUpper = nichoParam?.toUpperCase();
  const nichoInicial = isNichoValue(nichoUpper) ? nichoUpper : null;
  const cookieStore = await cookies();
  const refCookie = codigoDoRefCookie(cookieStore.get(AFILIADO_REF_COOKIE)?.value);
  const codigoAfiliado = normalizarCodigo(ref) ?? refCookie ?? null;
  const [plano, logos, platformConfig, session] = await Promise.all([
    resolverPlanoParaCadastro(planoId),
    getSiteBrandLogos(),
    getPlatformConfig(),
    auth(),
  ]);

  // Visitante: o cadastro é o rápido, no topo da página do segmento (uma tela só).
  if (!session?.user) {
    // Só repassa o ?ref= que veio na URL: o do cookie já está guardado com a campanha.
    const refUrl = normalizarCodigo(ref);
    const ir = new URLSearchParams();
    if (nichoInicial) ir.set("nicho", nichoInicial.toLowerCase());
    if (refUrl) ir.set("ref", refUrl);
    redirect(ir.size ? `/cadastro?${ir}` : "/cadastro");
  }

  if (session.user.accountId) {
    const flags = await getContaNavFlags(session.user.accountId);
    if (flags.temNicho) redirect("/dashboard");
  }
  // Quem já tem conta (ex.: afiliado) e abre um negócio: fotos reais de fundo.
  const fundos = {
    barbearia: "/home/fotos/barbearia.webp",
    academia: null,
    petshop: "/landing/petshop/fotos/hero-1-a.webp",
    estetica: "/landing/estetica/fotos/hero-2.webp",
  };

  const gate = cadastroPermitido(platformConfig, "nichos");
  if (!gate.permitido) {
    return (
      <CadastroFechado
        titulo={gate.motivo === "manutencao" ? "Em manutenção" : "Cadastros fechados"}
        mensagem={gate.mensagem ?? "Cadastros temporariamente fechados."}
      />
    );
  }

  return (
    <CadastroWizard
      plano={
        plano
          ? {
              id: plano.id,
              nome: plano.nome,
              preco: plano.preco.toString(),
            }
          : null
      }
      logos={logos}
      fundos={fundos}
      codigoAfiliado={codigoAfiliado}
      diasTrial={platformConfig.diasTrial}
      nichosDisponiveis={platformConfig.nichosDisponiveis}
      nichoInicial={nichoInicial}
      usuarioLogado={
        session?.user
          ? {
              nome: session.user.name ?? "",
              email: session.user.email ?? "",
            }
          : null
      }
    />
  );
}
