import { createFileRoute, Navigate } from "@tanstack/react-router";
export const Route = createFileRoute("/_app/instagram")({
  head: () => ({ meta: [
    { title: "Instagram — Guatá Channel" },
    { name: "description", content: "Conecte o Instagram e encaminhe interessados para o WhatsApp." },
    { property: "og:title", content: "Instagram — Guatá Channel" },
    { property: "og:description", content: "Aquisição de viajantes pelo Instagram da agência." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Navigate to="/configuracoes" search={{ tab: "canais", canal: "instagram" }} replace />,
});
