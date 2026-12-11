import { useEffect, useState } from "react";
import { Facebook, Loader2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchInstagramSettings, saveInstagramSettings } from "@/lib/instagram.functions";
import type { DmMode, PublicReplyMode, TriggerMode } from "@/lib/instagram-modes.shared";
import { startInstagramOAuth, fetchInstagramOAuthResult, finishInstagramOAuth } from "@/lib/instagram-oauth.functions";

type Form = {
  enabled: boolean;
  igAccountId: string;
  accessToken: string;
  whatsappNumber: string;
  keywords: string;
  replyAnyQuestion: boolean;
  commentReplies: string;
  dmExtra: string;
  triggerMode: TriggerMode;
  publicReplyMode: PublicReplyMode;
  dmMode: DmMode;
  dmTemplate: string;
};

function ChoiceGroup<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { value: T; title: string; text: string }[]; onChange: (v: T) => void; disabled: boolean }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium mb-2">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((o) => (
          <button key={o.value} type="button" disabled={disabled} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
            className={`rounded-lg border p-3 text-left transition-colors disabled:opacity-60 ${value === o.value ? "border-primary bg-primary/10" : "border-border hover:bg-muted"}`}>
            <span className="block text-sm font-medium">{o.title}</span>
            <span className="block text-xs text-muted-foreground mt-1">{o.text}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const STATUS: Record<string, string> = { respondido: "Respondido", ignorado: "Ignorado", erro: "Erro", recebido: "Recebido" };

import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/public-app-url.shared";

const STABLE_PUBLIC_URL = DEFAULT_PUBLIC_APP_ORIGIN;

export function InstagramChannelSettings() {
  const qc = useQueryClient();
  const fetchFn = useServerFn(fetchInstagramSettings);
  const saveFn = useServerFn(saveInstagramSettings);
  const startOAuth = useServerFn(startInstagramOAuth);
  const getOAuthResult = useServerFn(fetchInstagramOAuthResult);
  const finishOAuth = useServerFn(finishInstagramOAuth);
  const { data, isLoading } = useQuery({ queryKey: ["instagram"], queryFn: () => fetchFn() });
  const [form, setForm] = useState<Form | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Array<{ id: string; pageId: string; name: string }>>([]);

  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;
    let busy = false;
    const poll = async () => {
      if (busy || cancelled) return;
      busy = true;
      try {
        const result = await getOAuthResult({ data: { id: attemptId } });
        if (cancelled) return;
        if (result.status === "ready") {
          setAccounts(result.accounts);
          if (result.accounts.length === 0) toast.error("Nenhuma conta do Instagram Business ligada a uma Página foi encontrada.");
          else toast.info("Autorização recebida. Escolha abaixo qual Instagram conectar.");
          setConnecting(false);
          cancelled = true;
        } else if (result.status === "error") {
          toast.error(
            result.errorMessage ??
              "O Facebook não concluiu a autorização. Confira as permissões e se o Instagram está ligado à Página.",
          );
          setAttemptId(null);
          setConnecting(false);
        }
      } catch (error) {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "Não foi possível conferir a conexão.");
          setAttemptId(null);
          setConnecting(false);
        }
      } finally { busy = false; }
    };
    const timer = window.setInterval(poll, 2000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [attemptId, getOAuthResult]);

  const connectFacebook = async () => {
    // Open synchronously to avoid browser popup blocking after the request.
    const popup = window.open("about:blank", "guata-instagram-facebook", "popup,width=620,height=760");
    if (!popup) { toast.error("Permita abrir a janela do Facebook neste navegador."); return; }
    setConnecting(true);
    setAccounts([]);
    try {
      const result = await startOAuth();
      popup.location.href = result.url;
      setAttemptId(result.id);
    } catch (error) {
      popup.close();
      setConnecting(false);
      toast.error(error instanceof Error ? error.message : "Não foi possível iniciar a conexão.");
    }
  };

  const selectAccount = async (accountId: string) => {
    if (!attemptId) return;
    setConnecting(true);
    try {
      const result = await finishOAuth({ data: { id: attemptId, accountId } });
      setForm(current => current ? { ...current, igAccountId: result.accountId, accessToken: "" } : current);
      setAttemptId(null);
      setAccounts([]);
      await qc.invalidateQueries({ queryKey: ["instagram"] });
      toast.success(`Instagram ${result.name} conectado`);
    } catch (error) {
      setAttemptId(null);
      setAccounts([]);
      toast.error(error instanceof Error ? error.message : "Não foi possível conectar esta conta.");
    } finally { setConnecting(false); }
  };

  useEffect(() => {
    if (data && !form)
      setForm({
        enabled: data.enabled,
        igAccountId: data.igAccountId,
        accessToken: "",
        whatsappNumber: data.whatsappNumber,
        keywords: data.keywords.join(", "),
        replyAnyQuestion: data.replyAnyQuestion,
        commentReplies: data.commentReplies.join("\n"),
        dmExtra: data.dmExtra,
        triggerMode: data.triggerMode,
        publicReplyMode: data.publicReplyMode,
        dmMode: data.dmMode,
        dmTemplate: data.dmTemplate,
      });
  }, [data, form]);

  const save = useMutation({
    mutationFn: (f: Form) =>
      saveFn({
        data: {
          enabled: f.enabled,
          igAccountId: f.igAccountId,
          accessToken: f.accessToken || null,
          whatsappNumber: f.whatsappNumber,
          keywords: f.keywords.split(",").map((k) => k.trim()).filter(Boolean),
          replyAnyQuestion: f.replyAnyQuestion,
          commentReplies: f.commentReplies.split("\n").map((k) => k.trim()).filter(Boolean),
          dmExtra: f.dmExtra,
          triggerMode: f.triggerMode,
          publicReplyMode: f.publicReplyMode,
          dmMode: f.dmMode,
          dmTemplate: f.dmTemplate,
        },
      }),
    onSuccess: () => {
      toast.success("Instagram salvo");
      setForm(null);
      qc.invalidateQueries({ queryKey: ["instagram"] });
    },
    onError: (e: Error) => toast.error(e.message || "Não foi possível salvar"),
  });

  if (isLoading || !data || !form) {
    return (
      <div className="w-full space-y-4">
        <Skeleton className="h-10 w-64 mx-auto" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const disabled = !data.canEdit || save.isPending || connecting;

  return (
    <div className="w-full space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Instagram → WhatsApp</h1>
        <p className="text-sm text-muted-foreground">
          Quem comentar uma palavra-chave recebe resposta no post e um Direct com o link do seu WhatsApp. A venda continua no WhatsApp.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Ponte ligada</CardTitle>
            <CardDescription>Desligue a qualquer momento — o Instagram continua normal no celular.</CardDescription>
          </div>
          <Switch checked={form.enabled} onCheckedChange={(v) => set("enabled", v)} disabled={disabled} />
        </CardHeader>
      </Card>

      {(() => {
        const steps = [
          { ok: data.hasToken, label: "Instagram conectado pelo Facebook" },
          { ok: form.whatsappNumber.replace(/\D/g, "").length >= 10, label: "Número do WhatsApp preenchido (para o link do Direct)" },
          { ok: form.enabled, label: "Ponte ligada" },
        ];
        const pending = steps.filter((st) => !st.ok);
        return (
          <Card className={pending.length ? "border-amber-400/60" : "border-emerald-500/50"}>
            <CardHeader>
              <CardTitle>{pending.length ? "Falta pouco para o bot responder" : "Pronto para responder comentários"}</CardTitle>
              <CardDescription>
                O bot só responde quando os três itens estão ok e a Meta envia o aviso de comentário (no app da Meta, Webhooks → Instagram → campo “comments” assinado).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-sm">
                {steps.map((st) => (
                  <li key={st.label} className={st.ok ? "text-emerald-700" : "text-amber-700"}>
                    {st.ok ? "✓" : "•"} {st.label}
                  </li>
                ))}
              </ul>
              {pending.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Depois de ajustar, clique em Salvar no fim da página.</p>}
            </CardContent>
          </Card>
        );
      })()}

      <Card>
        <CardHeader>
          <CardTitle>Conexão</CardTitle>
          <CardDescription>Uma conta do Instagram Business por agência.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={connectFacebook} disabled={disabled || !data.facebookReady}>
              {connecting ? <Loader2 className="size-4 animate-spin" /> : <Facebook className="size-4" />}
              {connecting ? "Aguardando Facebook…" : data.hasToken ? "Reconectar pelo Facebook" : "Conectar Instagram pelo Facebook"}
            </Button>
            <Badge variant={data.hasToken ? "secondary" : "outline"}>{data.hasToken ? "Conectado · autorização salva" : "Não conectado"}</Badge>
            {connecting && <Button variant="ghost" onClick={() => { setAttemptId(null); setConnecting(false); }}>Cancelar</Button>}
          </div>
          {!data.facebookReady && <p className="text-sm text-muted-foreground">A conexão pelo Facebook aguarda a configuração do aplicativo Meta.</p>}
          {accounts.length > 0 && <div className="space-y-2">
            <Label>Último passo: clique no Instagram da agência para concluir</Label>
            {accounts.map(account => <Button key={account.id} variant="outline" className="w-full justify-start h-auto whitespace-normal text-left py-3" disabled={disabled} onClick={() => selectAccount(account.id)}>{account.name}</Button>)}
          </div>}
          {data.canEdit && (
          <>
          <details className="space-y-3">
            <summary className="cursor-pointer text-sm text-muted-foreground">Conexão manual e webhook (avançado)</summary>
            <p className="text-xs text-muted-foreground break-all mt-3">Webhook da Página (feed): <code>{`${STABLE_PUBLIC_URL}/api/public/webhooks/instagram`}</code></p>
          <div className="space-y-1.5 mt-3">
            <Label>ID da conta do Instagram Business</Label>
            <Input value={form.igAccountId} onChange={(e) => set("igAccountId", e.target.value)} disabled={disabled} placeholder="1784..." />
          </div>
          <div className="space-y-1.5">
            <Label>Token de acesso</Label>
            <Input
              type="password"
              value={form.accessToken}
              onChange={(e) => set("accessToken", e.target.value)}
              disabled={disabled}
              placeholder={data.hasToken ? "Token salvo •••• (deixe vazio para manter)" : "Cole o token aqui"}
            />
          </div>
          </details>
          <div className="space-y-1.5">
            <Label>WhatsApp de destino (com DDI)</Label>
            <Input value={form.whatsappNumber} onChange={(e) => set("whatsappNumber", e.target.value)} disabled={disabled} placeholder="DDI e número, só dígitos" />
          </div>
          </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Como o Guatá responde</CardTitle>
          <CardDescription>Vale para todos os posts e Reels. Escolha uma opção em cada etapa.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ChoiceGroup label="1. Quando responder" value={form.triggerMode} onChange={(v) => set("triggerMode", v)} disabled={disabled} options={[
            { value: "keywords", title: "Só palavras-chave", text: "Responde quem escrever uma das palavras abaixo." },
            { value: "keywords_questions", title: "Palavras-chave + perguntas", text: "Também responde comentários com “?”." },
            { value: "all", title: "Todos os comentários", text: "Responde qualquer comentário. Use em campanhas." },
          ]} />
          {form.triggerMode !== "all" && (
            <div className="space-y-1.5">
              <Label htmlFor="ig-keywords">Palavras-chave (separadas por vírgula)</Label>
              <Input id="ig-keywords" value={form.keywords} onChange={(e) => set("keywords", e.target.value)} disabled={disabled} />
            </div>
          )}

          <ChoiceGroup label="2. Resposta no post (pública)" value={form.publicReplyMode} onChange={(v) => set("publicReplyMode", v)} disabled={disabled} options={[
            { value: "fixed", title: "Frases prontas", text: "Sorteia uma das suas frases, para não parecer spam." },
            { value: "ai", title: "Guatá escreve", text: "A IA responde curto, sem preços nem links." },
            { value: "off", title: "Não responder no post", text: "Só manda o Direct, sem comentar." },
          ]} />
          {form.publicReplyMode === "fixed" && (
            <div className="space-y-1.5">
              <Label htmlFor="ig-replies">Frases públicas (uma por linha — use {"{nome}"})</Label>
              <Textarea id="ig-replies" rows={4} value={form.commentReplies} onChange={(e) => set("commentReplies", e.target.value)} disabled={disabled} />
            </div>
          )}

          <ChoiceGroup label="3. Mensagem no Direct" value={form.dmMode} onChange={(v) => set("dmMode", v)} disabled={disabled} options={[
            { value: "ai", title: "Guatá escreve", text: "Mensagem personalizada para o comentário, no idioma da pessoa." },
            { value: "template", title: "Mensagem fixa", text: "Sempre o mesmo texto que você escrever." },
            { value: "off", title: "Não enviar Direct", text: "Só responde no post." },
          ]} />
          {form.dmMode === "ai" && (
            <div className="space-y-1.5">
              <Label htmlFor="ig-dm-extra">Instrução extra para o Direct (opcional)</Label>
              <Textarea id="ig-dm-extra" rows={2} value={form.dmExtra} onChange={(e) => set("dmExtra", e.target.value)} disabled={disabled} placeholder="Ex.: mencione a promoção de Bonito deste mês" />
            </div>
          )}
          {form.dmMode === "template" && (
            <div className="space-y-1.5">
              <Label htmlFor="ig-dm-template">Texto do Direct (use {"{nome}"})</Label>
              <Textarea id="ig-dm-template" rows={3} value={form.dmTemplate} onChange={(e) => set("dmTemplate", e.target.value)} disabled={disabled} />
            </div>
          )}

          <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3 text-sm">
            <p className="font-medium">Pré-visualização</p>
            <p><span className="text-muted-foreground">Comentário de @maria:</span> “Quero saber o valor desse roteiro”</p>
            <p><span className="text-muted-foreground">No post:</span>{" "}
              {form.publicReplyMode === "off" ? "— sem resposta pública —" : form.publicReplyMode === "ai" ? "Texto curto escrito pelo Guatá para esse comentário." : (form.commentReplies.split("\n").find((l) => l.trim()) ?? "").replaceAll("{nome}", "maria")}
            </p>
            <p><span className="text-muted-foreground">No Direct:</span>{" "}
              {form.dmMode === "off" ? "— sem Direct —" : form.dmMode === "ai" ? "Mensagem escrita pelo Guatá, sem inventar preços" : form.dmTemplate.replaceAll("{nome}", "maria")}
              {form.dmMode !== "off" && <span className="block text-muted-foreground mt-1">👉 link do seu WhatsApp</span>}
            </p>
          </div>
          {form.publicReplyMode === "off" && form.dmMode === "off" && (
            <p className="text-sm text-destructive">Com as duas respostas desligadas, o Guatá não fará nada nos comentários.</p>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-center">
        <Button onClick={() => save.mutate(form)} disabled={disabled}>
          {save.isPending ? "Salvando..." : "Salvar Instagram"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Últimos comentários</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {data.events.length === 0 && <p className="text-sm text-muted-foreground">Nenhum comentário recebido ainda.</p>}
          {data.events.map((e) => (
            <div key={e.id} className="flex items-start justify-between gap-3 text-sm border-b border-border pb-2">
              <div className="min-w-0">
                <span className="font-medium">@{e.username}</span>{" "}
                <span className="text-muted-foreground">{e.text}</span>
                {e.error && <p className="text-xs text-destructive">{e.error}</p>}
              </div>
              <Badge variant={e.status === "erro" ? "destructive" : "secondary"}>{STATUS[e.status] ?? e.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
