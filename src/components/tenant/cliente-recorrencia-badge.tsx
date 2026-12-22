import { Badge } from "@/components/ui/badge";
import {
  CLIENTE_RECORRENCIA_LABELS,
  CLIENTE_RECORRENCIA_VARIANT,
  type ClienteRecorrenciaStatus,
} from "@/lib/cliente-recorrencia-status";

type ClienteRecorrenciaBadgeProps = {
  status: ClienteRecorrenciaStatus;
};

export function ClienteRecorrenciaBadge({ status }: ClienteRecorrenciaBadgeProps) {
  return (
    <Badge variant={CLIENTE_RECORRENCIA_VARIANT[status]}>
      {CLIENTE_RECORRENCIA_LABELS[status]}
    </Badge>
  );
}
