"use client";

import { useEffect, useMemo, useState } from "react";

export const PREMIUM_PAGE_SIZE_DEFAULT = 12;

export function usePremiumPagination<T>(
  items: T[],
  pageSize = PREMIUM_PAGE_SIZE_DEFAULT,
) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [items.length, pageSize]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const paginatedItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );

  return {
    page: safePage,
    totalPages,
    totalItems: items.length,
    pageSize,
    paginatedItems,
    setPage,
    goToPrevious: () => setPage((current) => Math.max(1, current - 1)),
    goToNext: () => setPage((current) => Math.min(totalPages, current + 1)),
    hasPagination: items.length > pageSize,
  };
}

type PremiumPaginationProps = {
  page: number;
  totalPages: number;
  totalItems: number;
  onPrevious: () => void;
  onNext: () => void;
  className?: string;
};

export function PremiumPagination({
  page,
  totalPages,
  totalItems,
  onPrevious,
  onNext,
  className,
}: PremiumPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      className={className ?? "premium-pagination"}
      aria-label="Paginação"
    >
      <p className="premium-pagination__info">
        {totalItems}{" "}
        {totalItems === 1 ? "registro" : "registros"}
      </p>
      <div className="premium-pagination__controls">
        <button
          type="button"
          className="premium-pagination__btn"
          onClick={onPrevious}
          disabled={page <= 1}
        >
          Anterior
        </button>
        <span className="premium-pagination__page">
          Página {page} de {totalPages}
        </span>
        <button
          type="button"
          className="premium-pagination__btn"
          onClick={onNext}
          disabled={page >= totalPages}
        >
          Próximo
        </button>
      </div>
    </nav>
  );
}
