import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Paperclip, ShieldAlert, ShieldOff, X } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  fetchSessionShield,
  flagSessionRisk,
  revokeSessionFlag,
} from "@/lib/fraud-shield.functions";
import { FRAUD_REASONS, type FraudReason } from "@/lib/fraud-shield.shared";
import { FieldHint } from "@/components/guata/field-hint";

const reasonEntries = Object.entries(FRAUD_REASONS) as [FraudReason, string][];

type PendingFile = { file: File; id: string };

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

export function FraudShieldCard({ sessionId }: { sessionId: string }) {
  const qc = useQueryClient();
  const fetchFn = useServerFn(fetchSessionShield);
  const flagFn = useServerFn(flagSessionRisk);
  const revokeFn = useServerFn(revokeSessionFlag);
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<FraudReason>("cartao_terceiro");
  const [notes, setNotes] = useState("");
  const [cpf, setCpf] = useState("");
  const [card, setCard] = useState("");
  const [document, setDocument] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["session-shield", sessionId],
    queryFn: () => fetchFn({ data: { sessionId } }),
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["session-shield", sessionId] });
    void qc.invalidateQueries({ queryKey: ["conversation", sessionId] });
    void qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  const flagMut = useMutation({
    mutationFn: async () => {
      const evidence = await Promise.all(files.map((f) => fileToUpload(f.file)));
      return flagFn({
        data: {
          sessionId,
          reason,
          notes: notes.trim() || undefined,
          cpf: cpf.trim() || undefined,
          card: card.trim() || undefined,
          document: document.trim() || undefined,
          evidence: evidence.length ? evidence : undefined,
        },
      });
    },
    onSuccess: () => {
      toast.success("Risco sinalizado no Guatá Shield");
      setOpen(false);
      setNotes("");
      setCpf("");
      setCard("");
      setDocument("");
      setFiles([]);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível sinalizar"),
  });

  const revokeMut = useMutation({
    mutationFn: (flagId: string) => revokeFn({ data: { flagId } }),
    onSuccess: () => {
      toast.success("Sinalização retirada");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível retirar"),
  });

  const enabled = data?.enabled ?? false;
  const match = data?.match;
  const flags = data?.flags ?? [];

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

  return (
    <Card className="rounded-2xl border-destructive/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-display flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-destructive" />
          Guatá Shield
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!enabled ? (
          <div className="rounded-lg border bg-secondary/40 p-3 space-y-2">
            <p className="font-medium">Módulo desativado nesta agência</p>
            <p className="text-xs text-muted-foreground">
              Ative em Configurações para participar da lista colaborativa. O Guatá não lê suas
              conversas — só o que vocês sinalizarem e anexarem.
            </p>
            <Button asChild size="sm" variant="outline">
              <Link to="/configuracoes" search={{ tab: "avancado", canal: "whatsapp" }}>
                Ir para Configurações
              </Link>
            </Button>
          </div>
        ) : isLoading ? (
          <p className="text-muted-foreground">Consultando lista de risco…</p>
        ) : match ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 space-y-1">
            <p className="font-medium text-destructive">
              Contato já sinalizado com histórico de risco
            </p>
            {match.guataValidated && (
              <Badge variant="outline" className="border-primary/40 text-primary">
                ✓ Validado pelo Guatá Channel
              </Badge>
            )}
            <p className="text-xs text-muted-foreground">
              {match.count} alerta(s) · {match.agencies} agência(s)
              {match.ownAgency ? " · inclui esta agência" : ""}
            </p>
            <div className="flex flex-wrap gap-1 pt-1">
              {match.reasons.map((r) => (
                <Badge key={r} variant="outline" className="border-destructive/40 text-destructive">
                  {r}
                </Badge>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">
            Sem alerta compartilhado para este telefone no ecossistema.
          </p>
        )}

        {flags.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Sinalizações desta conversa
            </p>
            {flags.map((f) => (
              <div
                key={f.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/40 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-medium">{f.reason}</p>
                  {f.notes && <p className="text-xs text-muted-foreground truncate">{f.notes}</p>}
                  {f.cardMasked && (
                    <p className="text-xs font-mono text-muted-foreground">{f.cardMasked}</p>
                  )}
                  <div className="flex flex-wrap gap-1 mt-1">
                    <Badge variant="secondary">{f.status}</Badge>
                    {f.evidenceCount > 0 && (
                      <Badge variant="outline">{f.evidenceCount} anexo(s)</Badge>
                    )}
                    {f.revoked && <Badge variant="secondary">Revogada</Badge>}
                  </div>
                </div>
                {!f.revoked && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={revokeMut.isPending}
                    onClick={() => revokeMut.mutate(f.id)}
                  >
                    <ShieldOff className="h-3.5 w-3.5 mr-1" />
                    Retirar
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={!enabled}
          onClick={() => setOpen(true)}
        >
          <ShieldAlert className="h-4 w-4 mr-1" />
          Sinalizar risco
        </Button>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Sinalizar risco / blacklist</DialogTitle>
              <DialogDescription>
                Só o que você anexar aqui vai para a validação Guatá. O restante do WhatsApp permanece
                só na sua agência. Dados sensíveis viram impressão digital (hash).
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
                    label="Anotações internas (opcional)"
                    hint="Contexto para a validação Guatá. O restante do WhatsApp desta conversa não é enviado."
                  />
                </Label>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="O que aconteceu…"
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
              <div className="space-y-2">
                <Label>
                  <FieldHint
                    label="Evidências (áudio, imagem, PDF, docs — ilimitado)"
                    hint="Só o que você anexar aqui sobe. O restante do WhatsApp permanece só na sua agência."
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
                  Até 25 MB por arquivo. Quantidade livre. Sem anexo, a flag sobe só com motivo/hashes.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={flagMut.isPending}
                onClick={() => flagMut.mutate()}
              >
                Confirmar sinalização
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
