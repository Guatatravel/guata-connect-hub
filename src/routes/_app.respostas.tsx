import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/respostas")({
  head: () => ({ meta: [
    { title: "Respostas rápidas — Guatá Channel" },
    { name: "description", content: "Acesse as respostas rápidas do atendimento nas configurações do Guatá Channel." },
    { property: "og:title", content: "Respostas rápidas — Guatá Channel" },
    { property: "og:description", content: "Gerencie as respostas rápidas do atendimento no Guatá Channel." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Navigate to="/configuracoes" search={{ tab: "agencia", canal: "whatsapp" }} replace />,
});
