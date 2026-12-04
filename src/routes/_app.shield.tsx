import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  listAdminShieldFlags,
  reviewAdminShieldFlag,
  signedShieldEvidenceUrl,
} from "@/lib/fraud-shield.functions";

export const Route = createFileRoute("/_app/shield")({
  head: () => ({
    meta: [
      { title: "Guatá Shield — Admin" },
      {
        name: "description",
        content: "Validação da lista colaborativa. Sem acesso às conversas das agências.",
      },
    ],
  }),
  component: ShieldAdminPage,
});

type Filter = "pendente" | "validado_guata" | "rejeitado" | "all";

function ShieldAdminPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("pendente");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const listFn = useServerFn(listAdminShieldFlags);
  const reviewFn = useServerFn(reviewAdminShieldFlag);
  const signFn = useServerFn(signedShieldEvidenceUrl);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-shield-flags", filter],
    queryFn: () => listFn({ data: { filter } }),
  });

  const reviewMut = useMutation({
    mutationFn: (input: {
      flagId: string;
      status: "validado_guata" | "rejeitado" | "pendente";
    }) =>
      reviewFn({
        data: {
          flagId: input.flagId,
          status: input.status,
          adminNotes: notes[input.flagId]?.trim() || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("Sinalização atualizada");
      void qc.invalidateQueries({ queryKey: ["admin-shield-flags"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openEvidence = async (path: string) => {
    try {
      const r = await signFn({ data: { path } });
      window.open(r.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao abrir anexo");
    }
  };

  const flags = data?.flags ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
          <ShieldAlert className="h-8 w-8" /> Guatá Shield
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          Fila de sinalizações do ecossistema. Você vê o{" "}
          <strong className="font-medium text-foreground">pacote da sinalização</strong> (motivo,
          hashes e anexos enviados de propósito) — não a caixa de entrada nem o WhatsApp das
          agências.
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pendente", "Pendentes"],
            ["validado_guata", "Validados"],
            ["rejeitado", "Rejeitados"],
            ["all", "Todos"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={filter === id ? "default" : "outline"}
            onClick={() => setFilter(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : isError ? (
        <Card className="rounded-xl border-destructive/40">
          <CardContent className="p-4 text-sm text-destructive">
            {error instanceof Error ? error.message : "Sem permissão ou falha ao carregar."}
          </CardContent>
        </Card>
      ) : flags.length === 0 ? (
        <Card className="rounded-xl">
          <CardContent className="p-6 text-sm text-muted-foreground text-center">
            Nenhuma sinalização neste filtro.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {flags.map((f) => (
            <Card key={f.id} className="rounded-xl">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex flex-wrap items-center gap-2">
                  <span>{f.organizationName}</span>
                  <Badge variant="outline">{f.status}</Badge>
                  <span className="text-sm font-normal text-muted-foreground">
                    {new Date(f.createdAt).toLocaleString("pt-BR", { timeZone: "America/Cuiaba" })}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="font-medium">{f.reason}</p>
                {f.notes && <p className="text-muted-foreground">{f.notes}</p>}
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {f.hasPhoneHash && <Badge variant="secondary">telefone (hash)</Badge>}
                  {f.hasCpfHash && <Badge variant="secondary">CPF (hash)</Badge>}
                  {f.hasDocHash && <Badge variant="secondary">doc (hash)</Badge>}
                  {f.cardMasked && (
                    <Badge variant="secondary" className="font-mono">
                      {f.cardMasked}
                    </Badge>
                  )}
                </div>
                {f.evidence.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Anexos da sinalização ({f.evidence.length})
                    </p>
                    <ul className="space-y-1">
                      {f.evidence.map((e) => (
                        <li key={e.path}>
                          <button
                            type="button"
                            className="underline text-left"
                            onClick={() => void openEvidence(e.path)}
                          >
                            {e.filename || e.path} · {e.kind}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Sem anexos neste pacote.</p>
                )}
                <Textarea
                  rows={2}
                  placeholder="Nota interna da validação (opcional)"
                  value={notes[f.id] ?? f.adminNotes ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [f.id]: e.target.value }))}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={reviewMut.isPending || f.status === "validado_guata"}
                    onClick={() =>
                      reviewMut.mutate({ flagId: f.id, status: "validado_guata" })
                    }
                  >
                    Validar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={reviewMut.isPending || f.status === "rejeitado"}
                    onClick={() => reviewMut.mutate({ flagId: f.id, status: "rejeitado" })}
                  >
                    Rejeitar
                  </Button>
                  {f.status !== "pendente" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={reviewMut.isPending}
                      onClick={() => reviewMut.mutate({ flagId: f.id, status: "pendente" })}
                    >
                      Voltar a pendente
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
