import Link from "next/link";

/** Hotel que também dá banho: alterna entre as estadias e os horários marcados. */
export function HotelAbas({
  href,
  estadias,
  horarios,
}: {
  href: string;
  estadias: string;
  horarios?: boolean;
}) {
  return (
    <nav aria-label="O que mostrar" className="mb-5 flex flex-wrap gap-2">
      <Link href={href} className="escolha" aria-current={horarios ? undefined : "page"}>
        {estadias}
      </Link>
      <Link href={`${href}?ver=horarios`} className="escolha" aria-current={horarios ? "page" : undefined}>
        Banho e outros horários
      </Link>
    </nav>
  );
}
