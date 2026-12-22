"use client";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { SelectField } from "@/components/ui/select-field";
import { Switch } from "@/components/ui/switch";
import { TextareaField } from "@/components/ui/textarea-field";
import { TenantFilterPill } from "@/components/tenant/tenant-filter-pill";
import { PortfolioClientePicker } from "@/components/tenant/portfolio/portfolio-cliente-picker";
import { PortfolioPhotoField } from "@/components/tenant/portfolio/portfolio-photo-field";
import type { PortfolioItemListagem } from "@/lib/portfolio";
import type { AspectoPortfolio } from "@/lib/portfolio-image-client";
import { useEffect, useMemo, useState } from "react";

export type PortfolioFormPrefill = {
  clienteId?: string;
  clienteNome?: string;
  profissionalId?: string;
  servicoId?: string;
  atendimentoId?: string;
  titulo?: string;
};

type Opcao = { id: string; nome: string };

type PortfolioFormProps = {
  tenantSlug: string;
  item?: PortfolioItemListagem | null;
  prefill?: PortfolioFormPrefill;
  servicos: Opcao[];
  profissionais: Opcao[];
  pending: boolean;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void | Promise<void>;
};

export function PortfolioForm({
  item,
  prefill,
  servicos,
  profissionais,
  pending,
  tenantSlug,
  onCancel,
  onSubmit,
}: PortfolioFormProps) {
  const [titulo, setTitulo] = useState(item?.titulo ?? prefill?.titulo ?? "");
  const [descricao, setDescricao] = useState(item?.descricao ?? "");
  const [servicoId, setServicoId] = useState(item?.servicoId ?? prefill?.servicoId ?? "");
  const [profissionalId, setProfissionalId] = useState(
    item?.profissionalId ?? prefill?.profissionalId ?? (profissionais.length === 1 ? profissionais[0].id : ""),
  );
  const [clienteId, setClienteId] = useState(item?.clienteId ?? prefill?.clienteId ?? "");
  const [clienteNome, setClienteNome] = useState(item?.clienteNome ?? prefill?.clienteNome ?? "");
  const [publico, setPublico] = useState(item?.publicoOnePage ?? false);
  const [destaque, setDestaque] = useState(item?.destaque ?? false);
  const [aspecto, setAspecto] = useState<AspectoPortfolio>("1:1");
  const [fotoDepois, setFotoDepois] = useState<File | null>(null);
  const [fotoAntes, setFotoAntes] = useState<File | null>(null);
  const [removerAntes, setRemoverAntes] = useState(false);

  useEffect(() => {
    if (profissionais.length === 1 && !profissionalId) {
      setProfissionalId(profissionais[0].id);
    }
  }, [profissionalId, profissionais]);

  const previewDepois = useMemo(() => {
    if (fotoDepois) return URL.createObjectURL(fotoDepois);
    return item?.fotoDepois ?? null;
  }, [fotoDepois, item?.fotoDepois]);

  const previewAntes = useMemo(() => {
    if (fotoAntes) return URL.createObjectURL(fotoAntes);
    if (removerAntes) return null;
    return item?.fotoAntes ?? null;
  }, [fotoAntes, item?.fotoAntes, removerAntes]);

  useEffect(() => {
    return () => {
      if (fotoDepois) URL.revokeObjectURL(previewDepois ?? "");
      if (fotoAntes) URL.revokeObjectURL(previewAntes ?? "");
    };
  }, [fotoAntes, fotoDepois, previewAntes, previewDepois]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!fotoDepois && !item?.fotoDepois) return;

    const formData = new FormData();
    formData.set("titulo", titulo);
    formData.set("descricao", descricao);
    formData.set("servicoId", servicoId);
    formData.set("profissionalId", profissionalId);
    formData.set("clienteId", clienteId);
    formData.set("atendimentoId", item?.atendimentoId ?? prefill?.atendimentoId ?? "");
    formData.set("publicoOnePage", publico ? "true" : "false");
    formData.set("destaque", publico && destaque ? "true" : "false");
    if (fotoDepois) formData.set("fotoDepois", fotoDepois);
    if (fotoAntes) formData.set("fotoAntes", fotoAntes);
    if (removerAntes) formData.set("removerFotoAntes", "true");
    await Promise.resolve(onSubmit(formData));
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <TenantFilterPill active={aspecto === "1:1"} onClick={() => setAspecto("1:1")}>
          Quadrado
        </TenantFilterPill>
        <TenantFilterPill active={aspecto === "3:4"} onClick={() => setAspecto("3:4")}>
          3:4
        </TenantFilterPill>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <PortfolioPhotoField
          label="Foto depois"
          obrigatorio
          previewUrl={previewDepois}
          onFile={setFotoDepois}
          aspecto={aspecto}
        />
        <PortfolioPhotoField
          label="Foto antes"
          previewUrl={previewAntes}
          onFile={(file) => {
            setFotoAntes(file);
            setRemoverAntes(false);
          }}
          onClear={() => {
            setFotoAntes(null);
            setRemoverAntes(true);
          }}
          aspecto={aspecto}
        />
      </div>

      <FormField
        id="titulo"
        name="titulo"
        label="Título"
        required={false}
        placeholder="Ex: Micropigmentação fio a fio"
        value={titulo}
        onChange={(event) => setTitulo(event.target.value)}
      />
      <TextareaField
        id="descricao"
        name="descricao"
        label="Descrição"
        required={false}
        rows={3}
        placeholder="Técnica utilizada, tempo de procedimento..."
        value={descricao}
        onChange={(event) => setDescricao(event.target.value)}
      />
      <SelectField
        id="servicoId"
        name="servicoId"
        label="Serviço"
        required={false}
        placeholder="Selecione o serviço"
        value={servicoId}
        onChange={(event) => setServicoId(event.target.value)}
        options={servicos.map((servico) => ({ value: servico.id, label: servico.nome }))}
      />
      <SelectField
        id="profissionalId"
        name="profissionalId"
        label="Profissional"
        required={false}
        placeholder="Selecione a profissional"
        value={profissionalId}
        onChange={(event) => setProfissionalId(event.target.value)}
        options={profissionais.map((pro) => ({ value: pro.id, label: pro.nome }))}
      />
      <PortfolioClientePicker
        tenantSlug={tenantSlug}
        value={clienteId}
        labelExibicao={clienteNome}
        onChange={(id, nome) => {
          setClienteId(id);
          setClienteNome(nome ?? "");
        }}
      />

      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-[var(--trilho)] px-5 py-3.5">
        <div>
          <p className="text-sm font-medium text-foreground">Mostrar no site</p>
        </div>
        <Switch checked={publico} onCheckedChange={setPublico} />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-[var(--trilho)] px-5 py-3.5">
        <div>
          <p className="text-sm font-medium text-foreground">Aparecer primeiro</p>
        </div>
        <Switch checked={destaque} onCheckedChange={setDestaque} disabled={!publico} />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending || (!fotoDepois && !item?.fotoDepois)}>
          {pending ? "Salvando…" : item ? "Salvar alterações" : "Adicionar"}
        </Button>
      </div>
    </form>
  );
}
