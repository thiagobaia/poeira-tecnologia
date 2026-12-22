import styles from "./ornament-divider.module.css";

type OrnamentDividerProps = {
  className?: string;
};

export function OrnamentDivider({ className = "" }: OrnamentDividerProps) {
  return (
    <div className={`${styles.root} ${className}`} aria-hidden>
      <span className={styles.line} />
      <svg
        className={styles.icon}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="6" cy="6" r="2.5" />
        <circle cx="6" cy="18" r="2.5" />
        <path d="M8 8.5L20 20" />
        <path d="M8 15.5L20 4" />
      </svg>
      <span className={styles.line} />
    </div>
  );
}
