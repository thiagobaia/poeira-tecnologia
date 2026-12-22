"use client";

import { useStoreInteractivityOptional } from "@/components/store/store-interactivity";
import { SOCIAL_ICONS } from "@/components/tenant-public/social-icons";
import type { ServicoPublico, TenantPublicPageProps } from "@/components/tenant-public/types";
import { tempoDoServico, formatarMoeda } from "@/lib/format";
import { resolverRedesSociaisPublicas } from "@/lib/redes-sociais";
import { buildWhatsAppLink } from "@/lib/whatsapp";
import dynamic from "next/dynamic";

/** O que Quintal (pet shop) e Ateliê (estética) têm em comum: dados do Meu Site e cliques. */

export const Mapa = dynamic(() => import("@/components/maps/leaflet-map").then((m) => ({ default: m.LeafletMapView })), { ssr: false });

const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const semCentavos = (v: number | string) => formatarMoeda(v).replace(/,00$/, "");

export const tempoDo = (servico: ServicoPublico) => tempoDoServico(servico);

/** Mural de 4 colunas (2 no celular) que fecha sem buraco: uma foto grande e as largas que faltarem. */
export const tamanhoNoMural = (i: number, total: number) =>
  i === 0 ? "grande" : i <= (4 - ((total + 3) % 4)) % 4 ? "larga" : undefined;

export function useVitrine(props: TenantPublicPageProps) {
  const store = useStoreInteractivityOptional();
  const { loginPath, telefone, avaliacoes, funcionamento } = props;

  const agendar = (prefill?: { servicoId?: string; profissionalId?: string; pularProfissional?: boolean }) => {
    if (store) store.openAgendamento(prefill);
    else window.location.assign(loginPath);
  };

  const nota =
    props.mostrarAvaliacoes && avaliacoes.length
      ? (props.notaResumo ?? { media: avaliacoes.reduce((a, x) => a + x.nota, 0) / avaliacoes.length, total: avaliacoes.length })
      : null;
  const endereco = props.mostrarEndereco ? (props.enderecoFormatado ?? props.endereco)?.trim() || null : null;
  const lugar = props.mostrarEndereco && props.latitude !== null && props.longitude !== null ? { latitude: props.latitude, longitude: props.longitude } : null;
  const [situacao, detalhe] = (funcionamento?.status ?? "").split(" · ");

  return {
    store,
    agendar,
    podeAgendar: store ? store.podeAgendar : true,
    textoAgendar: props.agendaAberta === false ? "Agendar pelo WhatsApp" : "Agendar horário",
    fotos: (props.fotosDoNegocio?.length ? props.fotosDoNegocio : []).filter((u) => u.trim()),
    nota: nota ? { valor: decimal.format(nota.media), total: nota.total } : null,
    endereco,
    lugar,
    mapaHref: lugar
      ? `https://www.google.com/maps/search/?api=1&query=${lugar.latitude},${lugar.longitude}`
      : endereco
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
        : null,
    whats: telefone?.trim() && (props.mostrarWhatsapp || props.mostrarTelefone) ? buildWhatsAppLink(telefone, "Olá! Vi o site de vocês e gostaria de agendar.") : null,
    telefoneVisivel: props.mostrarTelefone ? telefone?.trim() || null : null,
    planoHref: (nome: string, preco: number) => (telefone?.trim() ? buildWhatsAppLink(telefone, `Olá! Quero o plano ${nome} (${formatarMoeda(preco)}).`) : null),
    redes: props.mostrarRedesSociais
      ? resolverRedesSociaisPublicas({ instagram: props.instagram, facebook: props.facebook, tiktok: props.tiktok, youtube: props.youtube, siteUrl: props.siteUrl })
      : [],
    sobre: props.sobreEhPadrao || /^bem-vind/i.test(props.sobre ?? "") ? "" : (props.sobre ?? "").trim(),
    comentarios: props.mostrarAvaliacoes ? avaliacoes.filter((a) => a.comentario.trim()).slice(0, 3) : [],
    // Portfólio primeiro (com o antes, se tiver) e a galeria completa o mural.
    trabalhos: [
      ...(props.portfolioItens ?? []).map((i, n) => ({ id: i.id, url: i.fotoDepois, antes: i.fotoAntes, legenda: i.titulo || i.servicoNome, abrir: store ? () => store.openGaleria((props.galeriaFotos?.length ?? 0) + n) : null })),
      ...(props.galeriaFotos ?? []).map((url, i) => ({ id: url, url, antes: null, legenda: null, abrir: store ? () => store.openGaleria(i) : null })),
    ].slice(0, 8),
    servicos: props.mostrarServicos ? props.servicos : [],
    equipe: props.mostrarProfissionais ? props.profissionais : [],
    produtos: props.produtos.slice(0, 10),
    local: props.mostrarEndereco ? [props.bairro, props.cidade].filter(Boolean).join(", ") || null : null,
    situacao: situacao || null,
    detalhe: detalhe || null,
    dias: funcionamento?.dias ?? null,
    hoje: funcionamento?.hoje ?? null,
  };
}

export function Redes({ redes }: { redes: ReturnType<typeof useVitrine>["redes"] }) {
  return redes.map((rede) => {
    const Icone = SOCIAL_ICONS[rede.tipo];
    return <a key={rede.tipo} href={rede.url} target="_blank" rel="noopener noreferrer" aria-label={rede.label}><Icone width={22} height={22} /></a>;
  });
}

export function Horarios({ v, className }: { v: ReturnType<typeof useVitrine>; className: string }) {
  if (!v.dias) return null;
  return (
    <table className={className}>
      <tbody>
        {v.dias.map((dia) => (
          <tr key={dia.dia} data-hoje={dia.dia === v.hoje ? "sim" : undefined}>
            <th scope="row">{dia.nome.replace("-feira", "")}</th>
            <td>{dia.texto}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Estrelas({ nota, className }: { nota: number; className: string }) {
  return (
    <span className={className} role="img" aria-label={`Nota ${nota} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" width="20" height="20" aria-hidden opacity={i <= Math.round(nota) ? 1 : 0.25}>
          <path fill="currentColor" d="M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3l-6 3.3 1.3-6.7-5-4.7 6.8-.8z" />
        </svg>
      ))}
    </span>
  );
}
