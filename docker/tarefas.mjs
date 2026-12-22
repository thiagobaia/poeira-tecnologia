// As tarefas agendadas do sistema (o mesmo que o cron faz na VPS), dentro do contêiner.
import fs from "node:fs";

const segredo = () => fs.readFileSync(".env", "utf8").match(/^CRON_SECRET="?([^"\n]+)/m)?.[1] ?? "";
const afiliados = fs.existsSync("src/app/afiliados");
// [nome, a cada N minutos] ou [nome, "HH:MM" uma vez por dia, no horário do contêiner]
const TAREFAS = [
  ["verificar-dominios", 15], ["reconcile-preapproval", 30], ["verificar-trials", "06:10"], ["emails-trial", "12:20"],
  ...(afiliados ? [["recalcular-afiliados", "06:30"], ["postbacks-afiliados", 10]] : []),
];

async function rodar(nome) {
  const s = segredo();
  try {
    const r = await fetch(`http://localhost:3000/api/cron/${nome}?secret=${encodeURIComponent(s)}`, { headers: { Authorization: `Bearer ${s}` }, signal: AbortSignal.timeout(120000) });
    if (!r.ok) console.log(`tarefa ${nome}: ${r.status}`);
  } catch (e) {
    console.log(`tarefa ${nome}: ${e.message}`);
  }
}

setInterval(() => {
  const agora = new Date();
  const minuto = agora.getHours() * 60 + agora.getMinutes();
  const hhmm = agora.toTimeString().slice(0, 5);
  for (const [nome, quando] of TAREFAS) if (typeof quando === "number" ? minuto % quando === 0 : quando === hhmm) void rodar(nome);
}, 60000);
