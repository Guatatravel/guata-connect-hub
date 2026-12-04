import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/guata/brand-logo";
import { Button } from "@/components/ui/button";
import { ShieldCheck, MessageCircle, FileCheck, Sparkles } from "lucide-react";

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

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5 md:px-10">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-10 w-10 text-xl" />
          <span className="font-semibold tracking-tight text-lg">Guatá Channel</span>
        </div>
        <Button asChild variant="outline" className="bg-background/70 backdrop-blur">
          <Link to="/login">Entrar no painel</Link>
        </Button>
      </header>

      <section className="relative min-h-[100svh] overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 70% 20%, oklch(0.72 0.11 82 / 0.35), transparent 55%), radial-gradient(ellipse 70% 50% at 10% 80%, oklch(0.45 0.09 155 / 0.45), transparent 50%), linear-gradient(160deg, oklch(0.955 0.018 95), oklch(0.9 0.03 140))",
          }}
        />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%231F4D2C' fill-opacity='0.06'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
          }}
        />
        <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-5xl flex-col justify-end px-6 pb-16 pt-28 md:justify-center md:px-10 md:pb-24">
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.2em] text-primary/80 animate-in fade-in duration-700">
            Guatá Channel
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight text-foreground md:text-6xl animate-in fade-in slide-in-from-bottom-3 duration-700">
            Inteligência Artificial que atende, vende 24/7 e blinda sua operação contra golpes e
            contestações.
          </h1>
          <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg animate-in fade-in slide-in-from-bottom-2 duration-1000">
            Para agências, receptivos, pousadas e negócios de turismo que perdem tempo no WhatsApp e
            se expõem a chargebacks de última hora.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 animate-in fade-in duration-1000">
            <Button asChild size="lg" className="shadow-md">
              <Link to="/login">Acessar o painel</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-card/60 backdrop-blur">
              <a href="#labs">Convite Guatá Labs</a>
            </Button>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card/40 px-6 py-20 md:px-10">
        <div className="mx-auto max-w-5xl">
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
            Do primeiro &ldquo;Oi&rdquo; à pré-emissão segura
          </h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            O Guatá conversa no WhatsApp, coleta dados nacionais ou internacionais e, no embarque
            próximo, passa a emissão para o especialista — com documentos prontos no painel.
          </p>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              {
                icon: MessageCircle,
                title: "Atende 24/7",
                text: "Responde curiosidades e qualifica a viagem com tom de consultor, sem textão.",
              },
              {
                icon: FileCheck,
                title: "Coleta para emissão",
                text: "Nome no documento, CPF ou passaporte, e-mail e fotos quando o embarque é próximo.",
              },
              {
                icon: ShieldCheck,
                title: "Handoff seguro",
                text: "Validação pré-emissão no painel: badge, dossiê e histórico para emitir com calma.",
              },
            ].map((step) => (
              <li key={step.title} className="space-y-3">
                <step.icon className="h-8 w-8 text-primary" />
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-6 py-20 md:px-10">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[1.1fr_0.9fr] md:items-center">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-destructive/80">
              Guatá Shield
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight md:text-3xl">
              Proteção colaborativa contra chargebacks e fraudes de última hora
            </h2>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              A equipe sinaliza risco com motivos padronizados. Telefone, CPF e cartão ficam só como
              impressão digital. Se o contato voltar — nesta ou em outra agência do ecossistema — o
              bot transfere em silêncio com alerta vermelho no painel.
            </p>
          </div>
          <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-6 space-y-3">
            <p className="text-sm font-semibold text-destructive">Contato já sinalizado</p>
            <p className="text-sm text-muted-foreground">
              Histórico compartilhado · só motivo e data para outras agências · evidências ficam na
              sua conversa.
            </p>
            <ul className="text-sm space-y-2 text-foreground/90">
              <li>· Cartão de terceiro / clonado</li>
              <li>· Documento falso ou adulterado</li>
              <li>· Chargeback / arrependimento indevido</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="labs" className="border-t border-border bg-primary px-6 py-20 text-primary-foreground md:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="flex items-center gap-2 text-accent">
            <Sparkles className="h-5 w-5" />
            <span className="text-sm font-medium uppercase tracking-[0.18em]">Guatá Labs</span>
          </div>
          <h2 className="mt-4 max-w-2xl text-2xl font-semibold tracking-tight md:text-4xl">
            Acesso antecipado para negócios selecionados
          </h2>
          <p className="mt-4 max-w-xl text-primary-foreground/80 leading-relaxed">
            Participe do ecossistema, teste novos módulos e ajude a moldar a próxima geração do
            atendimento blindado no turismo.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <a href="mailto:contato@guata.ai?subject=Guatá%20Labs">Pedir convite</a>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link to="/login">Já tenho acesso</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="px-6 py-8 text-center text-sm text-muted-foreground md:px-10">
        Guatá Channel · atendimento, vendas e proteção no WhatsApp
      </footer>
    </div>
  );
}
