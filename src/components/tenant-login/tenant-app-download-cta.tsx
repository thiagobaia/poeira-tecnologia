import type { TemaSlug } from "@/lib/tenant-site-themes";

type TenantAppDownloadCtaProps = {
  variant: TemaSlug;
  className?: string;
  linkClassName?: string;
  qrClassName?: string;
};

export function TenantAppDownloadCta({
  variant,
  className = "",
  linkClassName = "",
  qrClassName = "",
}: TenantAppDownloadCtaProps) {
  return (
    <div className={className} data-variant={variant}>
      <p className={linkClassName}>É cliente? Baixe nosso app</p>
      <div className={qrClassName} aria-hidden>
        QR em breve
      </div>
    </div>
  );
}
