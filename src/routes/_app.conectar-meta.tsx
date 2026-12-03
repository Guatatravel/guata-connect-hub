import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/conectar-meta")({
  head: () => ({ meta: [
    { title: "Conectar WhatsApp — Guatá Channel" },
    { name: "description", content: "Conexão e coexistência do WhatsApp da agência." },
    { property: "og:title", content: "Conectar WhatsApp — Guatá Channel" },
    { property: "og:description", content: "Gerencie a conexão oficial do WhatsApp." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Navigate to="/configuracoes" search={{ tab: "canais", canal: "whatsapp" }} replace />,
});
