"use client";

import { adaptarCopyNicho } from "@/lib/nicho-vocabulario";
import {
  formatarDuracaoVideo,
  getYoutubeEmbedUrl,
  getYoutubeThumbnailUrl,
} from "@/lib/youtube";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Play,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";

export type LearningPainelId =
  | "TENANT"
  | "DASHBOARD"
  | "FERRAMENTAS"
  | "SERVICOS"
  | "AFILIADOS";

type VideoItem = {
  id: string;
  titulo: string;
  youtubeUrl: string;
  descricao: string | null;
  duracao: number | null;
  thumbnailUrl: string | null;
  completed: boolean;
};

type ModuloItem = {
  id: string;
  titulo: string;
  descricao: string | null;
  videos: VideoItem[];
};

type FlatVideo = VideoItem & {
  moduloId: string;
  moduloTitulo: string;
};

type ComoFuncionaPainelProps = {
  painel: LearningPainelId;
  nicho?: string;
  subSegmento?: string | null;
};

function thumbDoVideo(video: VideoItem): string | null {
  return video.thumbnailUrl || getYoutubeThumbnailUrl(video.youtubeUrl);
}

function StatusAula({ completed }: { completed: boolean }) {
  if (completed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
        Concluída
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
      <Circle className="h-3.5 w-3.5" />
      Não assistida
    </span>
  );
}

function PlayerModal({
  video,
  temAnterior,
  temProxima,
  onAnterior,
  onProxima,
  onClose,
  onMarcarConcluida,
}: {
  video: FlatVideo;
  temAnterior: boolean;
  temProxima: boolean;
  onAnterior: () => void;
  onProxima: () => void;
  onClose: () => void;
  onMarcarConcluida: () => void;
}) {
  const embed = getYoutubeEmbedUrl(video.youtubeUrl);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="aula-titulo"
        className="relative z-10 flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
      >
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-widest text-muted">
              {video.moduloTitulo}
            </p>
            <h2
              id="aula-titulo"
              className="mt-1 font-display text-lg font-bold text-foreground"
            >
              {video.titulo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-foreground/5 hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="aspect-video w-full bg-black">
          {embed ? (
            <iframe
              src={embed}
              title={video.titulo}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/70">
              Não foi possível carregar o vídeo.
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onAnterior}
              disabled={!temAnterior}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>
            <button
              type="button"
              onClick={onProxima}
              disabled={!temProxima}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground disabled:opacity-40"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {video.completed ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
              <Check className="h-4 w-4" />
              Concluída
            </span>
          ) : (
            <button
              type="button"
              onClick={onMarcarConcluida}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-tinta hover:opacity-90"
            >
              Marcar como concluída
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

export function ComoFuncionaPainel({ painel, nicho, subSegmento }: ComoFuncionaPainelProps) {
  const [modulos, setModulos] = useState<ModuloItem[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [videoAtivoId, setVideoAtivoId] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelado = false;

    const params = new URLSearchParams({ painel });
    if (nicho) params.set("nicho", nicho);
    fetch(`/api/aprendizado?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error("Falha ao carregar");
        return res.json();
      })
      .then((data: { modulos: ModuloItem[] }) => {
        if (cancelado) return;
        setModulos(
          data.modulos.map((modulo) => ({
            ...modulo,
            titulo: adaptarCopyNicho(modulo.titulo, nicho, subSegmento),
            descricao: modulo.descricao
              ? adaptarCopyNicho(modulo.descricao, nicho, subSegmento)
              : null,
            videos: modulo.videos.map((video) => ({
              ...video,
              titulo: adaptarCopyNicho(video.titulo, nicho, subSegmento),
              descricao: video.descricao
                ? adaptarCopyNicho(video.descricao, nicho, subSegmento)
                : null,
            })),
          })),
        );

        const primeiroIncompleto = data.modulos.find((m) =>
          m.videos.some((v) => !v.completed),
        );
        setOpenId(primeiroIncompleto?.id ?? data.modulos[0]?.id ?? null);
      })
      .catch(() => {
        if (!cancelado) setErro(true);
      });

    return () => {
      cancelado = true;
    };
  }, [painel, nicho, subSegmento]);

  const flatVideos = useMemo<FlatVideo[]>(() => {
    if (!modulos) return [];
    return modulos.flatMap((modulo) =>
      modulo.videos.map((video) => ({
        ...video,
        moduloId: modulo.id,
        moduloTitulo: modulo.titulo,
      })),
    );
  }, [modulos]);

  const videoAtivoIndex = flatVideos.findIndex((v) => v.id === videoAtivoId);
  const videoAtivo =
    videoAtivoIndex >= 0 ? flatVideos[videoAtivoIndex] : null;

  function alternarProgresso(videoId: string, completed: boolean) {
    setModulos((atual) =>
      atual
        ? atual.map((modulo) => ({
            ...modulo,
            videos: modulo.videos.map((video) =>
              video.id === videoId ? { ...video, completed } : video,
            ),
          }))
        : atual,
    );

    startTransition(() => {
      fetch("/api/aprendizado/progresso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId, completed }),
      }).catch(() => {});
    });
  }

  if (erro) {
    return (
      <section className="text-center text-sm text-muted">
        Não foi possível carregar o conteúdo agora. Tente novamente em instantes.
      </section>
    );
  }

  if (!modulos) {
    return (
      <section>
        <p className="text-sm text-muted">Carregando...</p>
      </section>
    );
  }

  const totalVideos = flatVideos.length;
  const concluidos = flatVideos.filter((v) => v.completed).length;
  const percentual =
    totalVideos === 0 ? 0 : Math.round((concluidos / totalVideos) * 100);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Como funciona
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          Aprenda a usar tudo que o sistema oferece pro seu negócio.
        </p>

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>
              Progresso geral: {concluidos} de {totalVideos} aula
              {totalVideos === 1 ? "" : "s"}
            </span>
            <span className="font-semibold text-foreground">{percentual}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border/60">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${percentual}%` }}
            />
          </div>
        </div>
      </section>

      {modulos.length === 0 ? (
        <section className="text-center text-sm text-muted">
          Nenhum conteúdo disponível por aqui ainda.
        </section>
      ) : (
        <div className="space-y-3">
          {modulos.map((modulo) => {
            const open = openId === modulo.id;
            const moduloConcluidos = modulo.videos.filter(
              (v) => v.completed,
            ).length;
            const moduloPct =
              modulo.videos.length === 0
                ? 0
                : Math.round((moduloConcluidos / modulo.videos.length) * 100);

            return (
              <div
                key={modulo.id}
                data-accent-context="neutro"
                className="premium-card overflow-hidden text-foreground"
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : modulo.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-foreground">
                      {modulo.titulo}
                    </p>
                    {modulo.descricao ? (
                      <p className="mt-0.5 text-sm text-muted">
                        {modulo.descricao}
                      </p>
                    ) : null}
                    <div className="mt-2 h-1 w-full max-w-xs overflow-hidden rounded-full bg-border/60">
                      <div
                        className="h-full rounded-full bg-accent/80 transition-[width] duration-300"
                        style={{ width: `${moduloPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm text-muted">
                      {moduloConcluidos}/{modulo.videos.length}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 text-muted transition-transform ${
                        open ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                <div
                  className={`grid transition-[grid-template-rows] duration-250 ease-out ${
                    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                  }`}
                >
                  <div className="overflow-hidden">
                    <ul className="space-y-2 border-t border-border/60 px-3 pb-4 pt-3 sm:px-4">
                      {modulo.videos.map((video) => {
                        const thumb = thumbDoVideo(video);
                        const duracao = formatarDuracaoVideo(video.duracao);

                        return (
                          <li key={video.id}>
                            <button
                              type="button"
                              onClick={() => setVideoAtivoId(video.id)}
                              className="flex w-full gap-3 rounded-xl p-2 text-left transition-colors hover:bg-foreground/[0.03] sm:gap-4"
                            >
                              <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-border/50 sm:w-36">
                                {thumb ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={thumb}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center bg-border/40" />
                                )}
                                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white">
                                    <Play className="h-3.5 w-3.5 fill-current" />
                                  </span>
                                </div>
                                {duracao ? (
                                  <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
                                    {duracao}
                                  </span>
                                ) : null}
                              </div>

                              <div className="min-w-0 flex-1 py-0.5">
                                <p className="text-[15px] font-medium leading-snug text-foreground">
                                  {video.titulo}
                                </p>
                                {video.descricao ? (
                                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                                    {video.descricao}
                                  </p>
                                ) : null}
                                <div className="mt-2">
                                  <StatusAula completed={video.completed} />
                                </div>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                      {modulo.videos.length === 0 ? (
                        <li className="px-2 py-2 text-sm text-muted">
                          Nenhum vídeo neste módulo ainda.
                        </li>
                      ) : null}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {videoAtivo ? (
        <PlayerModal
          video={videoAtivo}
          temAnterior={videoAtivoIndex > 0}
          temProxima={videoAtivoIndex < flatVideos.length - 1}
          onAnterior={() => {
            const prev = flatVideos[videoAtivoIndex - 1];
            if (prev) {
              setVideoAtivoId(prev.id);
              setOpenId(prev.moduloId);
            }
          }}
          onProxima={() => {
            const next = flatVideos[videoAtivoIndex + 1];
            if (next) {
              setVideoAtivoId(next.id);
              setOpenId(next.moduloId);
            }
          }}
          onClose={() => setVideoAtivoId(null)}
          onMarcarConcluida={() => {
            alternarProgresso(videoAtivo.id, true);
          }}
        />
      ) : null}
    </div>
  );
}
