import type { ReactNode } from "react";

// Admin pages are rendered per request and never cached between users (ARCHITECTURE §6.1).
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
