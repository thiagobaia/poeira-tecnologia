import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Extrato para IR — Impressão",
  robots: { index: false, follow: false },
};

const PRINT_ISOLATION_CSS = `
  @media screen, print {
    body > *:not(#print-root) {
      display: none !important;
    }
    #print-root {
      display: block !important;
    }
  }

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
  }
`;

export default function ExtratoIRPrintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PRINT_ISOLATION_CSS }} />
      {children}
    </>
  );
}
