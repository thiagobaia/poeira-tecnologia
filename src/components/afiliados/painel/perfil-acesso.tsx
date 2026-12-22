"use client";

import { encerrarAcessoAfiliado } from "@/actions/afiliados/painel";
import { ABAS_SEM_FATURAMENTO, ConfiguracoesShell } from "@/components/configuracoes/configuracoes-shell";
import type { PerfilUsuarioConfigUi } from "@/components/configuracoes/types";
import { EncerrarAcessoCard } from "@/components/conta/encerrar-acesso-card";

/** Perfil da pessoa (o mesmo de todos os painéis) e "Encerrar acesso" ao painel de Afiliados. */
export function PerfilEAcesso({ perfilUsuario }: { perfilUsuario: PerfilUsuarioConfigUi }) {
  return (
    <ConfiguracoesShell
      perfilUsuario={perfilUsuario}
      abas={ABAS_SEM_FATURAMENTO}
      extraPerigo={
        <EncerrarAcessoCard
          painelLabel="Afiliados"
          onConfirm={encerrarAcessoAfiliado}
          descricao="Você perderá o acesso ao painel de Afiliados. Seu cadastro e suas comissões não são apagados — você pode reativar entrando em contato com o suporte."
        />
      }
    />
  );
}
