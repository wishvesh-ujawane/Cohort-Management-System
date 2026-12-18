import {
  IconAlertTriangle,
  IconCheck,
  IconCircle,
  IconClock,
  IconQuestionMark,
  IconX,
  type Icon,
} from "@tabler/icons-react";
import { cn } from "@/ui/cn";

// The six tones of the status vocabulary (DESIGN §6.3). Status words come from the wording catalogue.
export type StatusTone =
  | "neutral"
  | "in-progress"
  | "confirmed"
  | "needs-attention"
  | "failed"
  | "unknown";

const TONES: Record<StatusTone, { classes: string; icon: Icon }> = {
  neutral: {
    classes:
      "border-status-neutral-border bg-status-neutral-bg text-status-neutral-fg",
    icon: IconCircle,
  },
  "in-progress": {
    classes:
      "border-status-in-progress-border bg-status-in-progress-bg text-status-in-progress-fg",
    icon: IconClock,
  },
  confirmed: {
    classes:
      "border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed-fg",
    icon: IconCheck,
  },
  "needs-attention": {
    classes:
      "border-status-needs-attention-border bg-status-needs-attention-bg text-status-needs-attention-fg",
    icon: IconAlertTriangle,
  },
  failed: {
    classes:
      "border-status-failed-border bg-status-failed-bg text-status-failed-fg",
    icon: IconX,
  },
  // Unknown is the only tone with a dashed outline and no fill.
  unknown: {
    classes:
      "border-dashed border-status-unknown-border bg-status-unknown-bg text-status-unknown-fg",
    icon: IconQuestionMark,
  },
};

export interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  // A status may use a more specific icon than its tone's default, keeping the tone's colours.
  icon?: Icon;
}

export function StatusBadge({ tone, label, icon }: StatusBadgeProps) {
  const { classes, icon: defaultIcon } = TONES[tone];
  const StatusIcon = icon ?? defaultIcon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-sm border px-8 text-label whitespace-nowrap",
        classes,
      )}
    >
      <StatusIcon
        aria-hidden="true"
        stroke={1.5}
        className="size-icon-dense shrink-0"
      />
      {label}
    </span>
  );
}
