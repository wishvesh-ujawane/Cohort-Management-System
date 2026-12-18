import type { InputHTMLAttributes } from "react";
import { cn } from "@/ui/cn";

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id"
> {
  id: string;
  label: string;
  // Help text sits under the label, in place (DESIGN §5.5).
  hint?: string;
  // What is wrong and how to fix it, shown at the field.
  error?: string;
  testId: string;
}

// A labelled single-line input. Read-only looks different from disabled (DESIGN §6.1).
export function TextField({
  id,
  label,
  hint,
  error,
  testId,
  className,
  ...props
}: TextFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ");

  return (
    <div className="grid gap-4">
      <label htmlFor={id} className="text-label">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-caption text-text-muted">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        data-testid={testId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-control-md w-full rounded-sm border border-border-strong bg-surface-raised px-12 text-body-dense text-text-primary",
          "read-only:border-border-default read-only:bg-surface-subtle",
          "disabled:cursor-not-allowed disabled:border-border-default disabled:bg-surface-subtle disabled:text-text-disabled",
          "aria-invalid:border-status-failed-fg",
          "pointer-coarse:h-control-touch pointer-coarse:text-input-touch",
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-caption text-status-failed-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}
