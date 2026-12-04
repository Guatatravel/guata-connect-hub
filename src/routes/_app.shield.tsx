import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { Paperclip, Pencil, Plus, ShieldAlert } from "lucide-react";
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
  updateAdminShieldFlag,
} from "@/lib/fraud-shield.functions";
import { FRAUD_REASONS, type FraudReason } from "@/lib/fraud-shield.shared";
import { FieldHint } from "@/components/guata/field-hint";
import {
  EvidencePendingList,
  type PendingEvidenceFile,
} from "@/components/guata/evidence-pending-list";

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

function resetFormFields(setters: {
  setReason: (v: FraudReason) => void;
  setCreateNotes: (v: string) => void;
  setAdminNotes: (v: string) => void;
  setPhone: (v: string) => void;
  setCpf: (v: string) => void;
  setCard: (v: string) => void;
  setDocument: (v: string) => void;
  setFiles: (v: PendingEvidenceFile[]) => void;
  setEditingId: (v: string | null) => void;
}) {
  setters.setReason("cartao_terceiro");
  setters.setCreateNotes("");
  setters.setAdminNotes("");
  setters.setPhone("");
  setters.setCpf("");
  setters.setCard("");
  setters.setDocument("");
  setters.setFiles([]);
  setters.setEditingId(null);
}

function ShieldAdminPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("pendente");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reason, setReason] = useState<FraudReason>("cartao_terceiro");
  const [createNotes, setCreateNotes] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [card, setCard] = useState("");
  const [document, setDocument] = useState("");
  const [files, setFiles] = useState<PendingEvidenceFile[]>([]);
  const [existingHint, setExistingHint] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const listFn = useServerFn(listAdminShieldFlags);
  const reviewFn = useServerFn(reviewAdminShieldFlag);
  const createFn = useServerFn(createAdminShieldFlag);
  const updateFn = useServerFn(updateAdminShieldFlag);
  const signFn = useServerFn(signedShieldEvidenceUrl);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-shield-flags", filter],
    queryFn: () => listFn({ data: { filter } }),
  });

  const formSetters = {
    setReason,
    setCreateNotes,
    setAdminNotes,
    setPhone,
    setCpf,
    setCard,
    setDocument,
    setFiles,
    setEditingId,
  };

  const closeForm = () => {
    setFormOpen(false);
    setExistingHint("");
    resetFormFields(formSetters);
  };

  const openCreate = () => {
    resetFormFields(formSetters);
    setExistingHint("");
    setFormOpen(true);
  };

  const openEdit = (f: {
    id: string;
    reasonKey: FraudReason;
    notes: string | null;
    adminNotes: string | null;
    hasPhoneHash: boolean;
    hasCpfHash: boolean;
    hasDocHash: boolean;
    hasCardHash: boolean;
    cardMasked: string | null;
    evidence: unknown[];
  }) => {
    setEditingId(f.id);
    setReason(f.reasonKey);
    setCreateNotes(f.notes ?? "");
    setAdminNotes(f.adminNotes ?? "");
    setPhone("");
    setCpf("");
    setCard("");
    setDocument("");
    setFiles([]);
    const bits = [
      f.hasPhoneHash ? "telefone" : null,
      f.hasCpfHash ? "CPF" : null,
      f.hasCardHash || f.cardMasked ? `cartão${f.cardMasked ? ` (${f.cardMasked})` : ""}` : null,
      f.hasDocHash ? "documento" : null,
      f.evidence.length ? `${f.evidence.length} anexo(s)` : null,
    ].filter(Boolean);
    setExistingHint(
      bits.length
        ? `Já na lista: ${bits.join(", ")}. Deixe o campo em branco para manter; preencha para substituir o hash.`
        : "Nenhum hash ainda — preencha os dados da pessoa suspeita.",
    );
    setFormOpen(true);
  };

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

  const saveMut = useMutation({
    mutationFn: async () => {
      const evidence = await Promise.all(files.map((f) => fileToUpload(f.file)));
      if (editingId) {
        return updateFn({
          data: {
            flagId: editingId,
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
      }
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
      toast.success(editingId ? "Sinalização editada" : "Sinalização Guatá registrada e validada");
      closeForm();
      if (!editingId) setFilter("validado_guata");
      void qc.invalidateQueries({ queryKey: ["admin-shield-flags"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível salvar"),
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
        <Button type="button" onClick={openCreate}>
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
                    variant="secondary"
                    onClick={() =>
                      openEdit({
                        id: f.id,
                        reasonKey: f.reasonKey,
                        notes: f.notes,
                        adminNotes: f.adminNotes,
                        hasPhoneHash: f.hasPhoneHash,
                        hasCpfHash: f.hasCpfHash,
                        hasDocHash: f.hasDocHash,
                        hasCardHash: f.hasCardHash,
                        cardMasked: f.cardMasked,
                        evidence: f.evidence,
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5 mr-1" />
                    Editar
                  </Button>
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

      <Dialog
        open={formOpen}
        onOpenChange={(o) => {
          if (!o) closeForm();
          else setFormOpen(true);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Editar sinalização Guatá" : "Nova sinalização Guatá"}
            </DialogTitle>
            <DialogDescription>
              Dados da <strong className="font-medium text-foreground">pessoa suspeita</strong>{" "}
              (hashes + anexos). Não abre WhatsApp de agências.
            </DialogDescription>
          </DialogHeader>
          {existingHint && (
            <p className="text-xs rounded-md border bg-muted/50 px-3 py-2 text-muted-foreground">
              {existingHint}
            </p>
          )}
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>
                <FieldHint
                  label="Motivo"
                  hint="Tipo de risco associado à pessoa suspeita (cartão de terceiro, documento falso, etc.)."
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
                  label="Telefone da pessoa suspeita (opcional)"
                  hint="Telefone dela — vira hash. Outras agências só veem alerta, nunca o número."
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
                    label="CPF da pessoa suspeita (opcional)"
                    hint="CPF dela (não da agência). Não guardamos o valor cru — só hash irreversível."
                  />
                </Label>
                <Input value={cpf} onChange={(e) => setCpf(e.target.value)} placeholder="Só dígitos" />
              </div>
              <div className="space-y-1">
                <Label>
                  <FieldHint
                    label="Cartão suspeito (opcional)"
                    hint="Cartão usado no golpe. Guardamos só BIN + finais; o restante vira hash."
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
                  label="Documento da pessoa suspeita (opcional)"
                  hint="RG, passaporte ou outro doc dela — vira hash, sem texto cru na lista."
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
                  hint="O que a pessoa suspeita fez. Não inclui o WhatsApp da agência."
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
                  hint="Só equipe Guatá. Não aparece para outras agências."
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
                  hint="Provas do caso. Use o olho para ver antes de enviar. Em edição, novos anexos somam aos já existentes."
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
              <EvidencePendingList
                files={files}
                onRemove={(id) => setFiles((prev) => prev.filter((x) => x.id !== id))}
              />
              <p className="text-[11px] text-muted-foreground">
                Até 25 MB por arquivo. Clique no olho para pré-visualizar antes de salvar.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={closeForm}>
              Cancelar
            </Button>
            <Button type="button" disabled={saveMut.isPending} onClick={() => saveMut.mutate()}>
              {editingId ? "Salvar alterações" : "Registrar e validar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
