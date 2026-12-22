import {
  gerarMetadataTenant,
  PaginaPublicaTenant,
  type TenantRouteProps,
} from "../pagina-publica";

/**
 * Link direto para o agendamento (campo "link de agendamento" do Google Meu
 * Negócio): a mesma página, já aberta na escolha de serviço. `?origem=` segue
 * na URL.
 */
export function generateMetadata(props: TenantRouteProps) {
  return gerarMetadataTenant(props);
}

export default function TenantAgendarPage(props: TenantRouteProps) {
  return <PaginaPublicaTenant {...props} abrirAgendamento />;
}
