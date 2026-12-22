/**
 * Áudio gravado no Chrome sai em WebM; nota de voz do WhatsApp precisa ser OGG.
 * O som (Opus) é o mesmo: aqui só troca a embalagem, sem converter nem depender
 * de ffmpeg no servidor.
 */
type Pacote = { dados: Buffer };

function vint(b: Buffer, p: number, tiraMarca: boolean): { v: number; n: number } | null {
  const a = b[p];
  if (!a) return null;
  const n = Math.clz32(a) - 23;
  if (n > 8 || p + n > b.length) return null;
  let v = tiraMarca ? a & (0xff >> n) : a;
  let cheio = (a & (0xff >> n)) === 0xff >> n;
  for (let i = 1; i < n; i++) {
    v = v * 256 + b[p + i];
    cheio &&= b[p + i] === 0xff;
  }
  return { v: tiraMarca && cheio ? -1 : v, n };
}

const ENTRA = new Set([0x18538067, 0x1654ae6b, 0xae, 0x1f43b675, 0xa0]); // Segment, Tracks, TrackEntry, Cluster, BlockGroup
const PRIVADO = 0x63a2;
const CODEC = 0x86;
const BLOCO = new Set([0xa3, 0xa1]);

function lerWebm(b: Buffer) {
  const pacotes: Pacote[] = [];
  let cabeca: Buffer | null = null;
  let opus = false;
  const andar = (ini: number, fim: number, nivel: number) => {
    let p = ini;
    while (p < fim) {
      const id = vint(b, p, false);
      if (!id) return;
      const tam = vint(b, p + id.n, true);
      if (!tam) return;
      const de = p + id.n + tam.n;
      // Tamanho desconhecido (gravação ao vivo): vai até o fim do pai.
      const ate = tam.v < 0 ? fim : Math.min(fim, de + tam.v);
      if (ENTRA.has(id.v) && nivel < 5) andar(de, ate, nivel + 1);
      else if (id.v === CODEC) opus = b.toString("latin1", de, ate).startsWith("A_OPUS");
      else if (id.v === PRIVADO) cabeca = b.subarray(de, ate);
      else if (BLOCO.has(id.v)) {
        const faixa = vint(b, de, true);
        // Depois da faixa: 2 bytes de tempo e 1 de marcas (sem "lacing", o normal para voz).
        if (faixa && (b[de + faixa.n + 2] & 0x06) === 0) pacotes.push({ dados: b.subarray(de + faixa.n + 3, ate) });
      } else if (tam.v < 0) {
        p = de;
        continue;
      }
      p = ate;
    }
  };
  andar(0, b.length, 0);
  return opus ? { cabeca: cabeca as Buffer | null, pacotes: pacotes.filter((x) => x.dados.length) } : null;
}

/** Duração do pacote Opus em amostras de 48 kHz (RFC 6716, 3.1). */
function amostras(p: Buffer) {
  const cfg = p[0] >> 3;
  const quadro = cfg < 12 ? [480, 960, 1920, 2880][cfg & 3] : cfg < 16 ? [480, 960][cfg & 1] : [120, 240, 480, 960][cfg & 3];
  const c = p[0] & 3;
  return quadro * (c === 0 ? 1 : c < 3 ? 2 : (p[1] ?? 1) & 0x3f);
}

const TABELA = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});

function pagina(dados: Buffer, granulo: number, seq: number, tipo: number) {
  const partes = Math.floor(dados.length / 255) + 1;
  const h = Buffer.alloc(27 + partes);
  h.write("OggS", 0, "latin1");
  h[5] = tipo;
  h.writeBigUInt64LE(BigInt(granulo), 6);
  h.writeUInt32LE(0x4b4f52, 14);
  h.writeUInt32LE(seq, 18);
  h[26] = partes;
  h.fill(255, 27, 27 + partes - 1);
  h[27 + partes - 1] = dados.length % 255;
  const pg = Buffer.concat([h, dados]);
  let crc = 0;
  for (const x of pg) crc = ((crc << 8) ^ TABELA[((crc >>> 24) ^ x) & 0xff]) >>> 0;
  pg.writeUInt32LE(crc, 22);
  return pg;
}

export function webmParaOgg(webm: Buffer): { ogg: Buffer; segundos: number } | null {
  if (webm.length < 4 || webm.readUInt32BE(0) !== 0x1a45dfa3) return null;
  const lido = lerWebm(webm);
  if (!lido?.pacotes.length) return null;
  let cabeca = lido.cabeca;
  if (!cabeca || cabeca.toString("latin1", 0, 8) !== "OpusHead") {
    cabeca = Buffer.alloc(19);
    cabeca.write("OpusHead", 0, "latin1");
    cabeca[8] = 1;
    cabeca[9] = 1;
    cabeca.writeUInt32LE(48000, 12);
  }
  const marca = Buffer.from("voz", "latin1");
  const tags = Buffer.alloc(16 + marca.length);
  tags.write("OpusTags", 0, "latin1");
  tags.writeUInt32LE(marca.length, 8);
  marca.copy(tags, 12);
  // Uma página aceita até 255 fatias de 255 bytes; pacote de voz é bem menor.
  const pacotes = lido.pacotes.filter((p) => p.dados.length < 255 * 254);
  const saida = [pagina(cabeca, 0, 0, 2), pagina(tags, 0, 1, 0)];
  let granulo = 0;
  pacotes.forEach((p, i) => {
    granulo += amostras(p.dados);
    saida.push(pagina(p.dados, granulo, i + 2, i === pacotes.length - 1 ? 4 : 0));
  });
  return { ogg: Buffer.concat(saida), segundos: Math.max(1, Math.round(granulo / 48000)) };
}
