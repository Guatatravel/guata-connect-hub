import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { fetchOrgShieldSettings, setOrgShieldSettings } from "@/lib/fraud-shield.functions";

export function ShieldSettingsCard() {
  const qc = useQueryClient();
  const fetchFn = useServerFn(fetchOrgShieldSettings);
  const setFn = useServerFn(setOrgShieldSettings);
  const { data, isLoading } = useQuery({
    queryKey: ["org-shield-settings"],
    queryFn: () => fetchFn(),
  });
  const mut = useMutation({
    mutationFn: (enabled: boolean) => setFn({ data: { enabled } }),
    onSuccess: (r) => {
      qc.setQueryData(["org-shield-settings"], r);
      toast.success(r.enabled ? "Guatá Shield ativado" : "Guatá Shield desativado");
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível alterar"),
  });

  const enabled = Boolean(data?.enabled);

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-destructive" />
          Guatá Shield
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <Label htmlFor="shield-opt-in" className="text-sm font-medium">
              Ativar Guatá Shield
            </Label>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ao ativar, sua agência participa da lista colaborativa. O Guatá{" "}
              <strong className="font-medium text-foreground">não acessa</strong> suas conversas nem o
              WhatsApp — só o que vocês sinalizarem e anexarem na tela de risco. CPF/cartão digitados
              podem gerar handoff silencioso se houver match.
            </p>
          </div>
          <Switch
            id="shield-opt-in"
            checked={enabled}
            disabled={isLoading || mut.isPending}
            onCheckedChange={(v) => mut.mutate(v)}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Detalhes em Meta / Ajuda → seção Guatá Shield.
        </p>
      </CardContent>
    </Card>
  );
}
