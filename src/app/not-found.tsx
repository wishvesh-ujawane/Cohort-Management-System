import { wording } from "@/core/wording/catalogue";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-reading px-16 py-48">
      <h1 className="text-page-title">{wording("page.notFound.title")}</h1>
      <p className="mt-8 text-text-secondary">
        {wording("page.notFound.body")}
      </p>
    </main>
  );
}
