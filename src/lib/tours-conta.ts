import type { PainelTourPasso } from "@/lib/painel-tour";

/**
 * Passo a passo dos painéis da conta Poeira Tecnologia. Cada usuário vê cada um uma vez
 * (concluir ou pular grava a chave em `users.toursVistos`).
 */
export const TOURS_CONTA = [
  "conta-negocio",
  "conta-ferramentas",
  "conta-servicos",
  "conta-afiliados",
] as const;

export type TourContaChave = (typeof TOURS_CONTA)[number];

/**
 * Painel ainda não ativado mostra o "convite" (onde ativar) com chave
 * própria — ao ativar, o passo a passo completo ainda aparece uma vez.
 */
export function chaveTourEfetiva(chave: TourContaChave, ativo: boolean): string {
  return ativo ? chave : `${chave}-convite`;
}

export function isChaveTourValida(valor: string): boolean {
  return TOURS_CONTA.some(
    (c) => valor === c || valor === `${c}-convite`,
  );
}

const MENU = "No celular, fica no botão de menu, no canto de cima.";


export function montarTourConta(
  chave: TourContaChave,
  opts: { ativo: boolean },
): PainelTourPasso[] {
  switch (chave) {
    case "conta-negocio":
      if (!opts.ativo) {
        return [
          {
            alvo: "ativar-painel",
            titulo: "Ative o painel do seu negócio",
            texto:
              "Escolha a solução do seu negócio — barbearia, estética ou pet shop — e teste grátis. Agenda, clientes e site prontos.",
          },
        ];
      }
      return [
        {
          alvo: "acessar-unidade",
          titulo: "Sua unidade",
          texto:
            "Toque em Acessar pra abrir o site da sua unidade. Lá você entra no painel dela com este mesmo e-mail e senha.",
        },
        {
          alvo: "nav-plano",
          alvoMobile: "menu-conta",
          titulo: "Plano e pagamentos",
          texto: "Seu plano, pacotes e pagamentos ficam aqui no menu.",
          dicaMobile: MENU,
        },
        {
          alvo: "nav-suporte",
          alvoMobile: "menu-conta",
          titulo: "Suporte",
          texto: "Travou em alguma coisa? Fale com a gente por aqui.",
          dicaMobile: MENU,
        },
      ];

    case "conta-ferramentas":
      return opts.ativo
        ? [
            {
              alvo: "nav-minhas-ferramentas",
              alvoMobile: "menu-conta",
              titulo: "Minhas Ferramentas",
              texto: "Todas as suas ferramentas, sempre na última versão.",
              dicaMobile: MENU,
            },
          ]
        : [
            {
              alvo: "ativar-painel",
              titulo: "Ative o painel de Ferramentas",
              texto:
                "Aqui ficam as ferramentas digitais que você comprar na Poeira Tecnologia. Toque em Ativar pra liberar o painel.",
            },
          ];

    case "conta-servicos":
      return opts.ativo
        ? [
            {
              alvo: "nav-meus-contratos",
              alvoMobile: "menu-conta",
              titulo: "Meus Contratos",
              texto: "Cada serviço contratado, com status e mensagens.",
              dicaMobile: MENU,
            },
          ]
        : [
            {
              alvo: "ativar-painel",
              titulo: "Ative o painel de Serviços",
              texto:
                "Aqui você contrata e acompanha serviços feitos pela equipe Poeira Tecnologia. Toque em Ativar pra liberar o painel.",
            },
          ];

    case "conta-afiliados":
      return opts.ativo
        ? [
            {
              alvo: "nav-cupons",
              alvoMobile: "menu-conta",
              titulo: "Cupons e link",
              texto:
                "Crie cupons de desconto e compartilhe seu link. Cada indicação ativa vira comissão todo mês.",
              dicaMobile: MENU,
            },
            {
              alvo: "nav-saques",
              alvoMobile: "menu-conta",
              titulo: "Saques",
              texto: "Quando a comissão ficar disponível, você saca por aqui.",
              dicaMobile: MENU,
            },
          ]
        : [
            {
              alvo: "ativar-painel",
              titulo: "Crie seu código de afiliado",
              texto:
                "Indique a Poeira Tecnologia e ganhe comissão recorrente. Crie seu código aqui pra ativar o painel.",
            },
          ];
  }
}
