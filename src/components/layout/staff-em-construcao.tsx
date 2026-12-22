type StaffEmConstrucaoProps = {
  titulo: string;
};

export function StaffEmConstrucao({ titulo }: StaffEmConstrucaoProps) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-muted">
          Em construção
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-foreground">
          {titulo}
        </h1>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-[15px] text-muted">
          Esta seção será liberada em breve. O menu deste cargo já está isolado
          do Suporte e dos demais painéis.
        </p>
      </div>
    </div>
  );
}
