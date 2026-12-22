import {
  gerarMetadataTenant,
  PaginaPublicaTenant,
  type TenantRouteProps,
} from "./pagina-publica";

export function generateMetadata(props: TenantRouteProps) {
  return gerarMetadataTenant(props);
}

export default function TenantPublicPage(props: TenantRouteProps) {
  return <PaginaPublicaTenant {...props} />;
}
