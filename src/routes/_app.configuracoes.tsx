import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Trash2, Plus, CheckCircle2, XCircle, Copy, Volume2, VolumeX, Info, Lock, RefreshCw, Send, AlertTriangle, Image as ImageIcon } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import {
  runDescubraDiagnostics,
  sendTestDescubraEvent,
} from "@/lib/diagnostics.functions";
import { uploadLogo, resetLogo } from "@/lib/branding.functions";
import {
  BrandLogo,
  useOrgLogoUrl,
  orgLogoQueryKey,
} from "@/components/guata/brand-logo";
import type { AgencyService } from "@/types/guata";
import {
  isSoundEnabled,
  setSoundEnabled,
} from "@/hooks/use-realtime-notifications";
import { QuickRepliesSettings } from "@/components/guata/quick-replies-settings";
import { AiQuotaSettings } from "@/components/guata/ai-quota-settings";
import { OrgTtsSettings } from "@/components/guata/org-tts-settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WhatsAppChannelSettings } from "@/components/settings/whatsapp-channel-settings";
import { InstagramChannelSettings } from "@/components/settings/instagram-channel-settings";
import { ShieldSettingsCard } from "@/components/settings/shield-settings-card";
import { AppearanceSettingsCard } from "@/components/settings/appearance-settings-card";
import { ChannelApiKeyCard } from "@/components/settings/channel-api-key-card";
import { BotPauseSettingsCard } from "@/components/settings/bot-pause-settings-card";
import { AccountDangerZone } from "@/components/guata/account-danger-zone";

// URL pública estável (não muda ao renomear o projeto).
import { DEFAULT_PUBLIC_APP_ORIGIN, whatsappWebhookUrl } from "@/lib/public-app-url.shared";

const STABLE_PUBLIC_URL = DEFAULT_PUBLIC_APP_ORIGIN;

export const Route = createFileRoute("/_app/configuracoes")({
  head: () => ({ meta: [
    { title: "Configurações — Guatá Channel" },
    { name: "description", content: "Agência, canais de atendimento, inteligência e configurações avançadas." },
    { property: "og:title", content: "Configurações — Guatá Channel" },
    { property: "og:description", content: "Gerencie WhatsApp, Instagram e atendimento em um só lugar." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: Record<string, unknown>) => ({
    tab: (["agencia", "canais", "inteligencia", "avancado"].includes(String(search["tab"])) ? String(search["tab"]) : "agencia"),
    canal: search["canal"] === "instagram" ? "instagram" : "whatsapp",
  }),
  component: ConfigPage,
});

function ConfigPage() {
  const { tab, canal } = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { data: settings, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.getSettings(),
  });
  const { data: services } = useQuery({
    queryKey: ["services"],
    queryFn: () => api.listServices(),
  });

  const [horario, setHorario] = useState("");
  const [foraHorario, setForaHorario] = useState("");
  const [msgHumano, setMsgHumano] = useState("");

  useEffect(() => {
    if (settings) {
      setHorario(settings.horarioAtendimento);
      setForaHorario(settings.mensagemForaHorario);
      setMsgHumano(settings.mensagemHumano);
    }
  }, [settings]);

  const saveSettings = useMutation({
    mutationFn: () =>
      api.updateSettings({
        horarioAtendimento: horario,
        mensagemForaHorario: foraHorario,
        mensagemHumano: msgHumano,
      }),
    onSuccess: () => {
      toast.success("Configurações salvas");
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: () => toast.error("Erro ao salvar"),
  });

  const upsertSvc = useMutation({
    mutationFn: (svc: AgencyService) => api.upsertService(svc),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });
  const deleteSvc = useMutation({
    mutationFn: (id: string) => api.deleteService(id),
    onSuccess: () => {
      toast.success("Serviço removido");
      qc.invalidateQueries({ queryKey: ["services"] });
    },
  });

  if (isLoading || !settings) return <Skeleton className="h-96 rounded-lg" />;

  // Sempre a URL publicada estável — não usar window.location.origin
  // (senão no preview aparece uma URL inválida para colar nos webhooks externos).
  const whatsappWebhook = whatsappWebhookUrl(STABLE_PUBLIC_URL);
  const descubraWebhook = `${STABLE_PUBLIC_URL}/api/public/webhooks/descubra-ms`;

  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      toast.success("Copiado");
    } catch {
      toast.error("Falha ao copiar");
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto w-full">
      <div>
        <h1 className="font-display text-3xl font-semibold text-primary">
          Configurações
        </h1>
        <p className="text-muted-foreground">Agência, canais e atendimento.</p>
      </div>

      <Tabs value={tab} onValueChange={value => void navigate({ search: { tab: value, canal }, replace: true })}>
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
          <TabsTrigger value="agencia">Agência</TabsTrigger>
          <TabsTrigger value="canais">Canais</TabsTrigger>
          <TabsTrigger value="inteligencia">Inteligência</TabsTrigger>
          <TabsTrigger value="avancado">Avançado</TabsTrigger>
        </TabsList>
        <TabsContent value="agencia" className="space-y-6 mt-6">
      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="font-display">Horário e mensagens automáticas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>Horário de atendimento</Label>
            <Input
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              placeholder="Ex.: segunda a sexta, 8h às 18h"
            />
          </div>
          <div className="space-y-2">
            <Label>Mensagem fora do horário</Label>
            <Textarea
              rows={3}
              value={foraHorario}
              onChange={(e) => setForaHorario(e.target.value)}
              placeholder="O que o bot diz quando a agência está fechada"
            />
          </div>
          <div className="space-y-2">
            <Label>Mensagem ao passar para um humano</Label>
            <Textarea
              rows={3}
              value={msgHumano}
              onChange={(e) => setMsgHumano(e.target.value)}
              placeholder="Aviso quando o cliente pede um consultor"
            />
          </div>
          <Button onClick={() => saveSettings.mutate()} disabled={saveSettings.isPending}>
            {saveSettings.isPending ? "Salvando..." : "Salvar horário e mensagens"}
          </Button>
        </CardContent>
      </Card>

          <BotPauseSettingsCard />
          <AppearanceSettingsCard />
          <BrandingCard />
          <NotificationSettingsCard />
          <QuickRepliesSettings />
          <AccountDangerZone />
        </TabsContent>
        <TabsContent value="canais" className="mt-6">
          <Tabs value={canal} onValueChange={value => void navigate({ search: { tab: "canais", canal: value }, replace: true })}>
            <TabsList><TabsTrigger value="whatsapp">WhatsApp</TabsTrigger><TabsTrigger value="instagram">Instagram</TabsTrigger></TabsList>
            <TabsContent value="whatsapp" className="mt-6"><WhatsAppChannelSettings /></TabsContent>
            <TabsContent value="instagram" className="mt-6"><InstagramChannelSettings /></TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="inteligencia" className="space-y-6 mt-6">
          <AiQuotaSettings />
          <OrgTtsSettings />
          <p className="text-sm text-muted-foreground">Personalidade e instruções: <Link to="/atendentes" className="underline">Atendente virtual</Link>. Materiais e campanhas: <Link to="/conhecimento" className="underline">Conhecimento e disparos</Link>.</p>
          <details className="border-t pt-4"><summary className="cursor-pointer font-medium mb-4">Serviços citados pelo atendente</summary>
      <Card className="rounded-lg">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="font-display">Serviços da agência</CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              upsertSvc.mutate({
                id: crypto.randomUUID(),
                nome: "",
                descricao: "",
                categoria: "",
                keywords: [],
                ativo: true,
              })
            }
          >
            <Plus className="h-4 w-4 mr-1" />
            Novo
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            O bot cita estes serviços nas conversas. Não é a personalidade dele.
          </p>
          {(services ?? []).map((svc) => (
            <ServiceRow
              key={svc.id}
              service={svc}
              onSave={(s) => upsertSvc.mutate(s)}
              onDelete={() => deleteSvc.mutate(svc.id)}
            />
          ))}
          {(services ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum serviço cadastrado.</p>
          )}
        </CardContent>
      </Card>

          </details>
        </TabsContent>
        <TabsContent value="avancado" className="space-y-6 mt-6">
          <p className="text-sm text-muted-foreground">Conexões técnicas e testes. Não é necessário alterar esta área para atender os clientes.</p>
          <ChannelApiKeyCard />
          <ShieldSettingsCard />
      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="font-display flex items-center justify-between gap-2 flex-wrap">
            Integração WhatsApp Business (Meta)
            <div className="flex gap-2">
              <StatusBadge
                state={settings.metaConfiguredDescubra ? "ok" : "warn"}
                label="WhatsApp Oficial"
              />
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <Label className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Webhook para colar no Meta App (Configurations → Webhooks → WhatsApp Business)
            </Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={whatsappWebhook}
                className="font-mono text-xs bg-muted cursor-default"
                onFocus={(e) => e.target.select()}
              />
              <Button size="sm" variant="outline" onClick={() => copy(whatsappWebhook)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Verify Token: use o valor que você definiu como secret <code className="text-[10px]">META_VERIFY_TOKEN</code>.
              Inscreva os campos <code className="text-[10px]">messages</code>,{" "}
              <code className="text-[10px]">message_echoes</code> e{" "}
              <code className="text-[10px]">smb_message_echoes</code> (coexistência / mensagens do
              celular).
            </p>
            <p className="text-xs mt-2">
              Credenciais de envio:{" "}
              <Link to="/conectar-meta" className="underline font-medium">
                Conectar WhatsApp
              </Link>
              {" · "}
              <Link to="/diagnostico-whatsapp" className="underline font-medium">
                Diagnóstico técnico
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>

      {settings.useDescubraKb && (
      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle className="font-display flex items-center justify-between gap-2 flex-wrap">
            Integração Descubra MS
            <div className="flex gap-2">
              <StatusBadge
                state={settings.descubraSupabaseConfigured ? "ok" : "warn"}
                label="Banco Descubra"
              />
              <StatusBadge
                state={settings.descubraCanalWebhookReady ? "ok" : "warn"}
                label="Webhook eventos"
              />
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <Label className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-1">
              <Lock className="h-3 w-3" />
              URL para o Database Webhook no backend do Descubra MS
            </Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={descubraWebhook}
                className="font-mono text-xs bg-muted cursor-default"
                onFocus={(e) => e.target.select()}
              />
              <Button size="sm" variant="outline" onClick={() => copy(descubraWebhook)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Adicione o header <code className="text-[10px]">Authorization: Bearer &lt;DESCUBRA_WEBHOOK_SECRET&gt;</code>{" "}
              (valor já configurado nos secrets). Eventos: INSERT/UPDATE na tabela de eventos.
            </p>
          </div>
        </CardContent>
      </Card>
      )}

      <TtsDiagnosticsCard />

      {settings.useDescubraKb && <DiagnosticsCard />}

        </TabsContent>
      </Tabs>
    </div>
  );
}

function TtsDiagnosticsCard() {
  const run = useServerFn(runDescubraDiagnostics);
  const diag = useQuery({
    queryKey: ["diagnostics-tts"],
    queryFn: () => run({ data: undefined as never }),
    staleTime: 60_000,
  });

  const ttsChecks =
    diag.data?.checks.filter((c) => c.id === "tts-config" || c.id === "tts-probe") ?? [];

  return (
    <Card className="rounded-lg border-amber-500/30">
      <CardHeader>
        <CardTitle className="font-display flex items-center justify-between gap-2 flex-wrap">
          Áudio no WhatsApp (ElevenLabs / TTS)
          <Button
            size="sm"
            variant="outline"
            onClick={() => diag.refetch()}
            disabled={diag.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 mr-1 ${diag.isFetching ? "animate-spin" : ""}`}
            />
            Testar voz
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground text-xs">
          Roda no mesmo servidor do webhook. Se falhar aqui, notas de voz no WhatsApp só
          recebem texto.
        </p>
        {diag.isLoading && <Skeleton className="h-24 rounded-lg" />}
        {ttsChecks.map((c) => (
          <div
            key={c.id}
            className="flex gap-3 items-start border border-border rounded-lg p-3 bg-secondary/30"
          >
            {c.state === "ok" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium">{c.label}</p>
              <p className="text-muted-foreground mt-0.5">{c.detail}</p>
              {c.hint && (
                <p className="text-xs text-amber-800 dark:text-amber-200 mt-1">{c.hint}</p>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function DiagnosticsCard() {
  const run = useServerFn(runDescubraDiagnostics);
  const test = useServerFn(sendTestDescubraEvent);
  const qc = useQueryClient();

  const diag = useQuery({
    queryKey: ["diagnostics"],
    queryFn: () => run({ data: undefined as never }),
    staleTime: 0,
  });

  const testEvent = useMutation({
    mutationFn: () => test({ data: undefined as never }),
    onSuccess: (r) => {
      if (r.ok) {
        toast.success(r.message);
        qc.invalidateQueries({ queryKey: ["diagnostics"] });
        qc.invalidateQueries({ queryKey: ["channel-posts"] });
      } else {
        toast.error(r.message);
      }
    },
    onError: () => toast.error("Falha ao enviar evento de teste"),
  });

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display flex items-center justify-between gap-2 flex-wrap">
          Teste de conexão — está funcionando?
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => diag.refetch()}
              disabled={diag.isFetching}
            >
              <RefreshCw
                className={`h-4 w-4 mr-1 ${diag.isFetching ? "animate-spin" : ""}`}
              />
              Testar agora
            </Button>
            <Button
              size="sm"
              onClick={() => testEvent.mutate()}
              disabled={testEvent.isPending}
            >
              <Send className="h-4 w-4 mr-1" />
              Enviar evento de teste
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {diag.isLoading && <Skeleton className="h-40 rounded-lg" />}
        {diag.isError && (
          <p className="text-destructive">
            Não foi possível rodar o diagnóstico agora.
          </p>
        )}
        {diag.data?.checks.map((c) => (
          <div
            key={c.id}
            className="flex gap-3 items-start border border-border rounded-lg p-3 bg-secondary/30"
          >
            {c.state === "ok" ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : c.state === "warn" ? (
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className="font-medium text-foreground">{c.label}</p>
              <p className="text-muted-foreground">{c.detail}</p>
              {c.hint && (
                <p className="text-xs text-muted-foreground/80 italic">{c.hint}</p>
              )}
            </div>
          </div>
        ))}
        {diag.data && (
          <p className="text-xs text-muted-foreground">
            Última verificação:{" "}
            {new Date(diag.data.ranAt).toLocaleString("pt-BR")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function BrandingCard() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.getSettings(),
  });
  const orgId = settings?.organizationId ?? null;
  const { data: logoUrl, isLoading } = useOrgLogoUrl(orgId);
  const upload = useServerFn(uploadLogo);
  const reset = useServerFn(resetLogo);
  const [busy, setBusy] = useState(false);

  const afterChange = (organizationId?: string | null) => {
    void qc.invalidateQueries({ queryKey: orgLogoQueryKey(organizationId ?? orgId) });
    void qc.invalidateQueries({ queryKey: ["branding-logo"] });
  };

  const onFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      toast.error("A imagem precisa ter no máximo 2 MB.");
      return;
    }
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
    if (!allowed.includes(file.type)) {
      toast.error("Formato inválido. Use PNG, JPG, WEBP ou SVG.");
      return;
    }
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i] ?? 0);
      const r = await upload({
        data: { base64: btoa(bin), contentType: file.type as never },
      });
      afterChange(r.organizationId);
      toast.success("Logo atualizada nesta agência");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao enviar a logo");
    } finally {
      setBusy(false);
    }
  };

  const onReset = async () => {
    setBusy(true);
    try {
      const r = await reset({ data: undefined as never });
      afterChange(r.organizationId);
      toast.success("Logo padrão restaurada nesta agência");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao restaurar a logo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display">Identidade visual</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center gap-4">
          {isLoading ? (
            <Skeleton className="h-16 w-16 rounded-full" />
          ) : (
            <BrandLogo className="h-16 w-16 text-3xl" scope="org" organizationId={orgId} />
          )}
          <div className="space-y-1">
            <p className="font-medium text-foreground">Logo desta agência</p>
            <p className="text-muted-foreground text-xs">
              Aparece na barra lateral desta organização. PNG, JPG, WEBP ou SVG de até 2 MB.
              Dono/admin da agência ou admin Guatá. A tela de login usa a logo da org Guatá.
            </p>
            <p className="text-muted-foreground text-xs">
              {logoUrl ? "Logo personalizada ativa." : "Usando a logo padrão (castor)."}
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = "";
              }}
            />
            <Button asChild size="sm" disabled={busy}>
              <span>
                <ImageIcon className="h-4 w-4 mr-1" />
                Enviar nova logo
              </span>
            </Button>
          </label>
          {logoUrl && (
            <Button size="sm" variant="outline" onClick={onReset} disabled={busy}>
              Restaurar padrão
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({
  state,
  label,
}: {
  state: "ok" | "warn" | "idle";
  label: string;
}) {
  const cls =
    state === "ok"
      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
      : state === "warn"
        ? "bg-amber-100 text-amber-900 border-amber-300"
        : "bg-muted text-muted-foreground border-border";
  return (
    <Badge variant="outline" className={cls}>
      {state === "ok" ? (
        <CheckCircle2 className="h-3 w-3 mr-1" />
      ) : state === "warn" ? (
        <XCircle className="h-3 w-3 mr-1" />
      ) : (
        <Info className="h-3 w-3 mr-1" />
      )}
      {label}
    </Badge>
  );
}

function NotificationSettingsCard() {
  const [enabled, setEnabled] = useState(true);
  useEffect(() => { setEnabled(isSoundEnabled()); }, []);
  const changeSound = (value: boolean) => { setEnabled(value); setSoundEnabled(value); };

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle className="font-display">Notificações do painel</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {enabled ? (
              <Volume2 className="h-5 w-5 text-primary mt-0.5" />
            ) : (
              <VolumeX className="h-5 w-5 text-muted-foreground mt-0.5" />
            )}
            <div>
              <p className="font-medium text-foreground">Som de alerta</p>
              <p className="text-muted-foreground text-xs">
                Toca um bip curto quando chega uma nova triagem ou um cliente pede atendimento humano.
                Preferência salva neste navegador.
              </p>
            </div>
          </div>
          <Switch checked={enabled} onCheckedChange={changeSound} />
        </div>
        <div className="text-xs text-muted-foreground border-t border-border/50 pt-3">
          <strong className="text-foreground">Como funciona:</strong> mesmo com o painel fechado, o
          Guatá continua respondendo no WhatsApp e gravando triagens no banco. Ao abrir o painel,
          o contador em <em>Conversas</em> mostra quantos itens
          estão aguardando você. Enquanto o painel está aberto, notificações e som aparecem em
          tempo real.
        </div>
      </CardContent>
    </Card>
  );
}

function ServiceRow({
  service,
  onSave,
  onDelete,
}: {
  service: AgencyService;
  onSave: (s: AgencyService) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(service);
  useEffect(() => setDraft(service), [service]);

  return (
    <div className="border border-border rounded-lg p-3 space-y-2 bg-secondary/30">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <Input
          value={draft.nome}
          onChange={(e) => setDraft({ ...draft, nome: e.target.value })}
          placeholder="Nome"
        />
        <Input
          value={draft.categoria ?? ""}
          onChange={(e) => setDraft({ ...draft, categoria: e.target.value })}
          placeholder="Categoria"
        />
      </div>
      <Input
        value={(draft.keywords ?? []).join(", ")}
        onChange={(e) =>
          setDraft({
            ...draft,
            keywords: e.target.value
              .split(",")
              .map((r) => r.trim())
              .filter(Boolean),
          })
        }
        placeholder="Palavras-chave (vírgula)"
      />
      <Textarea
        rows={2}
        value={draft.descricao}
        onChange={(e) => setDraft({ ...draft, descricao: e.target.value })}
        placeholder="Descrição"
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Switch
            checked={draft.ativo}
            onCheckedChange={(v) => setDraft({ ...draft, ativo: v })}
          />
          <Label className="text-sm">{draft.ativo ? "Ativo" : "Inativo"}</Label>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button size="sm" onClick={() => onSave(draft)}>
            Salvar
          </Button>
        </div>
      </div>
    </div>
  );
}