import type { InvitationGuide, SiteSettings } from "./types";

export const guideCopyFields = [
  { key: "homeMenuLabel", label: "Menu: site dos noivos", initial: "Site dos noivos" },
  { key: "attireMenuLabel", label: "Menu: traje", initial: "Traje" },
  { key: "rulesMenuLabel", label: "Menu: orientações", initial: "Orientações" },
  { key: "directionsMenuLabel", label: "Menu: como chegar", initial: "Como chegar" },
  { key: "greeting", label: "Saudação ao convidado", initial: "Para {convidado}, com carinho." },
  { key: "title", label: "Título da área de informações", initial: "O nosso dia." },
  { key: "dateNote", label: "Mensagem junto à data e horário", initial: "Às {horario} · Após a cerimônia, vamos celebrar!" },
  { key: "photoCaption", label: "Legenda da foto da igreja", initial: "É aqui que começa o nosso sim." },
  { key: "journeyTitle", label: "Título dos locais e rotas", initial: "Da cerimônia à festa" },
  { key: "journeyDescription", label: "Descrição dos locais e rotas", initial: "Dois lugares, um dia para guardar. Escolha o destino para ver a rota." },
  { key: "ceremonyLabel", label: "Nome da etapa de cerimônia", initial: "Cerimônia" },
  { key: "receptionLabel", label: "Nome da etapa de recepção", initial: "Recepção" },
  { key: "receptionTimeLabel", label: "Texto do horário da recepção", initial: "Após a cerimônia" },
  { key: "mapCeremonyLabel", label: "Instrução do mapa da cerimônia", initial: "Como chegar à cerimônia" },
  { key: "mapReceptionLabel", label: "Instrução do mapa da recepção", initial: "Como chegar à recepção" },
  { key: "googleMapsLabel", label: "Texto do link Google Maps", initial: "Google Maps" },
  { key: "wazeLabel", label: "Texto do link Waze", initial: "Waze" },
  { key: "attireLabel", label: "Chamada acima do traje", initial: "O que vestir" },
  { key: "rulesDescription", label: "Introdução das orientações", initial: "" },
  { key: "signature", label: "Assinatura final", initial: "Com carinho, {casal}" },
  { key: "attendingTitle", label: "Título para presença confirmada", initial: "Sua presença está confirmada" },
  { key: "declinedTitle", label: "Título para resposta de ausência", initial: "Sua resposta foi registrada" },
  { key: "attendingMessage", label: "Mensagem para presença confirmada", initial: "{convidado}{acompanhantes}. Esperamos por você!" },
  { key: "declinedMessage", label: "Mensagem para resposta de ausência", initial: "Agradecemos por avisar. Sentiremos sua falta." },
  { key: "changeResponseLabel", label: "Texto do botão de alterar resposta", initial: "Alterar resposta" },
] as const;
export type GuideCopyKey = typeof guideCopyFields[number]["key"];
export const defaultGuideCopy = Object.fromEntries(guideCopyFields.map((field) => [field.key, field.initial])) as Record<GuideCopyKey, string>;
export const guideSections = [
  { id: "HEADING", label: "Apresentação e data" }, { id: "PHOTO", label: "Foto e legenda" },
  { id: "DIRECTIONS", label: "Locais e mapas" }, { id: "NOTES", label: "Traje e orientações" },
  { id: "RESPONSE", label: "Resumo da confirmação" }, { id: "SIGNATURE", label: "Assinatura" },
] as const;

export const defaultInvitationGuide: InvitationGuide = {
  attireTitle: "Esporte fino",
  attireDescription: "Elegância com conforto para acompanhar a cerimônia e aproveitar a festa.",
  attireNote: "Prefira tons suaves. Branco e off-white ficam reservados aos noivos.",
  rulesTitle: "Antes de sair de casa",
  rules: [{"title": "Com quanto tempo de antecedência chegar?", "description": "Chegue com 30 minutos de antecedência para se acomodar com tranquilidade antes da cerimônia."}, {"title": "E durante a cerimônia?", "description": "Mantenha o celular no silencioso para aproveitar esse momento com a gente."}],
};

export function invitationGuide(settings: Pick<SiteSettings, "invitationGuide"> | null) {
  const saved = settings?.invitationGuide ?? defaultInvitationGuide;
  const order = saved.sections ?? guideSections.map(({ id }) => ({ id, visible: true }));
  return {
    ...saved,
    copy: { ...defaultGuideCopy, ...saved.copy },
    sections: order,
    openFirstRule: saved.openFirstRule ?? true,
    attireFirst: saved.attireFirst ?? true,
  };
}

export function guideText(template: string, values: Record<string, string>): string {
  return template.replace(/\{(convidado|casal|horario|acompanhantes)\}/g, (token, key: string) => values[key] ?? token);
}

export function guideLink(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : null;
  } catch { return null; }
}

export function guideCopy(copy: Record<GuideCopyKey, string>, values: Record<string, string>): Record<GuideCopyKey, string> {
  return Object.fromEntries(guideCopyFields.map(({ key }) => [key, guideText(copy[key], values)])) as Record<GuideCopyKey, string>;
}
