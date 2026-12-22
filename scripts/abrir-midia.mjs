// Pelo GitHub, as imagens e fontes chegam em poucos .zip (a API limita arquivo por arquivo).
import fs from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";

if (fs.existsSync("midia")) {
  const raiz = path.resolve(".");
  for (const parte of fs.readdirSync("midia").filter((f) => f.endsWith(".zip"))) {
    for (const [nome, dados] of Object.entries(unzipSync(new Uint8Array(fs.readFileSync(path.join("midia", parte)))))) {
      const alvo = path.resolve(raiz, nome);
      if (!alvo.startsWith(raiz + path.sep) || fs.existsSync(alvo)) continue;
      fs.mkdirSync(path.dirname(alvo), { recursive: true });
      fs.writeFileSync(alvo, dados);
    }
  }
}
