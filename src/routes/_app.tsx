import { createFileRoute, Outlet, Navigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  SidebarProvider,
  SidebarTrigger,
  SidebarInset,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/guata/app-sidebar";
import { OrgSwitcher } from "@/components/guata/org-switcher";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeNotifications } from "@/hooks/use-realtime-notifications";
import { fetchPanelAccessGate } from "@/lib/organizations.functions";
import { AiQuotaBanner } from "@/components/guata/ai-quota-settings";
import { fetchUiThemeSettings } from "@/lib/ui-theme.functions";
import { DEFAULT_SIDEBAR_PRESET } from "@/lib/ui-theme.shared";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const { loading, user } = useAuth();
  const loadGate = useServerFn(fetchPanelAccessGate);

  const { data: profile } = useQuery({
    queryKey: ["my-profile", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("must_change_password")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: gate, isLoading: gateLoading } = useQuery({
    queryKey: ["panel-access-gate"],
    queryFn: () => loadGate(),
    enabled: Boolean(user?.id),
  });

  if (loading || (user && gateLoading)) return null;
  if (!user) return <Navigate to="/login" />;
  if (profile?.must_change_password) return <Navigate to="/trocar-senha" />;
  if (gate?.hasOrganization === false) return <Navigate to="/sem-agencia" />;
  if (gate && !gate.accessLiberado) return <Navigate to="/aguardando-liberacao" />;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppLayoutInner gate={gate} />
      </div>
    </SidebarProvider>
  );
}

function AppLayoutInner({
  gate,
}: {
  gate?: {
    organizationId?: string | null;
    organizationName?: string;
    isGlobalAdmin?: boolean;
    canManagePartners?: boolean;
    canManageOrgTeam?: boolean;
  };
}) {
  const counts = useRealtimeNotifications();
  const themeFn = useServerFn(fetchUiThemeSettings);
  const { data: theme } = useQuery({
    queryKey: ["ui-theme-effective", gate?.organizationId],
    queryFn: () => themeFn(),
  });

  useEffect(() => {
    // Só aplica quando o tema chegou; enquanto carrega, mantém a cor salva no navegador.
    if (!theme) return;
    const preset = theme.effective ?? DEFAULT_SIDEBAR_PRESET;
    document.documentElement.setAttribute("data-sidebar-theme", preset);
    try {
      localStorage.setItem("guata-sidebar-theme", preset);
    } catch {
      /* navegador sem armazenamento */
    }
  }, [theme?.effective]);

  return (
    <>
        <AppSidebar counts={counts} gate={gate} />
        <SidebarInset>
          <header className="h-14 flex items-center gap-2 border-b border-border/70 bg-card/50 px-4 sticky top-0 z-10 backdrop-blur">
            <SidebarTrigger />
            <div className="font-display text-lg font-semibold text-primary hidden sm:block">
              Guatá Channel
            </div>
            <div className="ml-auto shrink-0">
              <OrgSwitcher />
            </div>
          </header>
          <main className="flex-1 p-6">
            <AiQuotaBanner />
            <Outlet />
          </main>
        </SidebarInset>
    </>
  );
}