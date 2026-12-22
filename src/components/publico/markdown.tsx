import { slugDeTitulo } from "@/lib/markdown-toc";
import { isValidElement, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

function textoDe(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textoDe).join("");
  if (isValidElement(node)) {
    return textoDe((node.props as { children?: ReactNode }).children);
  }
  return "";
}

function idDe(children: ReactNode): string | undefined {
  return slugDeTitulo(textoDe(children)) || undefined;
}

function linkExterno(href: string | undefined): boolean {
  return !!href && /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?poeira\.tech/i.test(href);
}

/* O h1 da página é o nome do item: os títulos do texto começam no h2. */
const componentes: Components = {
  h1: ({ children }) => <h2 id={idDe(children)}>{children}</h2>,
  h2: ({ children }) => <h2 id={idDe(children)}>{children}</h2>,
  h3: ({ children }) => <h3 id={idDe(children)}>{children}</h3>,
  h4: ({ children }) => <h4>{children}</h4>,
  a: ({ children, href }) =>
    linkExterno(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <a href={href}>{children}</a>
    ),
  img: ({ src, alt }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : ""} alt={alt ?? ""} loading="lazy" decoding="async" />
  ),
};

/** Markdown renderizado no server (sem JS no navegador), no estilo .pp-prosa. */
export function MarkdownPublico({
  conteudo,
  className = "",
}: {
  conteudo: string;
  className?: string;
}) {
  return (
    <div className={`pp-prosa ${className}`.trim()}>
      <Markdown remarkPlugins={[remarkGfm]} components={componentes}>
        {conteudo}
      </Markdown>
    </div>
  );
}
