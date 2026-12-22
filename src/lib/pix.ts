/**
 * Pix copia e cola (BR Code estático do Banco Central) feito aqui, sem serviço
 * de fora: o dinheiro cai direto na conta do negócio. Nada confirma o pagamento
 * sozinho: quem confirma é o dono, olhando o banco.
 */
export type ChavePix = { chave: string; tipo: "CPF" | "CNPJ" | "Celular" | "E-mail" | "Chave aleatória" };

function cpfValido(d: string) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const digito = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    return ((s * 10) % 11) % 10;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

/** Entende a chave do jeito que a pessoa digitou. null = não parece chave Pix. */
export function lerChavePix(bruta: string): ChavePix | null {
  const t = bruta.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return t.length <= 77 ? { chave: t.toLowerCase(), tipo: "E-mail" } : null;
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(t)) return { chave: t.toLowerCase(), tipo: "Chave aleatória" };
  if (/[^\d\s().+/-]/.test(t)) return null;
  const d = t.replace(/\D/g, "");
  if (t.startsWith("+")) return /^55\d{10,11}$/.test(d) ? { chave: `+${d}`, tipo: "Celular" } : null;
  if (d.length === 14) return { chave: d, tipo: "CNPJ" };
  // 11 números servem para CPF e celular: parênteses decidem; sem eles, o CPF válido ganha.
  if (d.length === 11 && !t.includes("(") && cpfValido(d)) return { chave: d, tipo: "CPF" };
  if (/^[1-9]\d9\d{8}$/.test(d)) return { chave: `+55${d}`, tipo: "Celular" };
  if (/^55[1-9]\d9\d{8}$/.test(d)) return { chave: `+${d}`, tipo: "Celular" };
  return null;
}

const campo = (id: string, v: string) => `${id}${String(v.length).padStart(2, "0")}${v}`;
const limpo = (t: string, max: number) =>
  t.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();

function crc16(t: string) {
  let c = 0xffff;
  for (let i = 0; i < t.length; i++) {
    c ^= t.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}

export function pixCopiaECola(o: { chave: string; nome: string; cidade?: string | null; valor: number; id?: string }) {
  const corpo =
    campo("00", "01") +
    campo("26", campo("00", "br.gov.bcb.pix") + campo("01", o.chave)) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", o.valor.toFixed(2)) +
    campo("58", "BR") +
    campo("59", limpo(o.nome, 25) || "RECEBEDOR") +
    campo("60", limpo(o.cidade ?? "", 15) || "BRASIL") +
    campo("62", campo("05", (o.id ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***")) +
    "6304";
  return corpo + crc16(corpo);
}
