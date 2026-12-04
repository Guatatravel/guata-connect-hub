import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { fetchActiveOrgLogoUrl, fetchLogoUrl } from "@/lib/branding.functions";
import { cn } from "@/lib/utils";

export const logoQueryKey = ["branding-logo"] as const;
export const orgLogoQueryKey = (organizationId?: string | null) =>
  ["branding-logo-org", organizationId ?? "none"] as const;

/** Login / páginas públicas — logo Guatá. */
export function useLogoUrl(enabled = true) {
  return useQuery({
    queryKey: logoQueryKey,
    queryFn: async () => (await fetchLogoUrl()).url,
    staleTime: 60 * 1000,
    enabled,
  });
}

/** Painel autenticado — logo da org ativa. */
export function useOrgLogoUrl(organizationId?: string | null, enabled = true) {
  const fetchFn = useServerFn(fetchActiveOrgLogoUrl);
  return useQuery({
    queryKey: orgLogoQueryKey(organizationId),
    queryFn: async () => {
      const r = await fetchFn();
      return r.url;
    },
    staleTime: 60 * 1000,
    enabled,
  });
}

export function BrandLogo({
  className,
  fallbackClassName,
  scope = "public",
  organizationId,
}: {
  className?: string;
  fallbackClassName?: string;
  /** public = Guatá (login); org = agência ativa no painel */
  scope?: "public" | "org";
  organizationId?: string | null;
}) {
  const publicLogo = useLogoUrl(scope === "public");
  const orgLogo = useOrgLogoUrl(organizationId, scope === "org");
  const { data: url, isPending } = scope === "org" ? orgLogo : publicLogo;

  if (isPending) {
    return <div className={cn("rounded-full bg-muted", className)} aria-hidden />;
  }
  if (url) {
    return (
      <img
        src={url}
        alt="Logo do portal"
        className={cn("object-contain rounded-full bg-card", className)}
      />
    );
  }
  return (
    <div
      className={cn(
        "rounded-full bg-accent flex items-center justify-center shadow-sm text-accent-foreground",
        className,
        fallbackClassName,
      )}
    >
      🦫
    </div>
  );
}
