import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Copy, KeyRound, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  clearChannelApiKeySettings,
  fetchChannelApiKeySettings,
  saveChannelApiKey,
} from "@/lib/channel-api-key.functions";

export function ChannelApiKeyCard() {
  const qc = useQueryClient();
  const fetchFn = useServerFn(fetchChannelApiKeySettings);
  const saveFn = useServerFn(saveChannelApiKey);
  const clearFn = useServerFn(clearChannelApiKeySettings);
  const [paste, setPaste] = useState("");
  const [revealed, setRevealed] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["channel-api-key-settings"],
    queryFn: () => fetchFn(),
    retry: false,
  });

  const saveMut = useMutation({
    mutationFn: (input: { generate?: boolean; key?: string }) => saveFn({ data: input }),
    onSuccess: (r) => {
      setRevealed(r.keyOnce);
      setPaste("");
      void qc.invalidateQueries({ queryKey: ["channel-api-key-settings"] });
      toast.success("Chave salva — copie agora; ela não será mostrada de novo");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearMut = useMutation({
    mutationFn: () => clearFn(),
    onSuccess: () => {
      setRevealed(null);
      void qc.invalidateQueries({ queryKey: ["channel-api-key-settings"] });
      toast.success("Chave do painel removida (env ainda pode valer)");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copiado");
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  if (isLoading) return <Skeleton className="h-40 rounded-lg" />;
  if (isError) {
    return (
      <Card className="rounded-lg border-dashed">
        <CardContent className="p-4 text-sm text-muted-foreground">
          {error instanceof Error ? error.message : "Só admin Guatá vê esta chave."}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2 text-base">
          <KeyRound className="h-5 w-5 text-primary" />
          API Descubra MS (reservas)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground text-xs leading-relaxed">
          Autoriza <code className="text-[10px]">POST /api/webhooks/reservation-notification</code>.
          Só Guatá. Diferente de <code className="text-[10px]">SITE_CHAT_API_KEY</code> (chat do
          site). Preferência: chave salva aqui; se vazia, usa o secret do Lovable{" "}
          <code className="text-[10px]">GUATA_CHANNEL_API_KEY</code>.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Status:</span>
          {data?.hasKey ? (
            <Badge variant="default">
              Ativa ({data.source === "database" ? "painel" : "env Lovable"})
            </Badge>
          ) : (
            <Badge variant="outline">Não configurada</Badge>
          )}
        </div>

        <div className="space-y-1">
          <Label className="text-xs uppercase tracking-wide text-muted-foreground">
            URL do webhook
          </Label>
          <div className="flex gap-2">
            <Input readOnly value={data?.webhookUrl ?? ""} className="font-mono text-xs" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => data?.webhookUrl && void copy(data.webhookUrl)}
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {revealed && (
          <div className="space-y-1 rounded-md border border-accent/40 bg-accent/5 p-3">
            <Label>Chave (copie agora)</Label>
            <div className="flex gap-2">
              <Input readOnly value={revealed} className="font-mono text-xs" />
              <Button type="button" size="sm" onClick={() => void copy(revealed)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Cole no Descubra MS como Bearer. Depois some desta tela.
            </p>
          </div>
        )}

        <div className="space-y-1">
          <Label>Colar chave existente (opcional)</Label>
          <Input
            type="password"
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            placeholder={data?.hasKey ? "•••• salva — cole para substituir" : "Mín. 16 caracteres"}
            className="font-mono text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={saveMut.isPending}
            onClick={() => saveMut.mutate({ generate: true })}
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1" />
            Gerar nova chave
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saveMut.isPending || paste.trim().length < 16}
            onClick={() => saveMut.mutate({ key: paste.trim() })}
          >
            Salvar chave colada
          </Button>
          {data?.source === "database" && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={clearMut.isPending}
              onClick={() => clearMut.mutate()}
            >
              Remover do painel
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
