"use client";

import {
  atualizarVideo,
  criarVideo,
  definirVideoAtivo,
  excluirVideo,
  reordenarVideos,
  type AprendizadoActionState,
} from "@/actions/admin/aprendizado";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { getYoutubeThumbnailUrl } from "@/lib/youtube";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useState,
  useTransition,
  type DragEvent,
} from "react";
import { toast } from "sonner";

type VideoItem = {
  id: string;
  titulo: string;
  youtubeUrl: string;
  descricao: string | null;
  duracao: number | null;
  thumbnailUrl: string | null;
  ativo: boolean;
  ordem: number;
};

const initialState: AprendizadoActionState = { success: false, message: "" };

function VideoRow({
  video,
  arrastavel,
  arrastando,
  onDragStart,
  onDragOver,
  onDrop,
}: {
  video: VideoItem;
  arrastavel: boolean;
  arrastando: boolean;
  onDragStart: () => void;
  onDragOver: (event: DragEvent) => void;
  onDrop: () => void;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [ativo, setAtivo] = useState(video.ativo);
  const [state, formAction, isPending] = useActionState(
    atualizarVideo,
    initialState,
  );
  const thumb =
    video.thumbnailUrl || getYoutubeThumbnailUrl(video.youtubeUrl);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setEditando(false);
      router.refresh();
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  async function excluir() {
    if (!confirm(`Remover o vídeo "${video.titulo}"?`)) return;
    const result = await excluirVideo(video.id);
    if (!result.success) {
      toast.error(result.message);
      return;
    }
    toast.success(result.message);
    router.refresh();
  }

  async function alternarAtivo() {
    setAtivo((v) => !v);
    const result = await definirVideoAtivo(video.id, !ativo);
    if (!result.success) {
      toast.error(result.message);
      setAtivo((v) => !v);
    }
  }

  if (editando) {
    return (
      <li className="rounded-xl border border-border bg-surface p-4">
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="id" value={video.id} />
          <FormField
            id={`titulo-${video.id}`}
            name="titulo"
            label="Título do vídeo"
            defaultValue={video.titulo}
            error={state.fieldErrors?.titulo?.[0]}
          />
          <FormField
            id={`youtubeUrl-${video.id}`}
            name="youtubeUrl"
            label="URL do YouTube"
            defaultValue={video.youtubeUrl}
            error={state.fieldErrors?.youtubeUrl?.[0]}
          />
          <FormField
            id={`descricao-${video.id}`}
            name="descricao"
            label="Descrição (opcional)"
            defaultValue={video.descricao ?? ""}
            required={false}
            error={state.fieldErrors?.descricao?.[0]}
          />
          <FormField
            id={`duracao-${video.id}`}
            name="duracao"
            label="Duração em segundos (opcional)"
            type="number"
            defaultValue={video.duracao != null ? String(video.duracao) : ""}
            required={false}
            error={state.fieldErrors?.duracao?.[0]}
          />
          <FormField
            id={`thumbnailUrl-${video.id}`}
            name="thumbnailUrl"
            label="Thumbnail URL (opcional)"
            defaultValue={video.thumbnailUrl ?? ""}
            required={false}
            error={state.fieldErrors?.thumbnailUrl?.[0]}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={isPending}>
              Salvar
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEditando(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      draggable={arrastavel}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 transition-opacity ${
        arrastando ? "opacity-50" : ""
      }`}
    >
      {arrastavel ? (
        <span className="cursor-grab select-none text-muted" aria-hidden>
          ⠿
        </span>
      ) : null}
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt=""
          className="h-10 w-16 shrink-0 rounded-md object-cover"
        />
      ) : (
        <div className="h-10 w-16 shrink-0 rounded-md bg-border/60" />
      )}
      <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
        {video.titulo}
      </p>
      <button
        type="button"
        onClick={alternarAtivo}
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
      >
        {ativo ? "Ativo" : "Inativo"}
      </button>
      <button
        type="button"
        onClick={() => setEditando(true)}
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
      >
        Editar
      </button>
      <button
        type="button"
        onClick={excluir}
        className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-500"
      >
        Remover
      </button>
    </li>
  );
}

function NovoVideoForm({ moduloId }: { moduloId: string }) {
  const router = useRouter();
  const action = criarVideo.bind(null, moduloId);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setAberto(false);
      router.refresh();
    } else {
      toast.error(state.message);
    }
  }, [state, router]);

  if (!aberto) {
    return (
      <Button type="button" variant="secondary" onClick={() => setAberto(true)}>
        Adicionar vídeo
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-3 rounded-xl border border-border bg-surface p-4"
    >
      <FormField
        id="novo-video-titulo"
        name="titulo"
        label="Título do vídeo"
        placeholder="Como cadastrar um cliente"
        error={state.fieldErrors?.titulo?.[0]}
      />
      <FormField
        id="novo-video-youtubeUrl"
        name="youtubeUrl"
        label="URL do YouTube"
        placeholder="https://youtu.be/... ou youtube.com/watch?v=..."
        error={state.fieldErrors?.youtubeUrl?.[0]}
      />
      <FormField
        id="novo-video-descricao"
        name="descricao"
        label="Descrição (opcional)"
        placeholder="O que a aula cobre em 1–2 linhas"
        required={false}
        error={state.fieldErrors?.descricao?.[0]}
      />
      <FormField
        id="novo-video-duracao"
        name="duracao"
        label="Duração em segundos (opcional)"
        type="number"
        placeholder="222"
        required={false}
        error={state.fieldErrors?.duracao?.[0]}
      />
      <FormField
        id="novo-video-thumbnailUrl"
        name="thumbnailUrl"
        label="Thumbnail URL (opcional)"
        placeholder="Deixe vazio para usar a do YouTube"
        required={false}
        error={state.fieldErrors?.thumbnailUrl?.[0]}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          Adicionar
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setAberto(false)}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}

export function AdminAprendizadoVideos({
  moduloId,
  videos,
}: {
  moduloId: string;
  videos: VideoItem[];
}) {
  const [ordemOtimista, setOrdemOtimista] = useState<string[] | null>(null);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const videosOrdenados = ordemOtimista
    ? [
        ...ordemOtimista
          .map((id) => videos.find((v) => v.id === id))
          .filter((v): v is VideoItem => Boolean(v)),
        ...videos.filter((v) => !ordemOtimista.includes(v.id)),
      ]
    : videos;

  function onDrop(targetId: string) {
    if (!arrastandoId || arrastandoId === targetId) return;

    const baseIds = (ordemOtimista ?? videosOrdenados.map((v) => v.id)).slice();
    const fromIndex = baseIds.indexOf(arrastandoId);
    const toIndex = baseIds.indexOf(targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const [movidoId] = baseIds.splice(fromIndex, 1);
    baseIds.splice(toIndex, 0, movidoId);
    setOrdemOtimista(baseIds);
    setArrastandoId(null);

    startTransition(async () => {
      const result = await reordenarVideos(moduloId, baseIds);
      if (!result.success) toast.error(result.message);
    });
  }

  return (
    <div className="space-y-4">
      {videosOrdenados.length === 0 ? (
        <p className="text-sm text-muted">Nenhum vídeo neste módulo ainda.</p>
      ) : (
        <ul className="space-y-2">
          {videosOrdenados.map((video) => (
            <VideoRow
              key={video.id}
              video={video}
              arrastavel={videosOrdenados.length > 1}
              arrastando={arrastandoId === video.id}
              onDragStart={() => setArrastandoId(video.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => onDrop(video.id)}
            />
          ))}
        </ul>
      )}
      <NovoVideoForm moduloId={moduloId} />
    </div>
  );
}
