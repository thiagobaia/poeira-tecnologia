import { SOCIAL_ICONS } from "@/components/tenant-public/social-icons";
import type { RedeSocialPublica } from "@/lib/redes-sociais";
import styles from "@/components/tenant-public/redes-sociais-premium.module.css";

type RedesSociaisPremiumProps = {
  redes: RedeSocialPublica[];
  labelClassName: string;
};

export function RedesSociaisPremium({
  redes,
  labelClassName,
}: RedesSociaisPremiumProps) {
  if (redes.length === 0) {
    return null;
  }

  return (
    <section className={styles.section} aria-label="Nos siga">
      <p className={`${labelClassName} ${styles.sectionLabel}`}>Nos siga</p>
      <div className={styles.iconsRow}>
        {redes.map((rede) => {
          const Icon = SOCIAL_ICONS[rede.tipo];

          return (
            <a
              key={rede.tipo}
              href={rede.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
              title={rede.label}
              aria-label={rede.label}
            >
              <Icon className={styles.icon} />
            </a>
          );
        })}
      </div>
      <div className={styles.divider} aria-hidden />
    </section>
  );
}
