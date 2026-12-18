import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teaches tailwind-merge the token names in tokens.css, so a type role such as "text-label"
// is not mistaken for a colour such as "text-text-primary" and dropped.
const mergeClasses = extendTailwindMerge({
  override: {
    theme: {
      text: [
        "page-title",
        "section-title",
        "subsection-title",
        "body",
        "body-dense",
        "label",
        "caption",
        "numeric-display",
        "mono",
        "input-touch",
      ],
      "font-weight": ["regular", "semibold"],
      shadow: ["level-1", "level-2", "level-3"],
      container: ["form", "form-wide", "reading"],
      breakpoint: ["tablet", "desktop", "wide"],
    },
  },
  extend: {
    theme: {
      spacing: [
        "control-sm",
        "control-md",
        "control-lg",
        "control-touch",
        "row-compact",
        "row-comfortable",
        "row-touch",
        "icon-dense",
        "icon-control",
        "icon-page",
        "sidebar",
        "sidebar-collapsed",
        "top-bar",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return mergeClasses(clsx(inputs));
}
