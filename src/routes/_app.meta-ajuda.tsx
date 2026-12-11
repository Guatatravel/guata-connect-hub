import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, HelpCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchMetaAjudaStatus } from "@/lib/bot-pause.functions";

const META_PRICING = "https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing";
const META_COEXIST = "https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users";

export const Route = createFileRoute("/_app/meta-ajuda")({
  head: () => ({ meta: [
    { title: "Meta e atendimento: ajuda — Guatá Channel" },
    { name: "description", content: "Entenda os custos de WhatsApp, a pausa do bot, coexistência e limites do Guatá Channel." },
    { property: "og:title", content: "Meta e atendimento: ajuda — Guatá Channel" },
    { property: "og:description", content: "Respostas práticas sobre cobrança, atendimento manual e automação." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MetaAjudaPage,
});

const HELP = [
  { id: "custos", category: "Custos", title: "O que pago ao Guatá e o que pago à Meta?", paragraphs: [
    "São contas diferentes. A contratação do Guatá Channel cobre o uso da plataforma conforme seu plano. A Meta cobra o uso do WhatsApp conforme a categoria, a entrega e o país do destinatário.",
    "Chaves próprias de IA e voz podem gerar cobrança no fornecedor escolhido. Ter saldo de mensagens na Meta não significa ter saldo de IA, e vice-versa.",
  ] },
  { id: "onde-cobra", category: "Custos", title: "Responder pelo painel ou pelo celular: qual é cobrado?", paragraphs: [
    "Pelo celular (app WhatsApp Business, com coexistência): a Meta não cobra essas mensagens e elas não entram no contador do painel.",
    "Pelo painel (o bot ou a equipe clicando em Enviar): sai pela API oficial da Meta e entra no contador. As primeiras 1.000 mensagens de serviço do mês são grátis; a partir da 1.001ª a Meta cobra cada mensagem.",
    "Mensagens que o cliente manda para você nunca são cobradas. Para economizar no fim do mês, a equipe pode responder pelo celular.",
  ] },
  { id: "gratuitas", category: "Meta", title: "Como funcionam as 1.000 mensagens grátis?", paragraphs: [
    "Pelas regras da Meta em vigor desde 1º de outubro de 2026, cada número comercial tem 1.000 mensagens de serviço entregues gratuitamente por mês. A cobrança começa na 1.001ª. São mensagens, não pessoas nem conversas.",
    "Exemplo: 100 clientes recebem 5 respostas de serviço cada → 500 mensagens. Respostas do bot e respostas digitadas no painel usam a API. Mensagens recebidas dos clientes não são cobradas pela Meta.",
    "O número mostrado no Guatá é uma estimativa de envios, não o saldo oficial: pode incluir tentativas, templates e outros envios. Confirme consumo, entregas, tarifas e forma de pagamento na Meta antes de decidir pausar.",
    "Se a franquia acabar e não houver forma de pagamento válida, a Meta pode deixar de entregar mensagens de serviço. O Guatá não bloqueia o bot automaticamente com base nesta estimativa.",
  ] },
  { id: "renovacao", category: "Meta", title: "Quando as mensagens grátis voltam?", paragraphs: [
    "A franquia da Meta renova mensalmente, à meia-noite no fuso da conta de mensagens da Meta. O saldo não usado não acumula. Confira o fuso dessa conta; ele pode ser diferente do horário de Mato Grosso do Sul.",
    "O contador estimado do Guatá reinicia no dia 1º, às 00h em America/Cuiaba (horário de MS). A data exibida acima corresponde a esse contador, não confirma a renovação da sua conta Meta.",
    "O limite de respostas de IA da plataforma é separado: seu ciclo reinicia no dia 10, no horário de MS. Consulte Inteligência em Configurações para o limite aplicável à agência.",
  ] },
  { id: "janela", category: "Meta", title: "O que é a janela de 24 horas?", paragraphs: [
    "Cada mensagem do cliente abre ou renova uma janela de atendimento de 24 horas. Dentro dela, o bot ou a equipe podem responder livremente pelo painel. Essa janela autoriza o tipo de resposta; não garante que todas as mensagens sejam gratuitas.",
    "Exemplo: o cliente escreve hoje às 10h. Sem outra mensagem dele, amanhã às 10h a janela termina. Para chamá-lo depois disso pelo painel, é necessário um modelo aprovado pela Meta.",
  ] },
  { id: "templates", category: "Meta", title: "Disparos e modelos têm custo separado?", paragraphs: [
    "Sim. Modelos de marketing, utilidade e autenticação têm regras e tarifas próprias; não consomem a franquia de mensagens de serviço. A cobrança depende da entrega e das condições de gratuidade aplicáveis na Meta, não apenas do clique em Enviar.",
    "Uma campanha promocional para 200 números pode gerar até 200 entregas cobradas. Confira a categoria, a aprovação do modelo e a tarifa antes de enviar. Nunca use listas compradas; respeite o consentimento e os pedidos para parar.",
  ] },
  { id: "celular", category: "Coexistência", title: "Atender no celular e no painel é a mesma coisa?", paragraphs: [
    "Com coexistência autorizada pela Meta, o mesmo número funciona no WhatsApp Business do celular e no painel. Mensagens digitadas no aplicativo não entram na cobrança da Cloud API. Isso não elimina eventuais custos de anúncios ou serviços pagos do aplicativo.",
    "No painel, tanto o bot quanto a equipe enviam pela API e seguem as regras da Meta. Pausar o bot não torna as respostas pelo painel gratuitas.",
    "Ter um token salvo não prova que a coexistência está ativa. O cadastro e a confirmação no celular precisam ser concluídos. Não exclua o número nem desinstale o aplicativo para tentar resolver um erro sem verificar o procedimento correto.",
  ] },
  { id: "pausa", category: "Atendimento", title: "O que muda quando ativo Só humano?", paragraphs: [
    "A pausa vale para toda a agência: o bot deixa de responder e a equipe assume pelo celular ou painel. Fica pausado até você reativar; não volta sozinho no início do mês. Ativar a pausa gera apenas uma confirmação, não pedidos individuais de todos os clientes.",
    "O bot pausado não gera novas respostas automáticas de IA. Respostas manuais pelo painel continuam sujeitas à cobrança da Meta. Campanhas e outros envios são controles separados; pausar o bot não cancela disparos programados.",
    "Ao reativar, conversas já colocadas em atendimento humano podem continuar com a equipe. Use o controle de retorno à IA dentro da conversa quando quiser devolver aquele atendimento ao Guatá.",
  ] },
  { id: "transferencia", category: "Atendimento", title: "E quando só um cliente precisa de um consultor?", paragraphs: [
    "Isso é diferente da pausa global. O Guatá transfere um atendimento por pedido explícito, proposta com briefing suficiente ou necessidade de pagamento/contrato. Dúvidas turísticas simples continuam com ele.",
    "No aviso ao responsável, 1/CONTINUAR devolve à IA e 2/ASSUMI mantém a equipe no atendimento. Sem resposta humana em 10 minutos, o Guatá pode retomar conforme a regra de transferência. Essa retomada não desliga uma pausa global da agência.",
  ] },
  { id: "vistos", category: "Painel", title: "Marcar como visto significa que o cliente foi atendido?", paragraphs: [
    "Não. Significa que a equipe já tomou conhecimento da conversa e das triagens vinculadas. O indicador de pendências não vistas diminui, mas a conversa, o briefing e o status comercial permanecem.",
    "Uma nova mensagem ou triagem depois disso pode gerar uma nova pendência. Marcar tudo como visto não fecha vendas nem cancela o atendimento humano.",
  ] },
  { id: "instagram", category: "Instagram", title: "Como termino a conexão do Instagram?", paragraphs: [
    "Em Configurações → Canais → Instagram, conecte pelo Facebook administrador da Página vinculada ao Instagram profissional. Autorize os acessos e escolha a conta da agência. Depois confira o WhatsApp de destino, as palavras-chave e as respostas, ative a ponte e salve.",
    "Os comentários elegíveis recebem uma resposta pública e um Direct com o WhatsApp. Planejamento, cotação e reserva continuam no WhatsApp. A conexão exige permissões e webhooks autorizados pela Meta; salvar o formulário não substitui essa autorização.",
    "Para testar, peça a outra conta que comente uma palavra-chave em um post. Confira a resposta, o Direct e o registro de Últimos comentários. Uma credencial salva, sozinha, não confirma que o teste funcionou.",
  ] },
  { id: "shield", category: "Guatá Shield", title: "O que é o Guatá Shield?", paragraphs: [
    "É a lista colaborativa contra fraude e chargeback. Agências optam por ativar em Configurações → Avançado. Telefone, CPF, cartão e documento ficam só como impressão digital (hash). Outras agências veem motivo e data do alerta — nunca quem sinalizou.",
    "O bot nunca acusa golpe no WhatsApp do viajante. Em match, ele para e passa para humano com alerta vermelho no painel.",
  ] },
  { id: "shield-privacidade", category: "Guatá Shield", title: "O Guatá Channel lê nossas conversas?", paragraphs: [
    "Não. A administração Guatá não acessa o histórico do WhatsApp nem a caixa de entrada da agência. Na validação entra só o pacote da sinalização: motivo, hashes e os arquivos que a equipe anexou de propósito.",
    "O restante do chat permanece só na sua agência.",
  ] },
  { id: "shield-ativar", category: "Guatá Shield", title: "Como ativo ou desativo o Shield?", paragraphs: [
    "Em Configurações → Avançado → Guatá Shield. Sem ativar, a lista colaborativa e o handoff por match não rodam na sua agência. Você ainda pode atender e pedir documentos de emissão normalmente.",
  ] },
  { id: "shield-anexos", category: "Guatá Shield", title: "O que sobe na sinalização?", paragraphs: [
    "Motivo, notas opcionais, CPF/cartão/documento (virando hash) e evidências que você anexar: áudio, imagem, PDF e documentos. Quantidade livre; cada arquivo até 25 MB.",
    "Só o que você anexar na tela de sinalização vai para a validação Guatá. O restante do WhatsApp não é copiado.",
  ] },
  { id: "shield-cpf", category: "Guatá Shield", title: "CPF digitado no WhatsApp é identificado?", paragraphs: [
    "Sim, se estiver escrito na mensagem (com ou sem pontuação) e o Shield estiver ativo. O sistema valida o CPF, gera o hash e compara com a lista. Cartão digitado também.",
    "Com o Shield ativo e sem atendente humano na conversa, fotos de documento (RG, CNH, passaporte) podem ser lidas por OCR só na sua agência para cruzar hashes. A imagem não sobe sozinha para a validação Guatá — só se você anexar na sinalização.",
  ] },
  { id: "shield-meta", category: "Guatá Shield", title: "Shield tem a ver com a fatura da Meta?", paragraphs: [
    "Não. Shield, pausa do bot e contador estimado do painel são controles da plataforma. A cobrança de mensagens WhatsApp continua sendo da Meta, conforme as regras oficiais.",
  ] },
];

const CATEGORY_BADGE: Record<string, string> = {
  Custos: "border-transparent bg-accent/15 text-[oklch(0.45_0.14_50)]",
  Meta: "border-transparent bg-primary/12 text-primary",
  Coexistência: "border-transparent bg-[oklch(0.94_0.04_255)] text-[oklch(0.42_0.14_255)]",
  Atendimento: "border-transparent bg-[oklch(0.94_0.05_160)] text-[oklch(0.4_0.1_160)]",
  Painel: "border-transparent bg-secondary text-secondary-foreground",
  Instagram: "border-transparent bg-[oklch(0.94_0.05_330)] text-[oklch(0.45_0.14_330)]",
  "Guatá Shield": "border-transparent bg-destructive/10 text-destructive",
};

function categoryBadgeClass(category: string) {
  return CATEGORY_BADGE[category] ?? "border-transparent bg-muted text-muted-foreground";
}

function MetaAjudaPage() {
  const statusFn = useServerFn(fetchMetaAjudaStatus);
  const { data, isLoading, isError } = useQuery({ queryKey: ["meta-ajuda-status"], queryFn: () => statusFn(), refetchInterval: 60_000 });
  const nextDate = data?.nextPanelPeriodAt;
  const days = nextDate ? Math.max(0, Math.ceil((new Date(nextDate).getTime() - Date.now()) / 86400000)) : null;
  const botPaused = Boolean(data?.botPaused);
  const statusLabel = isError
    ? "Status indisponível"
    : isLoading
      ? "Carregando…"
      : botPaused
        ? "Pausado · só humano"
        : "Bot ativo";
  const statusClass = isError
    ? "border-transparent bg-muted text-muted-foreground"
    : isLoading
      ? "border-transparent bg-secondary text-secondary-foreground"
      : botPaused
        ? "border-transparent bg-accent text-accent-foreground"
        : "border-transparent bg-primary text-primary-foreground";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-primary">Meta / Ajuda</h1>
        <p className="text-muted-foreground">Cobrança, coexistência e atendimento da agência.</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-sm text-muted-foreground">Envios do painel neste mês</p>
          {isLoading ? (
            <Skeleton className="h-8 w-20" />
          ) : (
            <p className="text-2xl font-semibold text-primary">
              {isError ? "Indisponível" : (data?.serviceCount ?? 0)}
            </p>
          )}
          <p className="text-xs text-muted-foreground">Estimativa, não saldo ou fatura da Meta.</p>
        </div>
        <div className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-sm">
          <p className="text-sm text-muted-foreground">Próximo ciclo do contador</p>
          <p className="font-semibold">
            {nextDate
              ? new Date(nextDate).toLocaleDateString("pt-BR", { timeZone: "America/Cuiaba" })
              : "—"}
          </p>
          <p className="text-xs text-muted-foreground">
            00h em MS{days !== null ? ` · faltam ${days} dias` : ""}. Na Meta, vale o fuso da conta.
          </p>
        </div>
        <div className="space-y-2 rounded-xl border border-accent/25 bg-accent/5 p-4">
          <p className="text-sm text-muted-foreground">Atendimento automático</p>
          <Badge className={statusClass}>{statusLabel}</Badge>
          <p className="text-xs text-muted-foreground">Pausa global só termina quando você reativar.</p>
          <Link to="/conversas" className="text-sm font-medium text-primary underline">
            Abrir Conversas
          </Link>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
          <HelpCircle className="size-5 text-primary" /> Dúvidas do dia a dia
        </h2>
        <Accordion type="multiple" className="rounded-xl border bg-card px-4 shadow-sm">
          {HELP.map((item) => (
            <AccordionItem key={item.id} value={item.id}>
              <AccordionTrigger className="gap-3 text-left hover:no-underline">
                <span className="flex flex-wrap items-center gap-2">
                  {item.title}
                  <Badge className={`font-normal ${categoryBadgeClass(item.category)}`}>
                    {item.category}
                  </Badge>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-3 text-muted-foreground leading-relaxed">
                {item.paragraphs.map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
      <footer className="flex flex-wrap gap-4 border-t pt-4 text-sm">
        <a
          href={META_PRICING}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-primary underline"
        >
          Regras oficiais de cobrança <ExternalLink className="size-3.5" />
        </a>
        <a
          href={META_COEXIST}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-primary underline"
        >
          Coexistência oficial <ExternalLink className="size-3.5" />
        </a>
        <a
          href="https://business.facebook.com/latest/billing_hub/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-primary underline"
        >
          Faturamento na Meta <ExternalLink className="size-3.5" />
        </a>
      </footer>
    </div>
  );
}
