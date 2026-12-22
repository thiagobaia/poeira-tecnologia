import {
  SettingCard,
  configSecondaryButtonClass,
} from "@/components/comercial/configuracoes/setting-card";

type SobreTabProps = {
  versao: string;
  buildDate: string;
};

export function SobreTab({ versao, buildDate }: SobreTabProps) {
  return (
    <div className="space-y-4">
      <SettingCard
        title="Sobre este painel"
        description="Informações da versão em execução."
      >
        <dl className="grid gap-4 text-[14px] sm:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-widest text-muted">
              Versão
            </dt>
            <dd className="mt-1 font-semibold tabular-nums text-foreground">
              {versao}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-muted">
              Ambiente
            </dt>
            <dd className="mt-1 font-semibold text-foreground">
              {process.env.NODE_ENV === "production"
                ? "Produção"
                : "Desenvolvimento"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-widest text-muted">
              Build
            </dt>
            <dd className="mt-1 tabular-nums text-foreground">{buildDate}</dd>
          </div>
        </dl>
      </SettingCard>

      <SettingCard
        title="Legal"
        description="Termos e política de privacidade da Poeira Tecnologia."
      >
        <div className="flex flex-wrap gap-2">
          <a
            href="/termos-de-uso"
            className={configSecondaryButtonClass}
          >
            Termos de uso
          </a>
          <a
            href="/politica-de-privacidade"
            className={configSecondaryButtonClass}
          >
            Política de privacidade
          </a>
        </div>
      </SettingCard>
    </div>
  );
}
