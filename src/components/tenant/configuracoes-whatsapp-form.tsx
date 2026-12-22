"use client";

import {
  enviarTesteWhatsApp,
  salvarWhatsappTemplates,
  type ConfiguracaoActionState,
} from "@/actions/tenant/configuracoes";
import { ConfiguracoesWhatsappConexao } from "@/components/tenant/configuracoes-whatsapp-conexao";
import {
  FieldGroupAccordion,
  FieldGroupList,
} from "@/components/tenant/configuracoes-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SaveFormButton } from "@/components/ui/save-form-button";
import { FormField } from "@/components/ui/form-field";
import { PANEL_INPUT_CLASS } from "@/components/ui/panel-input";
import { TextareaField } from "@/components/ui/textarea-field";
import type { WhatsAppTemplateTipo } from "@/lib/whatsapp-templates";
import { WHATSAPP_TEMPLATE_VARS } from "@/lib/whatsapp-templates";
import { formatarNumeroWhatsAppExibicao } from "@/lib/whatsapp";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";

const initialState: ConfiguracaoActionState = {
  success: false,
  message: "",
};

type ConfiguracoesWhatsappFormProps = {
  tenantSlug: string;
  templates: {
    confirmar: string;
    cancelar: string;
    remarcar: string;
  };
  conexao: {
    conectado: boolean;
    numero: string | null;
    conectadoEm: string | null;
  };
};

const TIPO_MENSAGEM_OPCOES = [
  { value: "confirmar", label: "Confirmação de agendamento" },
  { value: "cancelar", label: "Cancelamento" },
  { value: "remarcar", label: "Remarcação" },
] as const;

const selectClassName = PANEL_INPUT_CLASS;

function TemplateStatusBadge({ conectado }: { conectado: boolean }) {
  if (conectado) {
    return <Badge variant="success">Ativo</Badge>;
  }

  return <Badge variant="neutral">WhatsApp não conectado</Badge>;
}

type UltimoEnvioTeste = {
  mensagem: string;
  enviadoPara: string;
};

function ConfiguracoesWhatsappTeste({
  tenantSlug,
  conectado,
  numeroConectado,
}: {
  tenantSlug: string;
  conectado: boolean;
  numeroConectado: string | null;
}) {
  const [tipo, setTipo] = useState<WhatsAppTemplateTipo>("confirmar");
  const [numeroDestino, setNumeroDestino] = useState("");
  const [isEnviando, setIsEnviando] = useState(false);
  const [ultimoEnvio, setUltimoEnvio] = useState<UltimoEnvioTeste | null>(null);

  if (!conectado) {
    return null;
  }

  async function handleEnviarTeste() {
    setIsEnviando(true);
    try {
      const resultado = await enviarTesteWhatsApp(
        tenantSlug,
        tipo,
        numeroDestino.trim() || undefined,
      );

      if (resultado.sucesso && resultado.mensagemEnviada) {
        const bruto = numeroDestino.trim() || numeroConectado;
        toast.success("Mensagem enviada!");
        setUltimoEnvio({
          mensagem: resultado.mensagemEnviada,
          enviadoPara: bruto ? formatarNumeroWhatsAppExibicao(bruto) : "",
        });
        return;
      }

      toast.error(resultado.erro ?? "Não foi possível enviar a mensagem de teste.");
    } catch {
      toast.error("Não foi possível enviar a mensagem de teste.");
    } finally {
      setIsEnviando(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-[15px] font-semibold text-foreground">
          Testar envio de mensagem
        </h3>
        <p className="mt-1 text-[13px] text-muted">
          Envie uma mensagem de teste para confirmar que a integração está
          funcionando.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="whatsappTesteTipo"
            className="block text-sm font-medium tracking-wide text-concreto"
          >
            Tipo de mensagem
          </label>
          <select
            id="whatsappTesteTipo"
            value={tipo}
            onChange={(event) =>
              setTipo(event.target.value as WhatsAppTemplateTipo)
            }
            className={selectClassName}
          >
            {TIPO_MENSAGEM_OPCOES.map((opcao) => (
              <option key={opcao.value} value={opcao.value}>
                {opcao.label}
              </option>
            ))}
          </select>
        </div>

        <FormField
          id="whatsappTesteNumero"
          name="whatsappTesteNumero"
          label="Número de destino"
          placeholder="(31) 99999-0000"
          required={false}
          hint="Deixe em branco para enviar para o número conectado"
          value={numeroDestino}
          onChange={(event) => setNumeroDestino(event.target.value)}
        />

        <Button
          type="button"
          onClick={handleEnviarTeste}
          disabled={!conectado || isEnviando}
          title={!conectado ? "Conecte o WhatsApp primeiro" : undefined}
        >
          {isEnviando ? "Enviando..." : "Enviar teste"}
        </Button>
      </div>

      {ultimoEnvio ? (
        <div
          className="rounded-2xl p-4"
          style={{ background: "var(--color-background-secondary)" }}
        >
          <p className="whitespace-pre-wrap text-sm text-foreground">
            {ultimoEnvio.mensagem}
          </p>
          {ultimoEnvio.enviadoPara ? (
            <p className="mt-3 text-xs text-muted">
              Enviado para: {ultimoEnvio.enviadoPara}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

export function ConfiguracoesWhatsappForm({
  tenantSlug,
  templates,
  conexao,
}: ConfiguracoesWhatsappFormProps) {
  const router = useRouter();
  const [whatsappConectado, setWhatsappConectado] = useState(conexao.conectado);
  const [state, formAction, isPending] = useActionState(
    salvarWhatsappTemplates.bind(null, tenantSlug),
    initialState,
  );
  const [dirty, setDirty] = useState(false);
  const [saveTrigger, setSaveTrigger] = useState(0);
  const [accordionAberto, setAccordionAberto] = useState<string | null>(null);

  useEffect(() => {
    if (!state.message) return;
    if (state.success) {
      toast.success(state.message);
      setSaveTrigger((current) => current + 1);
      setDirty(false);
      router.refresh();
      return;
    }
    toast.error(state.message);
  }, [state, router]);

  return (
    <div className="grid gap-4">
      <ConfiguracoesWhatsappConexao
        tenantSlug={tenantSlug}
        onEstadoChange={setWhatsappConectado}
      />

      <form action={formAction} className="grid gap-4" onChange={() => setDirty(true)}>
        <FieldGroupList
          openId={accordionAberto}
          onToggle={(id) =>
            setAccordionAberto((current) => (current === id ? null : id))
          }
        >
          <p className="px-2 pt-2 text-[15px] text-aco">
          {whatsappConectado
            ? "Com o WhatsApp conectado, as mensagens são enviadas automaticamente ao criar, cancelar ou remarcar agendamentos."
            : "Sem conexão, as mensagens abrem no seu WhatsApp para envio manual. Use variáveis: "}
          {!whatsappConectado ? WHATSAPP_TEMPLATE_VARS.join(", ") : null}
          {!whatsappConectado ? "." : null}
          </p>
          <FieldGroupAccordion
            id="whatsapp-confirmacao"
            title="Mensagem de confirmação"
            badge={<TemplateStatusBadge conectado={whatsappConectado} />}
            isFirst
          >
            <TextareaField
              id="whatsappConfirmarTemplate"
              name="whatsappConfirmarTemplate"
              label="Mensagem ao confirmar agendamento"
              defaultValue={templates.confirmar}
              error={state.fieldErrors?.whatsappConfirmarTemplate?.[0]}
            />
          </FieldGroupAccordion>

          <FieldGroupAccordion
            id="whatsapp-cancelamento"
            title="Mensagem de cancelamento"
            badge={<TemplateStatusBadge conectado={whatsappConectado} />}
          >
            <TextareaField
              id="whatsappCancelarTemplate"
              name="whatsappCancelarTemplate"
              label="Mensagem ao cancelar"
              defaultValue={templates.cancelar}
              error={state.fieldErrors?.whatsappCancelarTemplate?.[0]}
            />
          </FieldGroupAccordion>

          <FieldGroupAccordion
            id="whatsapp-remarcacao"
            title="Mensagem de remarcação"
            badge={<TemplateStatusBadge conectado={whatsappConectado} />}
            isLast
          >
            <TextareaField
              id="whatsappRemarcarTemplate"
              name="whatsappRemarcarTemplate"
              label="Mensagem ao remarcar"
              defaultValue={templates.remarcar}
              error={state.fieldErrors?.whatsappRemarcarTemplate?.[0]}
            />
          </FieldGroupAccordion>
          {/* Rodapé do painel: salvar. */}
          <div className="flex">
            <SaveFormButton
              isPending={isPending}
              isDirty={dirty}
              saveTrigger={saveTrigger}
              idleLabel="Salvar mensagens"
            />
          </div>
        </FieldGroupList>

      </form>

      {whatsappConectado ? (
        <ConfiguracoesWhatsappTeste
          tenantSlug={tenantSlug}
          conectado={whatsappConectado}
          numeroConectado={conexao.numero}
        />
      ) : null}
    </div>
  );
}
