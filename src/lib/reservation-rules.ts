/**
 * Regra de fechamento/reserva da agência (módulo puro).
 * Campos que a agência pede para emitir, nacional e internacional,
 * e a regra de revisão humana para embarque próximo.
 */

export const RESERVATION_PASSENGER_FIELDS = [
  "Nome completo igual consta no documento com foto que vai utilizar para embarcar/check-in",
  "CPF",
  "Data de nascimento",
  "E-mail",
] as const;

export const INTERNATIONAL_PASSENGER_FIELDS = [
  "Nome completo, exatamente como consta no passaporte que será utilizado para embarque",
  "Número do passaporte",
  "Data de nascimento",
  "Data de validade (vencimento) do passaporte",
  "Se possível, uma foto do passaporte para conferirmos e confirmarmos todas as informações antes da emissão",
  "E-mail",
] as const;

/** Embarque em menos de 7 dias exige foto do documento e revisão do consultor antes de emitir. */
export const EMISSION_REVIEW_DAYS = 7;

export function daysUntil(departure: Date, now: Date = new Date()): number {
  const ms = departure.getTime() - now.getTime();
  return Math.floor(ms / 86_400_000);
}

export function emissionNeedsReview(departure: Date | null, now: Date = new Date()): boolean {
  if (!departure || Number.isNaN(departure.getTime())) return false;
  return daysUntil(departure, now) < EMISSION_REVIEW_DAYS;
}

/** Mensagem padrão para pedir os dados da reserva ao cliente. */
export function reservationDataRequest(passengers = 1, international = false): string {
  const intro =
    passengers > 1
      ? `Para fazer as reservas vou precisar destas informações de cada um dos ${passengers} passageiros:`
      : "Para fazer as reservas vou precisar destas informações:";
  const fields = international ? INTERNATIONAL_PASSENGER_FIELDS : RESERVATION_PASSENGER_FIELDS;
  return [
    intro,
    "",
    ...fields.map((f) => (international ? `- ${f}:` : `${f}:`)),
  ].join("\n");
}

export function reservationPromptRules(agencyName: string): string {
  return (
    "\n## FECHAMENTO E DADOS PARA RESERVA\n" +
    "- Quando o cliente escolher uma opção e quiser fechar, peça de cada passageiro:\n" +
    "  • Viagem nacional: " +
    RESERVATION_PASSENGER_FIELDS.join("; ") +
    ".\n" +
    "  • Viagem internacional: " +
    INTERNATIONAL_PASSENGER_FIELDS.join("; ") +
    ".\n" +
    `- Telefone de contato na emissão é sempre o da ${agencyName}, para a agência receber avisos de alteração/cancelamento e avisar o cliente.\n` +
    "- Nunca peça número de cartão ou senha no chat e não fale de forma de pagamento: isso é com o consultor.\n" +
    "- Não prometa voucher antes do pagamento e da emissão. Depois de emitido, o consultor envia o voucher aqui pelo WhatsApp.\n" +
    "\n## EMBARQUE PRÓXIMO OU SINAIS ATÍPICOS (revisão antes da emissão)\n" +
    `- Se o embarque for em menos de ${EMISSION_REVIEW_DAYS} dias, OU comprador/passageiro/titular não batem, OU o cliente tem pressa incomum para fechar sem perguntar regras, peça também, com naturalidade, uma foto legível do documento com foto de cada passageiro (RG ou CNH frente e verso; passaporte se internacional) "para conferirmos as informações antes da emissão".\n` +
    "- Você NUNCA emite, NUNCA diz que suspeita de golpe/fraude e NUNCA acusa o cliente. Atenda normalmente e com cordialidade.\n" +
    `- Quando tiver os dados e as fotos (ou se o cliente se recusar a enviar), diga algo como: "Perfeito! Dados e documentos recebidos com sucesso. Como seu embarque é próximo, estou repassando a emissão para o nosso especialista validar os assentos com a intermediadora/companhia e concluir a sua reserva." e termine com [[VALIDACAO_EMISSAO]].\n`
  );
}
