"use client";

import { EmptyState } from "@/components/ui/empty-state";

import {
  atualizarItemPortfolio,
  criarItemPortfolio,
  listarItensPortfolio,
  listarOpcoesPortfolio,
  reordenarPortfolio,
} from "@/actions/tenant/portfolio";
import { PortfolioForm } from "@/components/tenant/portfolio/portfolio-form";
import { PortfolioFormModal } from "@/components/tenant/portfolio/portfolio-form-modal";
import { PortfolioItemCard } from "@/components/tenant/portfolio/portfolio-item-card";
import { Button } from "@/components/ui/button";
import type { PortfolioFormPrefill } from "@/components/tenant/portfolio/portfolio-form";
import { toDateKeyBR } from "@/lib/agenda-date";
import type { PortfolioItemListagem } from "@/lib/portfolio";
import { Images, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

type Opcao = { id: string; nome: string };

type PortfolioCatalogoClientProps = {
  tenantSlug: string;
  prefill?: PortfolioFormPrefill;
  servicosLabel?: string;
};

export function PortfolioCatalogoClient({
  tenantSlug,
  prefill,
  servicosLabel = "serviços",
}: PortfolioCatalogoClientProps) {
  const servicosLabelLower = servicosLabel.toLowerCase();
  const [itens, setItens] = useState<PortfolioItemListagem[]>([]);
  const [servicos, setServicos] = useState<Opcao[]>([]);
  const [profissionais, setProfissionais] = useState<Opcao[]>([]);
  const [profissionalId, setProfissionalId] = useState("");
  const [servicoId, setServicoId] = useState("");
  const [periodoInicio, setPeriodoInicio] = useState("");
  const [periodoFim, setPeriodoFim] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [recarregando, setCarregando] = useState(false);
  const [formAberto, setFormAberto] = useState(Boolean(prefill));
  const [editando, setEditando] = useState<PortfolioItemListagem | null>(null);
  const [pending, startTransition] = useTransition();

  const carregar = useCallback(async () => {
    setCarregando(true);
    const lista = await listarItensPortfolio(tenantSlug, {
      profissionalId: profissionalId || undefined,
      servicoId: servicoId || undefined,
      periodoInicio: periodoInicio || undefined,
      periodoFim: periodoFim || undefined,
    });
    setItens(lista);
    setCarregando(false);
  }, [periodoFim, periodoInicio, profissionalId, servicoId, tenantSlug]);

  // Filtros mudaram: busca de novo; "carregando" sai da chave ainda não carregada.
  const chaveFiltros = [profissionalId, servicoId, periodoInicio, periodoFim].join("|");
  const [chaveCarregada, setChaveCarregada] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    void listarItensPortfolio(tenantSlug, {
      profissionalId: profissionalId || undefined,
      servicoId: servicoId || undefined,
      periodoInicio: periodoInicio || undefined,
      periodoFim: periodoFim || undefined,
    }).then((lista) => {
      if (!vivo) return;
      setItens(lista);
      setChaveCarregada(chaveFiltros);
    });
    return () => {
      vivo = false;
    };
  }, [chaveFiltros, periodoFim, periodoInicio, profissionalId, servicoId, tenantSlug]);
  const carregando = recarregando || chaveCarregada !== chaveFiltros;

  useEffect(() => {
    void listarOpcoesPortfolio(tenantSlug).then((opcoes) => {
      setServicos(opcoes.servicos);
      setProfissionais(opcoes.profissionais);
    });
  }, [tenantSlug]);

  function mudarPeriodo(valor: string) {
    setPeriodo(valor);
    if (valor === "datas") return;
    setPeriodoFim("");
    // Dia de Brasília, contado pra trás.
    setPeriodoInicio(valor ? toDateKeyBR(new Date(Date.now() - Number(valor) * 86_400_000)) : "");
  }

  const publicos = useMemo(
    () => itens.filter((item) => item.publicoOnePage),
    [itens],
  );

  function fecharForm() {
    setFormAberto(false);
    setEditando(null);
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = editando
        ? await atualizarItemPortfolio(tenantSlug, editando.id, formData)
        : await criarItemPortfolio(tenantSlug, formData);
      if (result.success) {
        toast.success(result.message);
        fecharForm();
        await carregar();
      } else {
        toast.error(result.message);
      }
    });
  }

  function mover(id: string, direcao: "up" | "down") {
    const ids = publicos.map((item) => item.id);
    const index = ids.indexOf(id);
    const alvo = direcao === "up" ? index - 1 : index + 1;
    if (index < 0 || alvo < 0 || alvo >= ids.length) return;
    const next = [...ids];
    [next[index], next[alvo]] = [next[alvo], next[index]];
    startTransition(async () => {
      const result = await reordenarPortfolio(tenantSlug, next);
      if (result.success) await carregar();
      else toast.error(result.message);
    });
  }

  const filtrando = Boolean(profissionalId || servicoId || periodo);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="escolha assunto seletor" value={profissionalId} onChange={(event) => setProfissionalId(event.target.value)} aria-label="Filtrar por profissional">
          <option value="">Toda a equipe</option>
          {profissionais.map((pro) => (
            <option key={pro.id} value={pro.id}>
              {pro.nome}
            </option>
          ))}
        </select>
        <select className="escolha assunto seletor" value={servicoId} onChange={(event) => setServicoId(event.target.value)} aria-label={`Filtrar por ${servicosLabelLower.slice(0, -1)}`}>
          <option value="">Todos os {servicosLabelLower}</option>
          {servicos.map((servico) => (
            <option key={servico.id} value={servico.id}>
              {servico.nome}
            </option>
          ))}
        </select>
        <select className="escolha assunto seletor" value={periodo} onChange={(event) => mudarPeriodo(event.target.value)} aria-label="Filtrar por data">
          <option value="">Qualquer data</option>
          <option value="30">Últimos 30 dias</option>
          <option value="90">Últimos 3 meses</option>
          <option value="365">Último ano</option>
          <option value="datas">Escolher datas</option>
        </select>
        {periodo === "datas" ? (
          <span className="flex items-center gap-2 text-sm text-aco">
            <input type="date" className="escolha assunto" value={periodoInicio} onChange={(event) => setPeriodoInicio(event.target.value)} aria-label="De" />
            até
            <input type="date" className="escolha assunto" value={periodoFim} onChange={(event) => setPeriodoFim(event.target.value)} aria-label="Até" />
          </span>
        ) : null}
        <button type="button" className="btn-tinta gap-2 sm:ml-auto" onClick={() => setFormAberto(true)}>
          <Plus className="size-4" aria-hidden />
          Novo trabalho
        </button>
      </div>

      {carregando && itens.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="cartao h-80 animate-pulse" aria-hidden />
          ))}
          <p className="sr-only">Carregando portfólio…</p>
        </div>
      ) : itens.length === 0 ? (
        <section className="cartao">
          {filtrando ? (
            <p className="cartao-apoio px-5 py-14 text-center text-[15px]">Nenhum trabalho com esse filtro.</p>
          ) : (
            <EmptyState
              icone={<Images />}
              titulo="Nenhum trabalho ainda"
              texto="Ponha fotos de antes e depois pra montar a vitrine do seu site."
              acao={
                <Button type="button" onClick={() => setFormAberto(true)}>
                  Novo trabalho
                </Button>
              }
            />
          )}
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {itens.map((item) => (
            <PortfolioItemCard
              key={item.id}
              tenantSlug={tenantSlug}
              item={item}
              mostrarCliente
              mostrarSetas={item.publicoOnePage}
              pending={pending}
              onEdit={(selecionado) => {
                setEditando(selecionado);
                setFormAberto(true);
              }}
              onChanged={() => void carregar()}
              onMove={(direcao) => mover(item.id, direcao)}
            />
          ))}
        </div>
      )}

      {formAberto ? (
        <PortfolioFormModal
          title={editando ? "Editar trabalho" : "Novo trabalho"}
          onClose={fecharForm}
        >
          <PortfolioForm
            tenantSlug={tenantSlug}
            item={editando}
            prefill={editando ? undefined : prefill}
            servicos={servicos}
            profissionais={profissionais}
            pending={pending}
            onCancel={fecharForm}
            onSubmit={handleSubmit}
          />
        </PortfolioFormModal>
      ) : null}
    </div>
  );
}
