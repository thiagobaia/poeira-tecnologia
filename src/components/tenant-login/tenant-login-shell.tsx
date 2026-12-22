import { LoginClassico } from "@/components/tenant-login/login-classico";
import { LoginNavalha } from "@/components/tenant-login/login-navalha";
import { LoginPremium } from "@/components/tenant-login/login-premium";
import { LoginVintage } from "@/components/tenant-login/login-vintage";
import { resolveTemaSlug, type TemaSlug } from "@/lib/tenant-site-themes";

export type TenantLoginShellProps = {
  tenantSlug: string;
  nome: string;
  logo: string | null;
  coverPhoto: string | null;
  efeitoFotoViva: string;
  efeitoFotoVivaAtivo: boolean;
  temaSlug: TemaSlug | string;
  paletaSlug: string;
  /** Tema Clássico (Navalha): paleta própria, cor da marca e fundo claro. */
  paletaClassico?: string | null;
  corAccent?: string | null;
  baseClara?: boolean;
};

const sharedLoginProps = (
  props: TenantLoginShellProps,
) => ({
  tenantSlug: props.tenantSlug,
  nome: props.nome,
  logo: props.logo,
  coverPhoto: props.coverPhoto,
  efeitoFotoViva: props.efeitoFotoViva,
  efeitoFotoVivaAtivo: props.efeitoFotoVivaAtivo,
  paletaSlug: props.paletaSlug,
});

export function TenantLoginShell(props: TenantLoginShellProps) {
  const tema = resolveTemaSlug(props.temaSlug);
  const loginProps = sharedLoginProps(props);

  switch (tema) {
    case "vintage":
      return <LoginVintage {...loginProps} />;
    case "premium":
      return <LoginPremium {...loginProps} />;
    case "classico":
      return (
        <LoginNavalha
          tenantSlug={props.tenantSlug}
          nome={props.nome}
          coverPhoto={props.coverPhoto}
          paletaClassico={props.paletaClassico}
          corAccent={props.corAccent}
          baseClara={props.baseClara}
        />
      );
    default:
      return <LoginClassico {...loginProps} />;
  }
}
