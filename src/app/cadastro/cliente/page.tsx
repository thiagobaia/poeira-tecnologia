import { CriarContaRapida } from "@/components/auth/criar-conta-rapida";
import { CadastroFechado } from "@/components/forms/cadastro-fechado";
import {
  cadastroPermitido,
  getPlatformConfig,
} from "@/lib/platform-config";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroPublico, PaginaPublica } from "@/components/publico/pagina-publica";

export const metadata: Metadata = {
  title: "Conta para ferramentas e serviços | Poeira Tecnologia",
  description:
    "Crie uma conta avulsa para comprar ferramentas digitais e contratar serviços.",
};

export default async function CadastroClientePage() {
  const platformConfig = await getPlatformConfig();
  const gate = cadastroPermitido(platformConfig, "cliente");
  if (!gate.permitido) {
    return (
      <CadastroFechado
        titulo={gate.motivo === "manutencao" ? "Em manutenção" : "Cadastros fechados"}
        mensagem={gate.mensagem ?? "Cadastros temporariamente fechados."}
      />
    );
  }

  return (
    <PaginaPublica tema="ambar">
      <HeroPublico
        eyebrow="Ferramentas e serviços"
        titulo={
          <>
            Sua conta pra comprar e <span className="pp-destaque">acompanhar pedidos.</span>
          </>
        }
        sub="Sem montar sistema nem site: só o essencial pra baixar ferramentas e acompanhar contratos. Leva menos de um minuto."
        aside={
          <div className="pp-cartao-claro">
            <CriarContaRapida destino="/conta" textoBotao="Criar minha conta" />
            <p style={{ marginTop: 20, textAlign: "center", color: "var(--on-light-2)" }}>
              Já tem conta?{" "}
              <Link href="/login" className="pp-link">
                Entrar
              </Link>
            </p>
          </div>
        }
      >
        <ul className="pp-checks">
          <li>
            <strong>Arquivos e atualizações</strong> sempre na sua conta
          </li>
          <li>
            <strong>Contratos de serviço</strong> com status e mensagens
          </li>
          <li>
            <strong>Pagamento seguro</strong> pelo Mercado Pago
          </li>
        </ul>
        <div className="pp-acoes">
          <Link href="/ferramentas" className="pp-btn pp-btn--fantasma">
            Ver ferramentas
          </Link>
          <Link href="/servicos#orcamento" className="pp-btn pp-btn--fantasma">
            Pedir orçamento sem conta
          </Link>
        </div>
      </HeroPublico>
    </PaginaPublica>
  );
}
