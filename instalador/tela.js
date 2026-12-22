const senha = location.hash.slice(1) || sessionStorage.getItem("senha") || "";
sessionStorage.setItem("senha", senha);
history.replaceState(null, "", "/");

const tela = document.getElementById("tela");
const raiz = document.documentElement.style;
let dados = null;
let relogio = 0;

async function api(rota, corpo) {
  const r = await fetch(`/api/${rota}`, { method: "POST", headers: { "x-senha": senha, "Content-Type": "application/json" }, body: JSON.stringify(corpo ?? {}) });
  return r.json();
}

/** h("p", { class: "x" }, "texto", filho): sem HTML em texto, então nada do registro vira código. */
function h(nome, props = {}, ...filhos) {
  const e = document.createElement(nome);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...filhos.flat().filter((f) => f !== null && f !== false && f !== undefined));
  return e;
}
function mostrar(...filhos) {
  clearInterval(relogio);
  tela.replaceChildren(...filhos.filter(Boolean));
  scrollTo(0, 0);
}
function seta() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({ width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" })) s.setAttribute(k, v);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", "M5 12h14M13 6l6 6-6 6");
  s.append(p);
  return h("span", { class: "seta", "aria-hidden": "true" }, s);
}
function copiar(texto) {
  const b = h("button", { class: "copiar", type: "button", "aria-label": `Copiar ${texto}`, onclick: () => navigator.clipboard.writeText(texto).then(() => { b.textContent = "Copiado"; setTimeout(() => { b.textContent = "Copiar"; }, 1500); }) }, "Copiar");
  return b;
}
const video = (nome, rotulo) => dados.marca.videos.includes(nome)
  ? h("details", {}, h("summary", {}, rotulo), h("video", { src: `/videos/${nome}.mp4`, controls: true, muted: true, playsInline: true, preload: "metadata" })) : null;

function inicio() {
  const { marca, conferido } = dados;
  raiz.setProperty("--subida", 0);
  const falhas = conferido.itens.filter((i) => i.estado === "falha");
  const avisos = conferido.itens.filter((i) => i.estado === "aviso" && !/Docker|porta 3000|npm/.test(i.texto));
  if (falhas.length) {
    return mostrar(
      h("h1", {}, "Falta uma coisa no seu computador."),
      h("ul", { class: "marcas bloco" }, falhas.map((i) => h("li", { "data-e": "falha" }, i.texto))),
      h("div", { class: "bloco" }, h("button", { onclick: async (e) => { e.target.disabled = true; dados.conferido = (await api("conferir")).conferido; inicio(); } }, "Já resolvi, conferir de novo")),
    );
  }
  const veio = [["o seu domínio", marca.dominio], ["a senha do admin", marca.senha], ["o pagamento", marca.pagamento], ["o e-mail", marca.envio], ["a IA", marca.ia]].filter(([, tem]) => tem).map(([n]) => n);
  const lista = new Intl.ListFormat("pt-BR").format(["a sua marca", ...veio]);
  mostrar(
    h("h1", {}, `Vamos instalar ${marca.empresa}.`),
    h("p", { class: "sub" }, `Já veio pronto da montagem: ${lista}. Nenhuma chave é obrigatória agora: o resto você liga dentro do sistema.`),
    h("ul", { class: "jeitos" },
      h("li", {}, h("button", { onclick: () => comecar({ jeito: "computador" }) }, h("h2", {}, marca.jaTestou ? "Abrir no meu computador" : "Ver no meu computador"), h("p", {}, marca.jaTestou ? "O que você já cadastrou continua lá." : "Para conhecer tudo antes. O banco de dados vem junto."), seta())),
      h("li", {}, h("button", { onclick: () => noAr() }, h("h2", {}, "Colocar no ar"), h("p", {}, "Na sua VPS, com o seu domínio e HTTPS. É onde os clientes entram."), seta())),
    ),
    h("div", { class: "fileira", style: "margin-top:14px" }, conferido.dockerLigado ? h("button", { class: "link", onclick: () => comecar({ jeito: "docker" }) }, "Prefiro usar o Docker") : null),
    avisos.length ? h("ul", { class: "marcas bloco" }, avisos.map((i) => h("li", { "data-e": "aviso" }, i.texto))) : null,
    video("computador", "Ver um vídeo da instalação"),
  );
}

function noAr(recado = "") {
  const { marca } = dados;
  raiz.setProperty("--subida", 0.08);
  const ip = h("input", { id: "ip", inputmode: "decimal", autocomplete: "off", placeholder: "203.0.113.10", value: sessionStorage.getItem("ip") || marca.ip });
  const dominio = marca.dominio ? null : h("input", { id: "dominio", autocomplete: "off", spellcheck: "false", placeholder: "suaempresa.com.br", value: sessionStorage.getItem("dominio") || "" });
  const chave = marca.windows ? null : h("input", { id: "senha", type: "password", autocomplete: "off" });
  const erro = h("p", { class: "ruim recado", role: "alert" }, recado);
  const vps = h("em", {}, "");
  const registros = h("div", { class: "registros" });
  const botao = h("button", { type: "submit" }, "Colocar no ar");
  const qualDominio = () => marca.dominio || dominio.value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");

  let vez = 0;
  async function conferir() {
    const daVez = ++vez;
    const n = ip.value.trim();
    const valido = /^(\d{1,3}\.){3}\d{1,3}$/.test(n);
    const linha = (nome) => {
      const em = h("em", {}, valido ? "conferindo" : "");
      registros.append(h("div", {}, h("b", {}, "A"), h("code", {}, nome), h("code", {}, valido ? n : "o IP da VPS"), em, valido ? copiar(n) : h("i")));
      return em;
    };
    registros.replaceChildren();
    const [raizDns, clientes] = [linha("@"), linha("*")];
    vps.textContent = "";
    vps.removeAttribute("data-ok");
    if (!valido) return;
    const r = await api("dns", { ip: n, dominio: qualDominio() || "exemplo.invalid" });
    if (daVez !== vez || !registros.isConnected) return;
    const pinta = (em, x) => {
      em.textContent = x?.certo ? "Certo" : x?.outro ? `aponta para ${x.outro}` : "ainda não criado";
      if (x?.certo) em.dataset.ok = "";
    };
    if (r.erro) return;
    pinta(raizDns, r.raiz);
    pinta(clientes, r.clientes);
    vps.textContent = r.vps ? "VPS encontrada" : "Esta VPS não respondeu. Confira o IP e se ela está ligada.";
    if (r.vps) vps.dataset.ok = "";
  }

  mostrar(
    h("form", { onsubmit: async (e) => {
      e.preventDefault();
      botao.disabled = true;
      const r = await comecar({ jeito: "vps", ip: ip.value.trim(), dominio: qualDominio(), senhaVps: chave?.value });
      if (r?.erro) { erro.textContent = r.erro; botao.disabled = false; }
    } },
      h("h1", {}, marca.dominio ? `Colocar ${marca.dominio} no ar.` : "Colocar no ar."),
      h("p", { class: "sub" }, "Você precisa de uma VPS com Ubuntu 24.04 e 4 GB de memória. Qualquer provedor serve."),
      h("div", { class: "campos" },
        h("div", { class: chave ? "dupla" : "" },
          h("label", { for: "ip" }, "IP da VPS", ip),
          chave ? h("label", { for: "senha" }, "Senha da VPS", chave) : null),
        h("p", { class: "leve", style: "margin-top:-12px" }, vps, chave ? "Usa chave SSH? Deixe a senha vazia." : "A senha da VPS vai ser pedida na janela preta do instalador."),
        dominio ? h("label", { for: "dominio" }, "Seu domínio", dominio) : null,
        h("div", {},
          h("h2", {}, "Aponte o domínio para a VPS"),
          h("p", { class: "leve" }, "Crie estes dois registros onde você comprou o domínio. Pode instalar antes: o HTTPS espera."),
          registros),
      ),
      erro,
      h("div", { class: "fileira bloco" }, botao, h("button", { type: "button", class: "link", onclick: conferir }, "Conferir de novo"), h("button", { type: "button", class: "link", onclick: inicio }, "Voltar")),
    ),
    video("no-ar", "Ver um vídeo deste passo"),
  );
  const lembrar = () => { sessionStorage.setItem("ip", ip.value.trim()); if (dominio) sessionStorage.setItem("dominio", dominio.value.trim()); };
  let espera;
  for (const c of [ip, dominio]) c?.addEventListener("input", () => { lembrar(); clearTimeout(espera); espera = setTimeout(conferir, 600); });
  void conferir();
  relogio = setInterval(() => { if (document.visibilityState === "visible") void conferir(); }, 6_000);
}

async function comecar(pedido) {
  const r = await api("comecar", pedido);
  if (r.erro) return r;
  andamento();
}

const TITULO = { computador: "Preparando tudo no seu computador.", docker: "Preparando os contêineres.", vps: "Instalando na sua VPS." };
const tempo = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

function andamento() {
  const lista = h("ol", { class: "etapas" });
  const registro = h("pre", {});
  const titulo = h("h1", {}, "Preparando.");
  const parar = h("button", { class: "link", onclick: async () => { parar.disabled = true; await api("parar"); inicio(); } }, "Parar a instalação");
  mostrar(titulo, h("p", { class: "sub" }, "Pode deixar aqui e fazer outra coisa. Na primeira vez leva alguns minutos."), lista,
    h("details", {}, h("summary", {}, "Ver o que está acontecendo"), registro), parar);
  const desenhar = async () => {
    const e = await api("estado").catch(() => null);
    if (!lista.isConnected) return;
    if (!e) return void (titulo.textContent = "A janela do instalador foi fechada. Abra o instalador de novo.");
    if (e.fase === "pronto") return pronto(e);
    if (e.fase === "erro") return parou(e);
    if (e.fase === "parado") return inicio();
    titulo.textContent = TITULO[e.jeito];
    raiz.setProperty("--subida", Math.min(0.92, 0.1 + (Math.max(0, e.etapa) / e.etapas.length) * 0.85));
    lista.replaceChildren(...e.etapas.map((nome, i) => {
      const agora = i === Math.max(0, e.etapa);
      const lado = agora ? (nome.startsWith("Enviar") && e.enviado ? `${e.enviado}%` : tempo(e.agora - e.inicio)) : "";
      return h("li", { "data-e": i < e.etapa ? "feito" : agora ? "agora" : "falta" }, h("span", {}, nome), h("span", {}, lado));
    }));
    const noFim = registro.scrollHeight - registro.scrollTop - registro.clientHeight < 40;
    registro.textContent = e.texto;
    if (noFim) registro.scrollTop = registro.scrollHeight;
  };
  void desenhar();
  relogio = setInterval(desenhar, 1000);
}

function parou(e) {
  mostrar(
    h("h1", {}, "Parou no meio do caminho."),
    h("p", { class: "sub" }, h("b", {}, e.erro.oque)),
    h("p", { class: "sub" }, e.erro.fazer),
    h("div", { class: "fileira bloco" },
      h("button", { onclick: async () => { await api("voltar"); if (e.jeito === "vps") noAr(); else comecar({ jeito: e.jeito }); } }, "Tentar de novo"),
      h("button", { class: "link", onclick: async () => { await api("voltar"); inicio(); } }, "Voltar ao começo")),
    h("details", {}, h("summary", {}, "Ver o registro"), h("pre", {}, e.texto)),
    h("p", { class: "leve" }, "Se precisar de ajuda, mande o arquivo instalacao.log, que está na pasta do sistema."),
  );
}

function pronto(e) {
  const { url, email, senha: nova } = e.resultado;
  const aqui = e.jeito !== "vps";
  raiz.setProperty("--subida", 1);
  const entrar = h("a", { class: "botao", href: `${url}/login?redirect=/admin/conexoes`, target: "_blank", rel: "noreferrer" }, "Entrar no meu sistema");
  const linha = (nome, valor) => h("div", {}, h("span", {}, nome), h("code", {}, valor), copiar(valor));
  const https = aqui ? null : h("p", { class: "leve recado", role: "status" }, "Esperando o seu domínio apontar para a VPS. Assim que apontar, o HTTPS sai sozinho.");
  const titulo = h("h1", {}, aqui ? "Pronto. É todo seu." : "Instalado. Falta só o domínio.");
  mostrar(
    titulo,
    h("p", { class: "sub" }, nova ? "Guarde a senha agora. Ela não aparece de novo." : dados.marca.senha ? "Entre com o seu e-mail e a senha que você criou." : "Entre com o seu e-mail e a senha da primeira instalação."),
    h("div", { class: "acesso" }, linha("Endereço", url), linha("E-mail", email || dados.marca.email), nova ? linha("Senha", nova) : null),
    https,
    h("div", { class: "fileira bloco" }, entrar, h("a", { class: "botao claro", href: url, target: "_blank", rel: "noreferrer" }, "Ver o site"), e.jeito === "computador" ? h("button", { class: "link", onclick: async (b) => { b.target.disabled = true; await api("parar"); dados = await api("inicio"); inicio(); } }, "Desligar") : h("button", { class: "link", onclick: async () => { await api("voltar"); inicio(); } }, "Voltar ao começo")),
    e.jeito === "computador" ? h("p", { class: "leve recado" }, "Enquanto usa, deixe a janela do instalador aberta. Para voltar outro dia, abra o instalador de novo: os dados ficam.") : null,
  );
  if (https) {
    const ver = async () => {
      if (!(await api("https").catch(() => ({}))).ok || !https.isConnected) return;
      clearInterval(relogio);
      titulo.textContent = "No ar. Pode divulgar.";
      https.textContent = "Domínio e HTTPS funcionando.";
    };
    void ver();
    relogio = setInterval(ver, 8000);
  }
}

(async () => {
  mostrar(h("h1", {}, "Conferindo o seu computador."));
  dados = await api("inicio").catch(() => null);
  if (!dados || dados.erro) return mostrar(h("h1", {}, "Abra pelo instalador."), h("p", { class: "sub" }, dados?.erro ?? "A janela do instalador foi fechada. Abra de novo."));
  raiz.setProperty("--marca", dados.marca.cor);
  document.title = `Instalar ${dados.marca.empresa}`;
  const e = await api("estado");
  if (e.fase === "indo") andamento();
  else if (e.fase === "pronto") pronto(e);
  else if (e.fase === "erro") parou(e);
  else inicio();
})();
