import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Palette } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchUiThemeSettings,
  setOrgUiTheme,
  setPlatformUiTheme,
} from "@/lib/ui-theme.functions";
import {
  SIDEBAR_PRESETS,
  SIDEBAR_PRESET_KEYS,
  type SidebarPreset,
} from "@/lib/ui-theme.shared";
import { cn } from "@/lib/utils";

function applySidebarTheme(preset: SidebarPreset) {
  document.documentElement.setAttribute("data-sidebar-theme", preset);
  try {
    localStorage.setItem("guata-sidebar-theme", preset);
  } catch {
    /* navegador sem armazenamento */
  }
}

export function AppearanceSettingsCard() {
  const qc = useQueryClient();
  const fetchFn = useServerFn(fetchUiThemeSettings);
  const setOrgFn = useServerFn(setOrgUiTheme);
  const setPlatformFn = useServerFn(setPlatformUiTheme);

  const { data, isLoading } = useQuery({
    queryKey: ["ui-theme-settings"],
    queryFn: () => fetchFn(),
  });

  const orgMut = useMutation({
    mutationFn: (preset: SidebarPreset | null) => setOrgFn({ data: { preset } }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["ui-theme-settings"] });
      void qc.invalidateQueries({ queryKey: ["ui-theme-effective"] });
      applySidebarTheme(r.effective);
      toast.success(
        r.orgPreset
          ? `Menu da agência: ${SIDEBAR_PRESETS[r.orgPreset].label}`
          : "Agência voltou ao padrão Guatá",
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const platformMut = useMutation({
    mutationFn: (preset: SidebarPreset) => setPlatformFn({ data: { preset } }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["ui-theme-settings"] });
      void qc.invalidateQueries({ queryKey: ["ui-theme-effective"] });
      applySidebarTheme(r.effective);
      toast.success(`Padrão ideal para todos: ${SIDEBAR_PRESETS[r.platformPreset].label}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) {
    return <Skeleton className="h-40 rounded-lg" />;
  }

  const selectedOrg = data.orgPreset;
  const usingPlatform = selectedOrg === null;

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Palette className="h-5 w-5 text-accent" />
          Aparência do menu
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label>Cor do menu desta agência</Label>
          <p className="text-xs text-muted-foreground">
            Se não escolher, a agência usa o padrão Guatá
            {data.platformPreset ? ` (${SIDEBAR_PRESETS[data.platformPreset].label})` : ""}.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant={usingPlatform ? "default" : "outline"}
              disabled={!data.canEditOrg || orgMut.isPending}
              onClick={() => orgMut.mutate(null)}
            >
              Padrão Guatá
            </Button>
            {SIDEBAR_PRESET_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={!data.canEditOrg || orgMut.isPending}
                onClick={() => orgMut.mutate(key)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors",
                  selectedOrg === key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card hover:bg-muted",
                  (!data.canEditOrg || orgMut.isPending) && "opacity-50 cursor-not-allowed",
                )}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-black/10"
                  style={{ backgroundColor: SIDEBAR_PRESETS[key].swatch }}
                />
                {SIDEBAR_PRESETS[key].label}
              </button>
            ))}
          </div>
          {!data.canEditOrg && (
            <p className="text-xs text-muted-foreground">
              Só dono ou admin da agência altera a cor do menu.
            </p>
          )}
        </div>

        {data.canEditPlatform && (
          <div className="space-y-2 border-t pt-4">
            <Label>Padrão ideal Guatá (todas as agências)</Label>
            <p className="text-xs text-muted-foreground">
              Quem não customizou herda esta cor. Não sobrescreve agências que já escolheram a
              própria.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {SIDEBAR_PRESET_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={platformMut.isPending}
                  onClick={() => platformMut.mutate(key)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors",
                    data.platformPreset === key
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: SIDEBAR_PRESETS[key].swatch }}
                  />
                  {SIDEBAR_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
