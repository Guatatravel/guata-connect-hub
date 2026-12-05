import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/guata/brand-logo";
import { Button } from "@/components/ui/button";
import { ShieldCheck, MessageCircle, FileCheck, ArrowRight, Globe2, Building2, Plane, Store, Lock, BarChart3, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Guatá Channel — IA que atende, vende e blinda sua operação" },
      {
        name: "description",
        content:
          "Atendimento 24/7 no WhatsApp para agências e negócios de turismo, com coleta de documentos, pré-emissão segura e Guatá Shield contra golpes.",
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

const SEGMENTS = [
  { icon: Plane, title: "Agências e operadoras", text: "Cotação, briefing de viagem e coleta de dados para emissão." },
  { icon: Building2, title: "Hotelaria e receptivos", text: "Reservas, passeios e dúvidas respondidas a qualquer hora." },
  { icon: Store, title: "Comércio e serviços", text: "Atendimento, qualificação de leads e agendamento no WhatsApp." },
  { icon: Globe2, title: "Eventos e destinos", text: "Informação oficial de agenda, ingressos e roteiros locais." },
];

const BENEFITS = [
  { icon: MessageCircle, title: "Atendimento 24/7", text: "Responde com o conhecimento da sua empresa, sem inventar preços, e qualifica cada contato." },
  { icon: FileCheck, title: "Dados prontos para operar", text: "Coleta nome, documento e e-mail no formato que sua equipe usa e entrega tudo organizado no painel." },
  { icon: ShieldCheck, title: "Guatá Shield", text: "Rede colaborativa que identifica contatos já sinalizados por fraude e alerta a equipe antes da venda." },
  { icon: BarChart3, title: "Gestão em um só lugar", text: "Conversas, triagens, cotações e equipe em um painel claro, com o celular continuando a funcionar." },
];

const FRAUDS = [
  "Compras com cartão de terceiros ou clonado",
  "Embarques em menos de 7 dias com urgência atípica",
  "Contestações e cancelamentos após o uso do serviço",
  "Documentos adulterados e troca de número para reincidir",
];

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
            <a href="#solucao" className="hover:text-foreground">Solução</a>
            <a href="#segmentos" className="hover:text-foreground">Segmentos</a>
            <a href="#seguranca" className="hover:text-foreground">Segurança</a>
            <a href="#labs" className="hover:text-foreground">Guatá Labs</a>
          </nav>
          <Button asChild size="sm" variant="outline">
            <Link to="/login">Entrar</Link>
          </Button>
        </div>
      </header>

      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl gap-14 px-6 py-20 md:grid-cols-[1.1fr_0.9fr] md:items-center md:py-28">
          <div>
            <p className="text-sm font-medium text-primary">Plataforma de atendimento inteligente</p>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.1] tracking-tight md:text-5xl">
              Atendimento que vende e protege sua operação no WhatsApp.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              O Guatá Channel une inteligência artificial, equipe humana e uma rede antifraude
              colaborativa para empresas de turismo e de qualquer setor que vende pelo WhatsApp.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href="#labs">
                  Solicitar acesso <ArrowRight className="ml-1 h-4 w-4" />
                </a>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <a href="#solucao">Conhecer a solução</a>
              </Button>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <span className="text-sm font-medium">Triagem #2481</span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">Pronta para cotação</span>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-y-3 text-sm">
              {[["Destino", "Bonito/MS"], ["Saída", "Campo Grande"], ["Datas", "12 a 16 jul"], ["Pessoas", "2 adultos, 1 criança"]].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
              {["Dados dos passageiros recebidos", "Contato sem alertas no Guatá Shield", "Encaminhado ao consultor"].map((t) => (
                <p key={t} className="flex items-center gap-2 text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> {t}
                </p>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="solucao" className="px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight">O que muda na sua operação</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Menos tempo respondendo o básico, mais vendas fechadas e decisões seguras antes de emitir ou entregar.
          </p>
          <div className="mt-14 grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-2">
            {BENEFITS.map((b) => (
              <div key={b.title} className="bg-card p-8">
                <b.icon className="h-6 w-6 text-primary" />
                <h3 className="mt-4 font-semibold">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="segmentos" className="border-y border-border bg-muted/40 px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight">Feito para o turismo. Pronto para outros setores.</h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {SEGMENTS.map((s) => (
              <div key={s.title}>
                <s.icon className="h-6 w-6 text-primary" />
                <h3 className="mt-4 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="seguranca" className="px-6 py-24">
        <div className="mx-auto grid max-w-6xl gap-14 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-primary">Guatá Shield</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Golpes custam caro. A decisão continua com você.</h2>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              O atendimento segue natural para o cliente. Quando há sinais de risco, o Guatá pede os
              documentos, não conclui a venda e encaminha ao especialista com o motivo do alerta — para
              validar com o fornecedor antes de qualquer emissão.
            </p>
            <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              Dados sensíveis compartilhados entre empresas apenas como impressão digital criptografada,
              em linha com a LGPD.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {FRAUDS.map((f) => (
              <li key={f} className="flex items-center gap-3 px-6 py-5 text-sm">
                <ShieldCheck className="h-5 w-5 shrink-0 text-primary" /> {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="labs" className="bg-foreground px-6 py-24 text-background">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium opacity-70">Guatá Labs</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Faça parte das empresas que estão construindo o Guatá.</h2>
            <p className="mt-4 leading-relaxed opacity-75">
              Acesso antecipado a novos módulos, implantação acompanhada e participação direta na evolução da plataforma.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <a href="mailto:contato@guata.ai?subject=Guatá%20Labs">Solicitar convite</a>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-background hover:bg-background/10 hover:text-background">
              <Link to="/login">Já sou cliente</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Guatá</span>
          <span>Atendimento, vendas e proteção no WhatsApp</span>
        </div>
      </footer>
    </div>
  );
}
