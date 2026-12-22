"use client";

import {
  ativarAfiliadoContaLogada,
  cadastrarAfiliadoRapido,
  type AfiliadoCadastroState,
  type AfiliadoRapidoState,
} from "@/actions/afiliados/cadastro";
import { Eye, EyeOff } from "lucide-react";
import { signIn, useSession } from "next-auth/react";
import Link from "next/link";
import { useActionState, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

/** "Maria Souza" → "MARIA". Só sugestão: a pessoa pode trocar. */
function sugerirCodigo(nome: string): string {
  const primeiro = nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "")
    .trim()
    .split(/\s+/)[0];
  return (primeiro ?? "").slice(0, 20);
}

function limparCodigo(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
}

function PreviaLink({ codigo }: { codigo: string }) {
  return (
    <p className="pp-afi-link" aria-live="polite">
      <span>Seu link:</span>{" "}
      <strong>
        poeira.tech/?ref=<span className="pp-destaque">{codigo || "SEUCODIGO"}</span>
      </strong>
    </p>
  );
}

const inicialAtivar: AfiliadoCadastroState = { success: false, message: "" };

/** Quem já tem conta (cliente, profissional): só escolhe o código. */
function AtivarNaConta({ nome }: { nome: string }) {
  const [state, acao, enviando] = useActionState(ativarAfiliadoContaLogada, inicialAtivar);
  const [codigo, setCodigo] = useState(sugerirCodigo(nome));

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      window.location.href = "/afiliados/painel";
      return;
    }
    toast.error(state.message);
  }, [state]);

  return (
    <form action={acao} className="pp-painel">
      <p className="pp-h3">Ative o programa na sua conta</p>
      <p style={{ color: "var(--on-dark-2)" }}>
        Você já está logado como <strong style={{ color: "var(--on-dark)" }}>{nome}</strong>. Não
        precisa criar conta nova: é só escolher o seu código.
      </p>
      <label className="pp-rotulo">
        Seu código
        <input
          name="codigoIndicacao"
          className="pp-campo"
          value={codigo}
          onChange={(e) => setCodigo(limparCodigo(e.target.value))}
          required
        />
        {state.fieldErrors?.codigoIndicacao ? (
          <span className="pp-erro">{state.fieldErrors.codigoIndicacao[0]}</span>
        ) : null}
      </label>
      <PreviaLink codigo={codigo} />
      <button type="submit" className="pp-btn pp-btn--grande pp-btn--largo" disabled={enviando}>
        {enviando ? "Ativando..." : "Ativar meu link"}
      </button>
    </form>
  );
}

function CadastroNovo() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [codigoEditado, setCodigoEditado] = useState(false);
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState<AfiliadoRapidoState["fieldErrors"]>({});

  const codigoFinal = codigoEditado ? codigo : sugerirCodigo(nome);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErros({});
    try {
      const res = await cadastrarAfiliadoRapido({
        nome,
        email: email.trim(),
        senha,
        codigoIndicacao: codigoFinal,
        site,
      });
      if (!res.success) {
        setErros(res.fieldErrors ?? {});
        toast.error(res.message);
        setEnviando(false);
        return;
      }
      const login = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        senha,
        redirect: false,
      });
      window.location.href = login?.ok ? "/afiliados/painel" : "/login";
    } catch {
      toast.error("Não foi possível criar a conta. Tente novamente.");
      setEnviando(false);
    }
  }

  return (
    <form className="pp-painel" onSubmit={enviar} noValidate>
      <p className="pp-h3">Crie seu link em 30 segundos</p>
      <label className="pp-rotulo">
        Seu nome
        <input
          className="pp-campo"
          autoComplete="name"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />
        {erros?.nome ? <span className="pp-erro">{erros.nome}</span> : null}
      </label>
      <div className="pp-grade" style={{ gap: 16 }}>
        <label className="pp-rotulo">
          E-mail
          <input
            className="pp-campo"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {erros?.email ? <span className="pp-erro">{erros.email}</span> : null}
        </label>
        <label className="pp-rotulo">
          Senha
          <span style={{ position: "relative", display: "block" }}>
            <input
              className="pp-campo"
              type={verSenha ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Mínimo de 8 caracteres"
              minLength={8}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              style={{ paddingRight: 48 }}
              required
            />
            <button
              type="button"
              onClick={() => setVerSenha((v) => !v)}
              aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
              aria-pressed={verSenha}
              style={{
                position: "absolute",
                right: 6,
                top: "50%",
                transform: "translateY(-50%)",
                display: "grid",
                placeItems: "center",
                width: 40,
                height: 40,
                border: 0,
                background: "transparent",
                color: "#3f3a34",
                cursor: "pointer",
              }}
            >
              {verSenha ? <EyeOff aria-hidden size={20} /> : <Eye aria-hidden size={20} />}
            </button>
          </span>
          {erros?.senha ? <span className="pp-erro">{erros.senha}</span> : null}
        </label>
      </div>
      <label className="pp-rotulo">
        Seu código de indicação
        <input
          className="pp-campo"
          value={codigoFinal}
          onChange={(e) => {
            setCodigoEditado(true);
            setCodigo(limparCodigo(e.target.value));
          }}
          placeholder="Ex.: MARIA"
          required
        />
        {erros?.codigoIndicacao ? <span className="pp-erro">{erros.codigoIndicacao}</span> : null}
      </label>
      <PreviaLink codigo={codigoFinal} />

      {/* Honeypot: invisível pra gente, robô preenche. */}
      <input
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        className="pp-hp"
        aria-hidden="true"
        value={site}
        onChange={(e) => setSite(e.target.value)}
      />

      <button type="submit" className="pp-btn pp-btn--grande pp-btn--largo" disabled={enviando}>
        {enviando ? "Criando seu link..." : "Quero meu link de afiliado"}
      </button>
      <p style={{ fontSize: "0.9375rem", color: "var(--on-dark-2)" }}>
        Grátis, sem meta mínima. Ao criar, você aceita os{" "}
        <Link href="/termos-de-uso#afiliados" style={{ textDecoration: "underline" }}>
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link href="/politica-de-privacidade" style={{ textDecoration: "underline" }}>
          Política de Privacidade
        </Link>
        . Já é afiliado?{" "}
        <Link href="/login" style={{ textDecoration: "underline" }}>
          Entrar
        </Link>
      </p>
    </form>
  );
}

/** Painel do hero de /afiliados: cadastro rápido, ativação na conta ou atalho pro painel. */
export function AfiliadoCadastroRapido() {
  const { data: sessao, status } = useSession();

  if (status === "authenticated" && sessao?.user) {
    if (sessao.user.role === "AFILIADO") {
      return (
        <div className="pp-painel">
          <p className="pp-h3">Você já é afiliado.</p>
          <p style={{ color: "var(--on-dark-2)" }}>
            Seu link, seus cupons e suas comissões estão no painel.
          </p>
          <Link href="/afiliados/painel" className="pp-btn pp-btn--grande pp-btn--largo">
            Ir para o painel de afiliado
          </Link>
        </div>
      );
    }
    return <AtivarNaConta nome={sessao.user.name ?? sessao.user.email ?? "você"} />;
  }

  return <CadastroNovo />;
}
