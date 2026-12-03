import { shouldNotifyHandoff } from "@/lib/attention.shared";
import { fetchMetaAjudaStatus } from "@/lib/bot-pause.functions";
import { useEffect, useRef } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { fetchUnreadCounts, markTriagesSeen } from "@/lib/notifications.functions";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import type { ChatMessage, Conversation } from "@/types/guata";

type LiveMessage = {
  id?: string;
  session_id?: string;
  author?: string;
  text?: string;
  created_at?: string;
  metadata?: {
    media_kind?: ChatMessage["mediaKind"];
    media_mime?: string;
    filename?: string;
    wa_message_id?: string;
  } | null;
};

function liveChatMessage(row: LiveMessage): ChatMessage | null {
  if (!row.id) return null;
  const author = row.author;
  const role: ChatMessage["role"] =
    author === "user" ? "user" : author === "bot" ? "bot" : "human";
  return {
    id: row.id,
    role,
    text: row.text ?? "",
    at: row.created_at ?? new Date().toISOString(),
    mediaKind: row.metadata?.media_kind,
    mediaMime: row.metadata?.media_mime,
    mediaFilename: row.metadata?.filename,
    waMessageId: row.metadata?.wa_message_id,
  };
}

function chatIsOpen(qc: QueryClient, sessionId?: string) {
  if (!sessionId) return false;
  return qc
    .getQueryCache()
    .findAll({ queryKey: ["conversation", sessionId] })
    .some((query) => query.getObserversCount() > 0);
}

/** Mostra a frase na lista e no chat aberto antes da busca no servidor. */
function showMessageNow(qc: QueryClient, row: LiveMessage) {
  if (!row.session_id) return;
  const text = row.text ?? "";
  const at = row.created_at ?? new Date().toISOString();
  qc.setQueriesData<Conversation[]>({ queryKey: ["conversations"] }, (list) => {
    if (!list) return list;
    return list.map((c) =>
      c.id === row.session_id
        ? {
            ...c,
            lastMessage: text || c.lastMessage,
            lastMessageAt: at,
            unseen: row.author === "user" ? true : c.unseen,
          }
        : c,
    );
  });
  const message = liveChatMessage(row);
  if (!message) return;
  qc.setQueryData<Conversation | null>(["conversation", row.session_id], (conv) => {
    if (!conv || conv.messages.some((m) => m.id === message.id)) return conv;
    return {
      ...conv,
      lastMessage: text || conv.lastMessage,
      lastMessageAt: at,
      messages: [...conv.messages, message],
    };
  });
}

const SOUND_STORAGE_KEY = "guata.notifications.sound";

function playChime() {
  if (typeof window === "undefined") return;
  if (window.localStorage.getItem(SOUND_STORAGE_KEY) === "off") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch {
    /* ignore */
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
}

export function setSoundEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
}

/** Contadores + subscription realtime. Mantém badges vivos e dispara toast/som. */
export function useRealtimeNotifications() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const mountedAt = useRef<number>(Date.now());

  const counts = useQuery({
    queryKey: ["unread-counts"],
    queryFn: async () => {
      try {
        return await fetchUnreadCounts();
      } catch {
        return { triagensAbertas: 0, conversasHumano: 0, organizationId: undefined as string | undefined };
      }
    },
    enabled: Boolean(user),
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });

  useEffect(() => {
    if (!user) return;
    const activeOrgId = counts.data?.organizationId;
    const observedModes = new Map<string, string>();
    const channel = supabase
      .channel("guata-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "travel_intake" },
        async (payload) => {
          if (!activeOrgId) return;
          const sessionId = (payload.new as { session_id?: string })?.session_id;
          if (!sessionId) return;
          const { data: sess } = await supabase
            .from("sessions")
            .select("organization_id")
            .eq("id", sessionId)
            .maybeSingle();
          if (sess?.organization_id !== activeOrgId) return;
          const createdAt = (payload.new as { created_at?: string })?.created_at;
          if (createdAt && new Date(createdAt).getTime() < mountedAt.current - 5000) return;
          const protocol = (payload.new as { protocol?: string })?.protocol ?? "nova";
          const destino = (payload.new as { destino?: string })?.destino ?? "";
          toast.success(`Nova triagem ${protocol}`, {
            description: destino ? `Destino: ${destino}` : "Toque em Abrir para ver o cliente.",
            duration: 10000,
            action: sessionId
              ? {
                  label: "Abrir",
                  onClick: () =>
                    void navigateRef.current({ to: "/conversas/$id", params: { id: sessionId } }),
                }
              : undefined,
          });
          playChime();
          qc.invalidateQueries({ queryKey: ["unread-counts"] });
          qc.invalidateQueries({ queryKey: ["triagens"] });
          qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sessions" },
        async (payload) => {
          const row = payload.new as { id?: string; organization_id?: string; mode?: string; assigned_to?: string | null; phone?: string };
          if (!activeOrgId || row.organization_id !== activeOrgId) return;
          const sessionId = row.id;
          if (!sessionId) return;
          const cachedMode = qc.getQueriesData<Conversation[]>({ queryKey: ["conversations"] })
            .flatMap(([, list]) => list ?? []).find(c => c.id === sessionId)?.mode;
          const previous = observedModes.get(sessionId) ?? (payload.old as { mode?: string }).mode ?? (cachedMode === "informacional" ? "bot" : cachedMode);
          if (row.mode) observedModes.set(sessionId, row.mode);
          if (!chatIsOpen(qc, sessionId)) void qc.invalidateQueries({ queryKey: ["unread-counts"] });
          void qc.invalidateQueries({ queryKey: ["conversations"] });
          void qc.invalidateQueries({ queryKey: ["conversation", sessionId] });
          if (!shouldNotifyHandoff(previous, row.mode, false, Boolean(row.assigned_to)) || chatIsOpen(qc, sessionId)) return;
          try {
            // Read persisted pause, not only cached UI: bulk updates can arrive before the toggle response.
            const status = await fetchMetaAjudaStatus();
            if (!shouldNotifyHandoff(previous, row.mode, status.botPaused, Boolean(row.assigned_to))) return;
            toast.info("Conversa encaminhada à equipe", {
              id: "human-handoff",
              description: row.phone ? `WhatsApp: ${row.phone}` : undefined,
              duration: 4000,
              action: { label: "Abrir", onClick: () => void navigateRef.current({ to: "/conversas/$id", params: { id: sessionId } }) },
            });
            playChime();
          } catch { /* Do not guess a handoff while pause status is unavailable. */ }

        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        async (payload) => {
          const row = payload.new as LiveMessage;
          if (activeOrgId && row.session_id) {
            const { data: sess } = await supabase
              .from("sessions")
              .select("organization_id")
              .eq("id", row.session_id)
              .maybeSingle();
            if (sess?.organization_id !== activeOrgId) return;
          }
          if (row.created_at && new Date(row.created_at).getTime() < mountedAt.current - 5000) return;
          await Promise.all([
            qc.cancelQueries({ queryKey: ["conversations"] }),
            row.session_id
              ? qc.cancelQueries({ queryKey: ["conversation", row.session_id] })
              : Promise.resolve(),
          ]);
          showMessageNow(qc, row);
          let sessionMode: string | undefined;
          if (row.author === "user" && row.session_id) {
            const { data: sessMode } = await supabase
              .from("sessions")
              .select("mode")
              .eq("id", row.session_id)
              .maybeSingle();
            sessionMode = sessMode?.mode ?? undefined;
            if (!sessionMode) {
              const lists = qc.getQueriesData<Array<{ id: string; mode?: string }>>({
                queryKey: ["conversations"],
              });
              sessionMode = lists
                .flatMap(([, list]) => list ?? [])
                .find((c) => c.id === row.session_id)?.mode;
            }
          }
          if (row.author === "user" && sessionMode === "humano" && !chatIsOpen(qc, row.session_id)) {
            const preview = (row.text ?? "").replace(/\s+/g, " ").trim().slice(0, 140);
            const sid = row.session_id;
            toast.info("Cliente respondeu (atendimento humano)", {
              id: "human-reply",
              description: preview || "Nova mensagem aguardando você.",
              duration: 12_000,
              action: sid
                ? {
                    label: "Abrir",
                    onClick: () =>
                      void navigateRef.current({ to: "/conversas/$id", params: { id: sid } }),
                  }
                : undefined,
            });
            playChime();
            void qc.invalidateQueries({ queryKey: ["unread-counts"] });
          } else if (!chatIsOpen(qc, row.session_id)) {
            void qc.invalidateQueries({ queryKey: ["unread-counts"] });
          }
          void qc.invalidateQueries({ queryKey: ["conversations"] });
          if (row.session_id) {
            void qc.invalidateQueries({ queryKey: ["conversation", row.session_id] });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc, counts.data?.organizationId]);

  return counts.data ?? { triagensAbertas: 0, conversasHumano: 0 };
}

/** Ao abrir Triagens (lista ou detalhe), marca como vistas e zera o contador da barra lateral. */
export function useMarkTriagesSeen(id?: string) {
  const qc = useQueryClient();
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    markTriagesSeen({ data: id ? { id } : {} })
      .then(() => {
        if (!cancelled) void qc.invalidateQueries({ queryKey: ["unread-counts"] });
      })
      .catch(() => {
        /* silencioso: badge volta a atualizar no próximo refresh */
      });
    return () => {
      cancelled = true;
    };
  }, [id, user, qc]);
}
