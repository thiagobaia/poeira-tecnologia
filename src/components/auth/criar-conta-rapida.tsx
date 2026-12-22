"use client";

import { criarContaComprador, type ContaCompradorState } from "@/actions/conta-comprador";
import { PasswordInput } from "@/components/ui/password-input";
import { caminhoInternoSeguro } from "@/lib/redirect-interno";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import "./criar-conta-rapida.css";

/**
 * Conta em uma tela (nome, e-mail, senha) pra quem vai comprar ou acompanhar
 * um pedido. Cria, entra e volta pra onde a pessoa estava (`destino`).
 */
export function CriarContaRapida({
  destino,
  textoBotao = "Criar conta e continuar",
  central = false,
}: {
  destino?: string | null;
  textoBotao?: string;
  /** Conta da Central: nasce com os dias grátis do teste. */
  central?: boolean;
}) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [site, setSite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<ContaCompradorState | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const res = await criarContaComprador({ nome, email, senha, site, central });
      if (!res.success) {
        setErro(res);
        setEnviando(false);
        return;
      }
      const login = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        senha,
        redirect: false,
      });
      const volta = caminhoInternoSeguro(destino ?? null) ?? "/conta";
      window.location.assign(login?.ok ? volta : "/login");
    } catch {
      setErro({ success: false, message: "Não foi possível criar a conta. Tente novamente." });
      setEnviando(false);
    }
  }

  const f = erro?.fieldErrors;
  return (
    <form className="ccr" onSubmit={enviar} noValidate>
      <label className="ccr__rotulo">
        Seu nome
        <input
          className="ccr__campo"
          autoComplete="name"
          maxLength={80}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          aria-invalid={Boolean(f?.nome)}
          required
        />
        {f?.nome ? <span className="ccr__erro">{f.nome}</span> : null}
      </label>
      <label className="ccr__rotulo">
        E-mail
        <input
          className="ccr__campo"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@email.com"
          maxLength={160}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={Boolean(f?.email)}
          required
        />
        {f?.email ? <span className="ccr__erro">{f.email}</span> : null}
      </label>
      <label className="ccr__rotulo">
        Crie uma senha
        <PasswordInput
          className="ccr__campo"
          autoComplete="new-password"
          placeholder="Pelo menos 8 caracteres"
          minLength={8}
          maxLength={72}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          aria-invalid={Boolean(f?.senha)}
          required
        />
        {f?.senha ? <span className="ccr__erro">{f.senha}</span> : null}
      </label>

      {/* Honeypot: invisível pra gente, robô preenche. */}
      <input
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="ccr__hp"
        value={site}
        onChange={(e) => setSite(e.target.value)}
      />

      {erro && !f ? (
        <p className="ccr__erro" role="alert">
          {erro.message}
        </p>
      ) : null}

      <button type="submit" className="ccr__btn" disabled={enviando}>
        {enviando ? "Criando sua conta..." : textoBotao}
      </button>
      <p className="ccr__termos">
        Ao criar a conta, você aceita os{" "}
        <Link href="/termos-de-uso" target="_blank">
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link href="/politica-de-privacidade" target="_blank">
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}
