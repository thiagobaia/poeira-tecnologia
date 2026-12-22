import { HeroCadastro, type VarianteHome } from "@/components/home/nova/hero-cadastro";
import { HomeProvider, type OfertaHome } from "@/components/home/nova/home-estado";
import "@/components/home/nova/nova-home.css";
import "./cadastro.css";
import { TopoMarca } from "@/components/layout/topo-marca";
import { auth } from "@/lib/auth";
import { obterAncoraFundador, obterLoteAtivo } from "@/lib/fundador-lotes";
import type { NichoHome } from "@/lib/home-nicho";
import { getPlatformConfig, nichoAceitaCadastro } from "@/lib/platform-config";
import { recursosLigados } from "@/lib/recursos";
import { getSiteBrandLogos } from "@/lib/site-config";
import { MARCA } from "@/marca";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: `Criar conta grátis | ${MARCA.empresa}` },
  description: "Nome do negócio, e-mail e senha. Seu sistema fica pronto na hora, sem cartão.",
};

const TODOS: NichoHome[] = ["BARBEARIA", "PETSHOP", "ESTETICA"];
/** ?nicho= que os botões da one page mandam. */
const DA_URL: Record<string, NichoHome> = { barbearia: "BARBEARIA", petshop: "PETSHOP", "pet-shop": "PETSHOP", estetica: "ESTETICA" };
const VARIANTE: Record<NichoHome, VarianteHome> = { BARBEARIA: "barbearia", PETSHOP: "petshop", ESTETICA: "estetica" };

/** Cadastro numa tela só: nome, e-mail, senha e o tipo do negócio, com o site dele aparecendo ao lado. */
export default async function Cadastro({ searchParams }: { searchParams: Promise<{ nicho?: string }> }) {
  const [session, config, logos, recursos, ancora, { nicho }] = await Promise.all([
    auth(),
    getPlatformConfig(),
    getSiteBrandLogos(),
    recursosLigados(),
    obterAncoraFundador().catch(() => null),
    searchParams,
  ]);
  if (session?.user) redirect("/conta");

  const nichos = TODOS.filter((n) => nichoAceitaCadastro(config, n) && (MARCA.nichos as readonly string[]).includes(n));
  const lotes: OfertaHome["lotes"] = {};
  for (const n of nichos) {
    const l = await obterLoteAtivo(n).catch(() => null);
    if (l && l.vagasRestantes > 0) lotes[n] = { preco: l.preco, lote: l.lote, vagasRestantes: l.vagasRestantes };
  }
  const pedido = nicho ? DA_URL[nicho.toLowerCase()] : undefined;
  const fixo = pedido && nichos.includes(pedido) ? pedido : nichos.length === 1 ? nichos[0]! : null;
  const oferta: OfertaHome = { ancora, lotes, diasTrial: config.diasTrial, nichos, logado: null };

  return (
    <HomeProvider oferta={oferta} nichoFixo={fixo} cadastroAbertoInicial>
      <main className="nh nh-cadastro" data-variante={fixo ? VARIANTE[fixo] : "home"}>
        <HeroCadastro variante={fixo ? VARIANTE[fixo] : "home"} topo={<TopoMarca logo={logos.logoTextoBranco} recursos={recursos} />} direto />
      </main>
    </HomeProvider>
  );
}
