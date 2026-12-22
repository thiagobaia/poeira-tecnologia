/** "agora", "há 5 min", "há 3 h", "há 2 dias", "há 1 semana", "há 4 meses". */
export function tempoRelativo(data: Date | string, agora: Date = new Date()): string {
  const min = Math.floor((agora.getTime() - new Date(data).getTime()) / 60_000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return d === 1 ? "há 1 dia" : `há ${d} dias`;
  if (d < 30) {
    const s = Math.floor(d / 7);
    return s === 1 ? "há 1 semana" : `há ${s} semanas`;
  }
  if (d < 365) {
    const m = Math.floor(d / 30);
    return m === 1 ? "há 1 mês" : `há ${m} meses`;
  }
  const a = Math.floor(d / 365);
  return a === 1 ? "há 1 ano" : `há ${a} anos`;
}
