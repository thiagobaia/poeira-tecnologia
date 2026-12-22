/**
 * Pedido de serviço sob medida (LeadServico): chega como lead → orçamento →
 * checkout Poeira Tecnologia (LinkCheckout tipo SERVICO) → pago. A etapa sai do status
 * gravado e do status do link de pagamento (o link é a fonte do "pago").
 */

export const PRAZOS_PEDIDO = ["Sem pressa", "Em até 1 mês", "Em até 2 semanas", "Urgente: esta semana"] as const;

export type EtapaPedido = "novo" | "orcamento" | "checkout" | "pago" | "perdido";

export const ETAPAS_PEDIDO: { id: EtapaPedido; rotulo: string }[] = [
  { id: "novo", rotulo: "Novos" },
  { id: "orcamento", rotulo: "Orçamento" },
  { id: "checkout", rotulo: "Aguardando pagamento" },
  { id: "pago", rotulo: "Pagos" },
  { id: "perdido", rotulo: "Perdidos" },
];

type PedidoBase = {
  status: string;
  orcamentoValor: unknown;
  linkCheckout: { status: string } | null;
};

export function etapaPedido(p: PedidoBase): EtapaPedido {
  if (p.status === "PERDIDO") return "perdido";
  const link = p.linkCheckout?.status ?? null;
  if (p.status === "PAGO" || link === "PAGO") return "pago";
  if (link === "ABERTO" || link === "PENDENTE" || link === "RECUSADO") return "checkout";
  if (p.orcamentoValor != null) return "orcamento";
  return "novo";
}

/** Como o cliente lê a etapa na Central. */
export function rotuloEtapaCliente(e: EtapaPedido, link: { status: string } | null): string {
  if (e === "novo") return "Recebido";
  if (e === "orcamento") return link && (link.status === "EXPIRADO" || link.status === "CANCELADO") ? "Link venceu" : "Orçando";
  if (e === "checkout") return link?.status === "PENDENTE" ? "Pagamento em análise" : "Orçamento pronto";
  if (e === "pago") return "Pago";
  return "Encerrado";
}

/** Rótulo do status do link de checkout no admin. */
export function rotuloStatusLink(status: string): string {
  switch (status) {
    case "ABERTO":
      return "Aguardando o cliente";
    case "PENDENTE":
      return "Pagamento em análise";
    case "PAGO":
      return "Pago";
    case "RECUSADO":
      return "Cartão recusado";
    case "CANCELADO":
      return "Cancelado";
    case "EXPIRADO":
      return "Link venceu";
    default:
      return status;
  }
}
