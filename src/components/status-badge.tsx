import {
  EQUIPMENT_STATUS_LABELS,
  type EquipmentStatus,
} from "@/domain/equipment-status";

const STATUS_STYLE_MAP: Record<
  EquipmentStatus,
  { badge: string; dot: string }
> = {
  AGUARDANDO_AVALIACAO: {
    badge:
      "border-[var(--st-wait-bd)] bg-[var(--st-wait-bg)] text-[var(--st-wait-tx)]",
    dot: "bg-[var(--st-wait-dot)]",
  },
  EM_ANALISE: {
    badge:
      "border-[var(--st-anal-bd)] bg-[var(--st-anal-bg)] text-[var(--st-anal-tx)]",
    dot: "bg-[var(--st-anal-dot)]",
  },
  RECEBIDO: {
    badge:
      "border-[var(--st-recv-bd)] bg-[var(--st-recv-bg)] text-[var(--st-recv-tx)]",
    dot: "bg-[var(--st-recv-dot)]",
  },
  APROVADO_REAPROVEITAMENTO: {
    badge:
      "border-[var(--st-appr-bd)] bg-[var(--st-appr-bg)] text-[var(--st-appr-tx)]",
    dot: "bg-[var(--st-appr-dot)]",
  },
  ENCAMINHADO_DOACAO: {
    badge:
      "border-[var(--st-dona-bd)] bg-[var(--st-dona-bg)] text-[var(--st-dona-tx)]",
    dot: "bg-[var(--st-dona-dot)]",
  },
  ENCAMINHADO_RECICLAGEM: {
    badge:
      "border-[var(--st-recy-bd)] bg-[var(--st-recy-bg)] text-[var(--st-recy-tx)]",
    dot: "bg-[var(--st-recy-dot)]",
  },
  CANCELADO: {
    badge:
      "border-[var(--st-canc-bd)] bg-[var(--st-canc-bg)] text-[var(--st-canc-tx)]",
    dot: "bg-[var(--st-canc-dot)]",
  },
};

interface StatusBadgeProps {
  status: EquipmentStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const styles = STATUS_STYLE_MAP[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none ${styles.badge} ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${styles.dot}`}
      />
      {EQUIPMENT_STATUS_LABELS[status]}
    </span>
  );
}
