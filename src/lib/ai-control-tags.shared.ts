/** Marcas de controle que o modelo coloca no fim da resposta (nunca vão para o cliente). */

export type AiControlTags = {
  body: string;
  offerHuman: boolean;
  emissionValidation: boolean;
  mediaDocId: string | undefined;
};

export function parseAiControlTags(raw: string): AiControlTags {
  const offerHuman = raw.includes("[[OFERTA_HUMANO]]");
  const emissionValidation = /\[\[VALIDACAO_EMISSAO\]\]/i.test(raw);
  const mediaTag = raw.match(/\[\[ENVIAR_MIDIA:([0-9a-f-]{36})\]\]/i);
  const pdfTag = raw.match(/\[\[ENVIAR_PDF:([0-9a-f-]{36})\]\]/i);
  const body = raw
    .replace(/\[\[OFERTA_HUMANO\]\]/g, "")
    .replace(/\[\[VALIDACAO_EMISSAO\]\]/gi, "")
    .replace(/\[\[ENVIAR_MIDIA:[0-9a-f-]{36}\]\]/gi, "")
    .replace(/\[\[ENVIAR_PDF:[0-9a-f-]{36}\]\]/gi, "")
    .trim();
  return {
    body,
    offerHuman,
    emissionValidation,
    mediaDocId: pdfTag?.[1] ?? mediaTag?.[1],
  };
}
