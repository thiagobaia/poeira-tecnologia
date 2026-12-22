import { encerrarAcessoFerramentas } from "@/actions/conta/painel";
import {
  ABAS_SEM_FATURAMENTO,
  ConfiguracoesShell,
} from "@/components/configuracoes/configuracoes-shell";
import { EncerrarAcessoCard } from "@/components/conta/encerrar-acesso-card";
import { NotificacoesEmailToggle } from "@/components/conta/notificacoes-email-toggle";
import { requireClientAdmin } from "@/lib/auth-guards";
import { carregarDadosConfiguracoesConta } from "@/lib/conta-configuracoes-dados";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function FerramentasConfiguracoesPage() {
  const session = await requireClientAdmin("/conta/ferramentas/configuracoes");
  const [{ perfilUsuario }, user] = await Promise.all([
    carregarDadosConfiguracoesConta({
      userId: session.user.id,
      accountId: session.user.accountId ?? null,
      emailFallback: session.user.email ?? "",
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { notificacoesEmail: true },
    }),
  ]);

  return (
    <ConfiguracoesShell
      perfilUsuario={perfilUsuario}
      abas={ABAS_SEM_FATURAMENTO}
      cardContext="produtos"
      extraConta={
        <NotificacoesEmailToggle
          ativo={user?.notificacoesEmail ?? true}
          descricao="Avisar por e-mail quando uma ferramenta comprada ganhar nova versão."
        />
      }
      extraPerigo={
        <EncerrarAcessoCard
          painelLabel="Ferramentas"
          onConfirm={encerrarAcessoFerramentas}
        />
      }
    />
  );
}
