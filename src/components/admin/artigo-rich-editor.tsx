"use client";

import { cn } from "@/lib/cn";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

export async function enviarImagemArtigo(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("imagem", file);
  const res = await fetch("/api/admin/artigos/upload", {
    method: "POST",
    body: formData,
  });
  const json = (await res.json().catch(() => null)) as
    | { success: boolean; url?: string; message?: string }
    | null;
  if (!res.ok || !json?.success || !json.url) {
    throw new Error(json?.message ?? "Não foi possível enviar a imagem.");
  }
  return json.url;
}

type ArtigoRichEditorProps = {
  conteudoInicial: string;
  onChange: (html: string) => void;
  invalido?: boolean;
};

export function ArtigoRichEditor({
  conteudoInicial,
  onChange,
  invalido,
}: ArtigoRichEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: false,
        underline: false,
        strike: false,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: null, target: null },
      }),
      Image.configure({ inline: false }),
      Placeholder.configure({ placeholder: "Escreva o artigo…" }),
    ],
    content: conteudoInicial,
    editorProps: {
      attributes: {
        class:
          "artigo-conteudo artigo-conteudo--editor min-h-[360px] px-4 py-4 outline-none sm:px-5",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  return (
    <div
      className={cn(
        "overflow-clip rounded-xl border bg-surface",
        invalido ? "border-error" : "border-concreto/12",
      )}
    >
      {editor ? <Toolbar editor={editor} /> : <div className="h-11 border-b border-concreto/10" />}
      <EditorContent editor={editor} />
    </div>
  );
}

type Painel = "link" | "imagem" | null;

function Toolbar({ editor }: { editor: Editor }) {
  const [painel, setPainel] = useState<Painel>(null);

  const ativo = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      h4: e.isActive("heading", { level: 4 }),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      blockquote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      link: e.isActive("link"),
    }),
  });

  const chain = () => editor.chain().focus();

  return (
    <div className="sticky top-0 z-10 border-b border-concreto/10 bg-surface">
      <div className="flex items-center gap-0.5 overflow-x-auto px-1.5 py-1.5 [scrollbar-width:none]">
        <BotaoToolbar label="Negrito" ativo={ativo.bold} onClick={() => chain().toggleBold().run()}>
          <Bold size={16} />
        </BotaoToolbar>
        <BotaoToolbar label="Itálico" ativo={ativo.italic} onClick={() => chain().toggleItalic().run()}>
          <Italic size={16} />
        </BotaoToolbar>
        <Separador />
        <BotaoToolbar label="Título H2" ativo={ativo.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()}>
          <Heading2 size={17} />
        </BotaoToolbar>
        <BotaoToolbar label="Título H3" ativo={ativo.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()}>
          <Heading3 size={17} />
        </BotaoToolbar>
        <BotaoToolbar label="Título H4" ativo={ativo.h4} onClick={() => chain().toggleHeading({ level: 4 }).run()}>
          <Heading4 size={17} />
        </BotaoToolbar>
        <Separador />
        <BotaoToolbar label="Lista" ativo={ativo.bulletList} onClick={() => chain().toggleBulletList().run()}>
          <List size={17} />
        </BotaoToolbar>
        <BotaoToolbar label="Lista numerada" ativo={ativo.orderedList} onClick={() => chain().toggleOrderedList().run()}>
          <ListOrdered size={17} />
        </BotaoToolbar>
        <BotaoToolbar label="Citação" ativo={ativo.blockquote} onClick={() => chain().toggleBlockquote().run()}>
          <Quote size={16} />
        </BotaoToolbar>
        <BotaoToolbar label="Bloco de código" ativo={ativo.codeBlock} onClick={() => chain().toggleCodeBlock().run()}>
          <Code2 size={16} />
        </BotaoToolbar>
        <BotaoToolbar label="Separador" onClick={() => chain().setHorizontalRule().run()}>
          <Minus size={17} />
        </BotaoToolbar>
        <Separador />
        <BotaoToolbar
          label="Link"
          ativo={ativo.link || painel === "link"}
          onClick={() => setPainel(painel === "link" ? null : "link")}
        >
          <Link2 size={16} />
        </BotaoToolbar>
        <BotaoToolbar
          label="Imagem"
          ativo={painel === "imagem"}
          onClick={() => setPainel(painel === "imagem" ? null : "imagem")}
        >
          <ImagePlus size={16} />
        </BotaoToolbar>
      </div>

      {painel === "link" ? (
        <PainelLink editor={editor} onFechar={() => setPainel(null)} />
      ) : null}
      {painel === "imagem" ? (
        <PainelImagem editor={editor} onFechar={() => setPainel(null)} />
      ) : null}
    </div>
  );
}

function BotaoToolbar({
  label,
  ativo,
  onClick,
  children,
}: {
  label: string;
  ativo?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={ativo}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
        ativo
          ? "bg-luz-servico/15 text-luz-servico"
          : "text-aco hover:bg-concreto/[0.06] hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Separador() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-concreto/12" />;
}

const INPUT_PAINEL =
  "min-w-0 flex-1 rounded-lg border border-concreto/12 bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-luz-servico/50";

const BOTAO_PAINEL =
  "shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50";

function PainelLink({ editor, onFechar }: { editor: Editor; onFechar: () => void }) {
  const [url, setUrl] = useState<string>(
    () => (editor.getAttributes("link").href as string | undefined) ?? "",
  );

  function aplicar() {
    const valor = url.trim();
    if (!valor) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onFechar();
      return;
    }
    const href =
      /^(https?:\/\/|mailto:|\/)/i.test(valor) ? valor : `https://${valor}`;
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) {
      chain.insertContent({ type: "text", text: valor, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    onFechar();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-concreto/10 px-3 py-2">
      <input
        type="url"
        inputMode="url"
        autoFocus
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            aplicar();
          }
          if (event.key === "Escape") onFechar();
        }}
        placeholder="https://… ou /sistema-para-barbearia"
        className={INPUT_PAINEL}
      />
      <button type="button" onClick={aplicar} className={cn(BOTAO_PAINEL, "bg-luz-servico text-white")}>
        Aplicar
      </button>
      {editor.isActive("link") ? (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            onFechar();
          }}
          className={cn(BOTAO_PAINEL, "text-error hover:bg-error/10")}
        >
          Remover
        </button>
      ) : null}
    </div>
  );
}

function PainelImagem({ editor, onFechar }: { editor: Editor; onFechar: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [alt, setAlt] = useState("");

  async function selecionar(file: File | undefined) {
    if (!file) return;
    setEnviando(true);
    try {
      setUrl(await enviarImagemArtigo(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha no upload.");
    } finally {
      setEnviando(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function inserir() {
    if (!url || !alt.trim()) return;
    editor.chain().focus().setImage({ src: url, alt: alt.trim() }).run();
    onFechar();
  }

  return (
    <div className="space-y-2 border-t border-concreto/10 px-3 py-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(event) => selecionar(event.target.files?.[0])}
      />
      {url ? (
        <div className="flex flex-wrap items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-10 w-14 shrink-0 rounded object-cover" />
          <input
            autoFocus
            value={alt}
            onChange={(event) => setAlt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                inserir();
              }
            }}
            placeholder="Descreva a imagem (obrigatório)"
            maxLength={200}
            className={INPUT_PAINEL}
          />
          <button
            type="button"
            onClick={inserir}
            disabled={!alt.trim()}
            className={cn(BOTAO_PAINEL, "bg-luz-servico text-white")}
          >
            Inserir
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={enviando}
          className={cn(
            BOTAO_PAINEL,
            "inline-flex items-center gap-2 border border-dashed border-concreto/20 text-aco hover:text-foreground",
          )}
        >
          {enviando ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
          {enviando ? "Enviando…" : "Escolher imagem (JPG, PNG, WebP · até 5 MB)"}
        </button>
      )}
    </div>
  );
}
