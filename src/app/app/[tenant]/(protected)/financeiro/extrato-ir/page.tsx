import { buscarDadosExtratoIR } from "@/actions/tenant/extrato-ir";
import { ExtratoIRView } from "@/components/tenant/extrato-ir-view";
import { requireTenantUser } from "@/lib/auth-guards";

type ExtratoIRPageProps = {
  params: Promise<{ tenant: string }>;
  searchParams: Promise<{ ano?: string; mes?: string }>;
};

function buildAnosDisponiveis() {
  const anoAtual = new Date().getFullYear();
  return Array.from({ length: 5 }, (_, index) => anoAtual - 2 + index);
}

export default async function ExtratoIRPage({
  params,
  searchParams,
}: ExtratoIRPageProps) {
  const { tenant } = await params;
  const { ano, mes } = await searchParams;
  await requireTenantUser(tenant);

  const anoSelecionado = ano ? Number(ano) : new Date().getFullYear();
  const mesSelecionado = mes ? Number(mes) : null;

  const dados = await buscarDadosExtratoIR(
    tenant,
    anoSelecionado,
    mesSelecionado,
  );

  return (
    <main>
      <section>
        <ExtratoIRView
          tenantSlug={tenant}
          dadosIniciais={dados}
          anosDisponiveis={buildAnosDisponiveis()}
        />
      </section>
    </main>
  );
}
