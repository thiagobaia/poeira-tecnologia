/** Conversão "Cadastro concluído" do Google Ads. Resolve no callback do gtag ou em 1,2s. */
export function dispararConversaoCadastro(): Promise<void> {
  return new Promise((resolve) => {
    const id = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID;
    const label = process.env.NEXT_PUBLIC_GOOGLE_ADS_CONV_LABEL;
    const g = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (!id || !label || typeof g !== "function") return resolve();
    const done = () => resolve();
    setTimeout(done, 1200); // nunca segurar o cliente mais que isso
    g("event", "conversion", { send_to: `${id}/${label}`, event_callback: done });
  });
}
