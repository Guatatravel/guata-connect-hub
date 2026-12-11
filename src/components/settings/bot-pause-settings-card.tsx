import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { PauseCircle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fetchMetaAjudaStatus, setBotPausedFn } from "@/lib/bot-pause.functions";

export function BotPauseSettingsCard() {
  const qc = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const statusFn = useServerFn(fetchMetaAjudaStatus);
  const pauseFn = useServerFn(setBotPausedFn);
  const { data: metaStatus } = useQuery({
    queryKey: ["meta-ajuda-status"],
    queryFn: () => statusFn(),
    refetchInterval: 60_000,
  });
  const pauseMut = useMutation({
    mutationFn: (paused: boolean) => pauseFn({ data: { paused } }),
    onMutate: async (paused) => {
      await qc.cancelQueries({ queryKey: ["meta-ajuda-status"] });
      const previous = qc.getQueryData(["meta-ajuda-status"]);
      qc.setQueryData(["meta-ajuda-status"], (old: typeof metaStatus) =>
        old ? { ...old, botPaused: paused } : old,
      );
      return { previous };
    },
    onSuccess: (r) => {
      toast.success(r.botPaused ? "BOT pausado — só humano" : "BOT reativado");
      void qc.invalidateQueries({ queryKey: ["meta-ajuda-status"] });
      void qc.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (e: Error, _p, context) => {
      if (context) qc.setQueryData(["meta-ajuda-status"], context.previous);
      toast.error(e.message || "Não foi possível alterar a pausa");
    },
  });

  const botPaused = Boolean(metaStatus?.botPaused);
  const serviceCount = metaStatus?.serviceCount ?? 0;

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <PauseCircle className="h-5 w-5 text-primary" />
          Pausar BOT (só humano)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1 max-w-xl">
            <Label htmlFor="pause-bot-settings" className="text-sm font-medium">
              Atendimento só humano
            </Label>
            <p className="text-xs text-muted-foreground">
              {botPaused
                ? "Pausado até você reativar. A equipe atende pelo celular ou painel."
                : "Ativo. Ao pausar, o Guatá para em toda a agência — não cria pedido por cliente."}
            </p>
          </div>
          <Switch
            id="pause-bot-settings"
            checked={botPaused}
            disabled={pauseMut.isPending}
            onCheckedChange={(v) => {
              if (v) setConfirmOpen(true);
              else pauseMut.mutate(false);
            }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Enviadas pelo painel neste mês (bot + equipe):</span>
          <Badge variant="outline">{serviceCount} de 1.000 grátis</Badge>
          <span>· respostas pelo celular não contam nem são cobradas</span>
          <Link to="/meta-ajuda" className="underline text-foreground">
            Entender Meta × plataforma
          </Link>
        </div>
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Ativar só humano?</AlertDialogTitle>
              <AlertDialogDescription>
                O Guatá para de responder em toda a agência. A equipe assume pelo celular ou painel
                até você reativar. Isso não cria um pedido de cada cliente — é uma pausa global.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setConfirmOpen(false);
                  pauseMut.mutate(true);
                }}
              >
                Pausar bot
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
