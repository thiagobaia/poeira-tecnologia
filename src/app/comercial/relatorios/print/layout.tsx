import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Relatório de Campanhas — Impressão",
  robots: { index: false, follow: false },
};

/**
 * Print fora do StaffPanelShell (ver `comercial/layout.tsx` + route group
 * `(painel)`). Sem sidebar/header no DOM, o conteúdo HTML do relatório
 * aparece direto — sem portal nem página branca.
 */
const PRINT_CSS = `
  @media print {
    @page {
      size: A4;
      margin: 0;
    }
    html,
    body {
      background: #fff !important;
      margin: 0 !important;
      padding: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .no-print {
      display: none !important;
    }
  }
`;

export default function ComercialRelatoriosPrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />
      {children}
    </>
  );
}
