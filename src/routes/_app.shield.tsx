import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Paperclip, Plus, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createAdminShieldFlag,
  listAdminShieldFlags,
  reviewAdminShieldFlag,
  signedShieldEvidenceUrl,
} from "@/lib/fraud-shield.functions";
import { FRAUD_REASONS, type FraudReason } from "@/lib/fraud-shield.shared";
import { FieldHint } from "@/components/guata/field-hint";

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
type PendingFile = { file: File; id: string };

const reasonEntries = Object.entries(FRAUD_REASONS) as [FraudReason, string][];

async function fileToUpload(file: File) {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return {
    base64: btoa(binary),
    mime: file.type || "application/octet-stream",
    filename: file.name || "anexo",
  };
}

function ShieldAdminPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("pendente");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [reason, setReason] = useState<FraudReason>("cartao_terceiro");
  const [createNotes, setCreateNotes] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [card, setCard] = useState("");
  const [document, setDocument] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const listFn = useServerFn(listAdminShieldFlags);
  const reviewFn = useServerFn(reviewAdminShieldFlag);
  const createFn = useServerFn(createAdminShieldFlag);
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

  const createMut = useMutation({
    mutationFn: async () => {
      const evidence = await Promise.all(files.map((f) => fileToUpload(f.file)));
      return createFn({
        data: {
          reason,
          notes: createNotes.trim() || undefined,
          adminNotes: adminNotes.trim() || undefined,
          phone: phone.trim() || undefined,
          cpf: cpf.trim() || undefined,
          card: card.trim() || undefined,
          document: document.trim() || undefined,
          evidence: evidence.length ? evidence : undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success("Sinalização Guatá registrada e validada");
      setCreateOpen(false);
      setCreateNotes("");
      setAdminNotes("");
      setPhone("");
      setCpf("");
      setCard("");
      setDocument("");
      setFiles([]);
      setFilter("validado_guata");
      void qc.invalidateQueries({ queryKey: ["admin-shield-flags"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível registrar"),
  });

  const openEvidence = async (path: string) => {
    try {
      const r = await signFn({ data: { path } });
      window.open(r.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao abrir anexo");
    }
  };

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      if (file.size > 25 * 1024 * 1024) {
        toast.error(`${file.name} passa de 25 MB`);
        continue;
      }
      next.push({ file, id: crypto.randomUUID() });
    }
    setFiles(next);
    if (fileRef.current) fileRef.current.value = "";
  };

  const flags = data?.flags ?? [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-primary flex items-center gap-2">
            <ShieldAlert className="h-8 w-8" /> Guatá Shield
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Fila de sinalizações do ecossistema. Você vê o{" "}
            <strong className="font-medium text-foreground">pacote da sinalização</strong> (motivo,
            hashes e anexos enviados de propósito) — não a caixa de entrada nem o WhatsApp das
            agências.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Nova sinalização Guatá
        </Button>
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nova sinalização Guatá</DialogTitle>
            <DialogDescription>
              Registra um golpe na lista colaborativa já validado. Não abre conversas de agências —
              só hashes e anexos que você enviar aqui.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Motivo"
                  hint="Classifica o tipo de risco na lista colaborativa (cartão de terceiro, documento falso, etc.)."
                />
              </Label>
              <Select value={reason} onValueChange={(v) => setReason(v as FraudReason)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {reasonEntries.map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Telefone (opcional)"
                  hint="Vira impressão digital (hash). Outras agências só veem alerta de risco — nunca o número completo."
                />
              </Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Com DDD — vira hash"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>
                  <FieldHint
                    label="CPF (opcional)"
                    hint="Não guardamos o CPF cru: só um hash irreversível para cruzar alertas."
                  />
                </Label>
                <Input value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="Só dígitos" />
              </div>
              <div className="space-y-1">
                <Label>
                  <FieldHint
                    label="Cartão (opcional)"
                    hint="Guardamos só BIN + últimos 4 (máscara). O número completo vira hash."
                  />
                </Label>
                <Input
                  value={card}
                  onChange={(e) => setCard(e.target.value)}
                  placeholder="Guarda só BIN + finais"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Documento (opcional)"
                  hint="RG, passaporte ou outro identificador — também vira hash, sem texto cru na lista."
                />
              </Label>
              <Input
                value={document}
                onChange={(e) => setDocument(e.target.value)}
                placeholder="RG, passaporte…"
              />
            </div>
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Descrição / contexto"
                  hint="Resumo do ocorrido na sinalização. Não abre o WhatsApp da agência."
                />
              </Label>
              <Textarea
                rows={3}
                value={createNotes}
                onChange={(e) => setCreateNotes(e.target.value)}
                placeholder="O que aconteceu…"
              />
            </div>
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Nota interna admin (opcional)"
                  hint="Visível só para a equipe Guatá na validação — não aparece para outras agências."
                />
              </Label>
              <Textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Só para a equipe Guatá"
              />
            </div>
            <div className="space-y-2">
              <Label>
                <FieldHint
                  label="Evidências (áudio, imagem, PDF, docs)"
                  hint="Só o que você anexar aqui sobe para a lista. O restante do chat da agência não é lido nem copiado."
                />
              </Label>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                accept="image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,application/pdf"
                onChange={(e) => addFiles(e.target.files)}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Paperclip className="h-4 w-4 mr-1" />
                Anexar arquivos
              </Button>
              {files.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {files.map((f) => (
                    <li
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded border px-2 py-1"
                    >
                      <span className="truncate">
                        {f.file.name} ({Math.round(f.file.size / 1024)} KB)
                      </span>
                      <button
                        type="button"
                        className="shrink-0 text-muted-foreground hover:text-foreground"
                        onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] text-muted-foreground">
                Até 25 MB por arquivo. Informe telefone/CPF/cartão/doc ou pelo menos um anexo.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={createMut.isPending} onClick={() => createMut.mutate()}>
              Registrar e validar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
