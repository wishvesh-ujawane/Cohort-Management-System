import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/ui/cn";

type ButtonVariant = "primary" | "secondary";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  // Every interactive element carries a test identifier (DESIGN §5.1).
  testId: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border-accent-base bg-accent-base text-text-on-accent hover:border-accent-hover hover:bg-accent-hover active:border-accent-pressed active:bg-accent-pressed",
  secondary:
    "border-border-strong bg-surface-raised text-text-primary hover:bg-surface-subtle active:bg-surface-subtle",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-control-sm px-8",
  md: "h-control-md px-12",
  lg: "h-control-lg px-16",
};

export function Button({
  variant = "secondary",
  size = "md",
  testId,
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-testid={testId}
      className={cn(
        "inline-flex items-center justify-center gap-8 rounded-sm border text-body-dense",
        "transition-colors duration-(--motion-duration-fast) ease-(--motion-easing-enter)",
        "disabled:cursor-not-allowed disabled:border-border-default disabled:bg-surface-subtle disabled:text-text-disabled",
        "pointer-coarse:h-control-touch",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    />
  );
}
