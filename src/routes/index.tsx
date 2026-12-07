import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/guata/brand-logo";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { ShieldCheck, MessageCircle, ArrowRight, Building2, Plane, Store, Lock, CheckCircle2, Smartphone, UserCheck, Stethoscope, Home, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Guatá Channel — Vendas consultivas no WhatsApp" },
      {
        name: "description",
        content:
          "Atendimento inteligente que qualifica, reúne os dados e entrega o cliente pronto para sua equipe fechar. Nascido no turismo, feito para qualquer negócio que vende pelo WhatsApp.",
      },
      { property: "og:title", content: "Guatá Channel — Atendimento e proteção no WhatsApp" },
      {
        property: "og:description",
        content: "Do primeiro oi à emissão blindada. Convite Guatá Labs para negócios selecionados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { loading, session } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/dashboard" />;
  return <LandingPage />;
}

const LABS_MAIL = "mailto:contato@guata.ai?subject=Convite%20Guat%C3%A1%20Labs";

const PILLARS = [
  { icon: MessageCircle, title: "SDR consultivo, sem inventar", text: "Conduz a conversa até o briefing completo. Nunca inventa preço, prazo ou condição." },
  { icon: Smartphone, title: "Seu WhatsApp continua no celular", text: "Coexistência com o app do WhatsApp Business: equipe e IA no mesmo número, tudo sincronizado." },
  { icon: ShieldCheck, title: "Guatá Shield", text: "Sinais de risco revisados por pessoas antes da emissão ou entrega, sem acusar o cliente." },
  { icon: UserCheck, title: "Handoff no momento certo", text: "Quando o cliente pede ou a oferta está pronta, a conversa vai para o consultor já resumida." },
];

const SEGMENTS = [
  { icon: Plane, title: "Agências, operadoras e receptivos" },
  { icon: Building2, title: "Hotelaria, pousadas e atrativos" },
  { icon: Stethoscope, title: "Clínicas, consultorias e serviços" },
  { icon: Home, title: "Imobiliárias e negócios locais" },
];

const DEMOS = {
  turismo: {
    label: "Turismo",
    chat: [
      ["cliente", "Oi! Quero ir pra Bonito em julho com minha família."],
      ["guata", "Que ótima escolha! Saindo de qual cidade, e quantas pessoas vão — alguma criança?"],
      ["cliente", "Campo Grande, 2 adultos e 1 criança de 8 anos, de 12 a 16/07."],
      ["guata", "Perfeito. Já organizei tudo e um consultor vai te mandar as opções por aqui."],
    ],
    title: "Triagem pronta para cotação",
    fields: [["Destino", "Bonito/MS"], ["Saída", "Campo Grande"], ["Datas", "12 a 16 jul"], ["Pessoas", "2 adultos, 1 criança"]],
  },
  servicos: {
    label: "Outros negócios",
    chat: [
      ["cliente", "Boa tarde, vocês fazem projeto de energia solar para empresa?"],
      ["guata", "Fazemos sim! Qual o consumo médio mensal e a cidade da instalação?"],
      ["cliente", "Uns R$ 4 mil por mês, em Dourados."],
      ["guata", "Ótimo. Vou te passar para nosso especialista agendar a visita técnica."],
    ],
    title: "Lead qualificado para visita",
    fields: [["Interesse", "Energia solar"], ["Perfil", "Empresa"], ["Consumo", "~R$ 4 mil/mês"], ["Cidade", "Dourados/MS"]],
  },
} as const;

type DemoKey = keyof typeof DEMOS;

function ProductDemo() {
  const [tab, setTab] = useState<DemoKey>("turismo");
  const d = DEMOS[tab];
  return (
    <div className="rounded-2xl border border-border bg-card shadow-2xl shadow-primary/10">
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <div className="flex gap-1.5" aria-hidden><span className="size-2.5 rounded-full bg-muted-foreground/30" /><span className="size-2.5 rounded-full bg-muted-foreground/30" /><span className="size-2.5 rounded-full bg-muted-foreground/30" /></div>
        <div role="tablist" className="flex rounded-lg bg-muted p-1 text-xs">
          {(Object.keys(DEMOS) as DemoKey[]).map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`rounded-md px-3 py-1 font-medium transition-colors ${tab === k ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>{DEMOS[k].label}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-0 md:grid-cols-[1.15fr_1fr]">
        <div className="space-y-3 p-5">
          {d.chat.map(([who, text], i) => (
            <div key={i} className={`flex ${who === "cliente" ? "justify-start" : "justify-end"}`}>
              <p className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${who === "cliente" ? "bg-muted text-foreground" : "bg-primary text-primary-foreground"}`}>{text}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-5 md:border-l md:border-t-0">
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{d.title}</span>
          <dl className="mt-4 grid grid-cols-2 gap-y-3 text-sm">
            {d.fields.map(([k, v]) => (<div key={k}><dt className="text-muted-foreground text-xs">{k}</dt><dd className="font-medium">{v}</dd></div>))}
          </dl>
          <div className="mt-5 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <p className="flex items-center gap-2"><CheckCircle2 className="size-4 text-primary" /> Briefing completo</p>
            <p className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> Sem alertas no Guatá Shield</p>
            <p className="flex items-center gap-2"><UserCheck className="size-4 text-primary" /> Enviado ao consultor</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9 text-lg" />
            <span className="font-semibold tracking-tight">Guatá Channel</span>
          </div>
          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#produto" className="hover:text-foreground">Produto</a>
            <a href="#diferenciais" className="hover:text-foreground">Diferenciais</a>
            <a href="#segmentos" className="hover:text-foreground">Segmentos</a>
            <a href="#labs" className="hover:text-foreground">Guatá Labs</a>
          </nav>
          <Button asChild size="sm" variant="outline"><Link to="/login">Entrar</Link></Button>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-border">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-[520px] max-w-4xl rounded-full bg-primary/15 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-20 text-center md:pt-28">
          <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-accent" /> Nascido no turismo, pronto para o seu negócio
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-semibold leading-[1.08] tracking-tight md:text-6xl">
            Transforme conversas no WhatsApp em <span className="text-primary">vendas reais</span>.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            O Guatá atende na hora, qualifica o cliente, reúne os dados essenciais e entrega a conversa pronta
            para sua equipe fechar — sem deixar ninguém no vácuo e sem sobrecarregar o time.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg"><a href={LABS_MAIL}>Solicitar convite Guatá Labs <ArrowRight className="ml-1 size-4" /></a></Button>
            <Button asChild size="lg" variant="outline"><a href="#produto">Ver como funciona</a></Button>
          </div>
          <div id="produto" className="mx-auto mt-16 max-w-4xl scroll-mt-24 text-left"><ProductDemo /></div>
        </div>
      </section>

      <section className="border-b border-border bg-muted/40 px-6 py-16">
        <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-3">
          {[["24/7", "atendimento imediato, inclusive à noite e no fim de semana"], ["0", "preços ou condições inventadas pela IA"], ["1 número", "WhatsApp oficial com equipe e IA juntas"]].map(([n, t]) => (
            <div key={n}><p className="text-4xl font-semibold tracking-tight text-primary">{n}</p><p className="mt-2 text-sm text-muted-foreground">{t}</p></div>
          ))}
        </div>
      </section>

      <section id="diferenciais" className="px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-medium text-primary">Por que o turismo prova</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight md:text-4xl">Se resolve a venda de uma viagem, resolve a sua.</h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Turismo exige datas, destinos, passageiros, documentos e cuidado com fraude. O Guatá foi construído nesse cenário — e leva o mesmo rigor para qualquer venda consultiva.
          </p>
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            {PILLARS.map((p) => (
              <div key={p.title} className="rounded-2xl border border-border bg-card p-7 transition-shadow hover:shadow-lg hover:shadow-primary/5">
                <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10"><p.icon className="size-5 text-primary" /></div>
                <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="segmentos" className="border-y border-border bg-muted/40 px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight">Para quem vende com conversa</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">Negócios em que cada cliente precisa de atenção antes de comprar.</p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SEGMENTS.map((s) => (
              <div key={s.title} className="rounded-xl border border-border bg-card p-6">
                <s.icon className="size-6 text-accent" />
                <p className="mt-4 font-medium leading-snug">{s.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-24">
        <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-sm font-medium text-primary">Guatá Shield</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Proteção antes da emissão, não depois do prejuízo.</h2>
            <p className="mt-4 text-muted-foreground">
              Golpes com cartão de terceiros, compras urgentes de última hora e cancelamentos após o uso custam caro. Quando há sinais de risco, o Guatá atende normalmente, pede os documentos e passa para sua equipe validar — sem acusar ninguém.
            </p>
          </div>
          <ul className="space-y-3">
            {["Atendimento natural, sem expor desconfiança ao cliente", "Documentos solicitados antes de qualquer emissão", "Decisão final sempre da sua equipe", "Dados sensíveis guardados de forma protegida"].map((t) => (
              <li key={t} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm"><Lock className="mt-0.5 size-4 shrink-0 text-primary" />{t}</li>
            ))}
          </ul>
        </div>
      </section>

      <section id="labs" className="px-6 pb-24">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-8 py-16 text-center text-primary-foreground md:px-16">
          <p className="text-sm font-medium opacity-80">Guatá Labs · acesso antecipado</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-4xl">Seja uma das empresas pioneiras.</h2>
          <p className="mx-auto mt-4 max-w-xl opacity-90">Vagas limitadas para negócios selecionados testarem o Guatá Channel com acompanhamento direto da equipe de produto.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" variant="secondary"><a href={LABS_MAIL}>Solicitar convite <ArrowRight className="ml-1 size-4" /></a></Button>
            <Button asChild size="lg" variant="ghost" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/login">Já sou cliente</Link></Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Guatá</span>
          <span>Atendimento consultivo no WhatsApp</span>
        </div>
      </footer>
    </div>
  );
}
