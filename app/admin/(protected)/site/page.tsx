"use client";

import { useEventSettings } from "@/components/site/EventProvider";
import { guideCopyFields, guideLink, guideSections, invitationGuide } from "@/lib/invitation-guide";
import { allowedReceptionMapUrl } from "@/lib/event-settings";
import { defaultGiftPricing, quoteGiftPrice } from "@/lib/gift-pricing";
import { formatCurrency } from "@/lib/format";
import { adminApiFetch } from "@/lib/api";
import { MAX_PHOTO_BYTES, type PrepareResponse, compressPhoto, declaration, sendToStorage } from "@/lib/direct-upload";
import type { GiftDelivery, InvitationGuide, MediaUpload, SiteSettings } from "@/lib/types";
import { ArrowDown, ArrowUp, ImagePlus, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

type ImageField = "heroImageUrl" | "welcomeImageUrl" | "closingImageUrl";

const imageFields: { field: ImageField; label: string; choose: string; hint: string }[] = [
  { field: "heroImageUrl", label: "Imagem principal", choose: "Escolher imagem de capa", hint: "Sem imagem cadastrada, a capa mantém o fundo em papel e o monograma." },
  { field: "welcomeImageUrl", label: "Foto do recado dos noivos", choose: "Escolher foto do recado", hint: "Aparece junto ao recado dos noivos, abaixo da capa. Uma foto vertical funciona bem aqui." },
  { field: "closingImageUrl", label: "Foto do final do site", choose: "Escolher foto do final", hint: "Aparece no bloco “Esperamos você”, com um véu escuro para manter o texto legível." },
];

const blankSettings: SiteSettings = {
  version: 0,
  brideName: "",
  groomName: "",
  eventDate: "",
  eventTime: "00:00",
  ceremonyLocation: "",
  receptionLocation: "",
  welcomeMessage: null,
  coupleStory: null,
  notices: null,
  heroImageUrl: null,
  welcomeImageUrl: null,
  closingImageUrl: null,
};

export default function AdminSitePage() {
  const { updateSettings } = useEventSettings();
  const [form, setForm] = useState<SiteSettings>(blankSettings);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<ImageField | null>(null);
  const [pendingImageKeys, setPendingImageKeys] = useState<Partial<Record<ImageField, string>>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [infinitePayConfigured, setInfinitePayConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    adminApiFetch<{ infinitePayConfigured: boolean }>("admin/site-settings/payment-providers")
      .then((data) => setInfinitePayConfigured(data.infinitePayConfigured))
      .catch(() => setInfinitePayConfigured(null));
    adminApiFetch<SiteSettings>("admin/site-settings")
      .then((data) => {
        setForm(data);
        setReady(true);
      })
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar os textos.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  function discardPendingImage(field: ImageField) {
    const key = pendingImageKeys[field];
    if (!key) return;
    setPendingImageKeys((current) => ({ ...current, [field]: undefined }));
    void adminApiFetch<void>(`admin/media/images?publicId=${encodeURIComponent(key)}`, {
      method: "DELETE",
    }).catch(() => setError("Não foi possível agendar a limpeza. O arquivo ficará para a rotina de uploads órfãos."));
  }

  async function uploadImage(field: ImageField, file: File) {
    setUploading(field);
    setError("");
    try {
      const image = await compressPhoto(file, { maxEdge: 2400, quality: 0.86, maxSourceBytes: MAX_PHOTO_BYTES });
      const prepared = await adminApiFetch<PrepareResponse>("admin/media/uploads", {
        method: "POST",
        body: JSON.stringify({
          files: [declaration(image.file, image.width, image.height, "MEDIA")],
        }),
      });
      await sendToStorage(prepared.uploads, [image.file]);
      const media = await adminApiFetch<MediaUpload>("admin/media/uploads/complete", {
        method: "POST",
        body: JSON.stringify({ uploadIds: prepared.uploads.map((item) => item.id) }),
      });
      discardPendingImage(field);
      setPendingImageKeys((current) => ({ ...current, [field]: media.publicId }));
      setForm((current) => ({ ...current, [field]: media.url }));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível enviar a foto. Tente novamente.",
      );
    } finally {
      setUploading(null);
    }
  }

  const delivery: GiftDelivery = form.giftDelivery ?? {
    enabled: false,
    title: "Prefere escolher um presente por conta própria?",
    message: "Receberemos com carinho! Se desejar comprar em outra loja e enviar diretamente para nossa casa, utilize o endereço abaixo:",
    recipient: "",
    address: "",
  };
  function updateDelivery(change: Partial<GiftDelivery>) {
    setForm((current) => ({ ...current, giftDelivery: { ...delivery, ...change } }));
  }

  const guide = invitationGuide(form);
  const pricing = form.giftPricing ?? defaultGiftPricing;
  const pricingExample = quoteGiftPrice(420, pricing);
  function updateGuide(change: Partial<InvitationGuide>) {
    setForm((current) => ({ ...current, invitationGuide: { ...invitationGuide(current), ...change } }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!allowedReceptionMapUrl(form.receptionMapUrl?.trim() ?? "")) {
      setError("Informe um link HTTPS do Google Maps (www.google.com/maps/ ou maps.app.goo.gl/).");
      return;
    }
    if (guide.rules.some((rule) => rule.linkUrl && !guideLink(rule.linkUrl))) {
      setError("Informe links HTTPS válidos, sem usuário ou senha nas orientações.");
      return;
    }
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await adminApiFetch<SiteSettings>("admin/site-settings", {
        method: "PUT",
        body: JSON.stringify({
          version: form.version,
          brideName: form.brideName,
          groomName: form.groomName,
          eventDate: form.eventDate,
          eventTime: form.eventTime.slice(0, 5),
          ceremonyLocation: form.ceremonyLocation,
          receptionLocation: form.receptionLocation,
          receptionMapUrl: form.receptionMapUrl?.trim() ?? "",
          welcomeMessage: form.welcomeMessage || null,
          coupleStory: form.coupleStory || null,
          notices: form.notices || null,
          invitationGuide: guide,
          giftDelivery: form.giftDelivery ?? undefined,
          paymentProvider: "INFINITEPAY",
          giftPricing: { ...pricing, pixAtBase: true },
          heroImageUrl: form.heroImageUrl || null,
          welcomeImageUrl: form.welcomeImageUrl || null,
          closingImageUrl: form.closingImageUrl || null,
          contactEmail: form.contactEmail || null,
        }),
      });
      setPendingImageKeys({});
      setForm(result);
      updateSettings(result);
      setSuccess("Conteúdo atualizado. As mudanças já estão no site.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar o conteúdo.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="admin-loading"><LoaderCircle className="spin" /></div>;
  }

  if (!ready) {
    return (
      <>
        <div className="admin-page-heading">
          <div>
            <p>Personalização</p>
            <h1>Conteúdo do site</h1>
            <span>Atualize os dados do evento, as fotos e as informações e regras do convite.</span>
          </div>
        </div>
        {error && <div className="admin-alert" role="alert">{error}</div>}
      </>
    );
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Personalização</p>
          <h1>Conteúdo do site</h1>
          <span>Atualize os dados do evento, as fotos e as informações e regras do convite.</span>
        </div>
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {success && <div className="admin-alert admin-alert--success">{success}</div>}

      <form className="admin-form-panel" onSubmit={save}>
        <div className="admin-form-grid">
          <label className="admin-field admin-field--wide">
            Provedor dos pagamentos no site
            <input value="InfinitePay — Pix e cartão" readOnly />
            <small>A seleção vale para novos pagamentos. Cobranças anteriores continuam no provedor original.</small>
            {infinitePayConfigured === false && <small>Para habilitar a InfinitePay, configure INFINITEPAY_HANDLE, INFINITEPAY_API_KEY e INFINITEPAY_WEBHOOK_BASE_URL no servidor e ative o Checkout Integrado na conta InfinitePay.</small>}
            {infinitePayConfigured === null && <small>Não foi possível confirmar a configuração da InfinitePay. Recarregue esta página para verificar.</small>}
            <small>A InfinitePay é o provedor principal. Até o número de parcelas definido abaixo, as taxas ficam incluídas no preço. Os prazos de recebimento e descontos adicionais de cartão seguem a conta InfinitePay.</small>
          </label>
          <label className="admin-field">
            Taxa incluída no preço (%)
            <input type="number" required min="0" max="99" step="0.01" value={pricing.cardFeePercent}
              onChange={(event) => setForm({ ...form, giftPricing: { ...pricing, cardFeePercent: Math.min(99, Math.max(0, Number(event.target.value))) } })} />
            <small>9,67% corresponde à taxa de 6x informada por vocês.</small>
          </label>
          <label className="admin-field">
            Preço no Pix
            <input readOnly value="Igual ao valor base do presente" />
            <small>O desconto é calculado automaticamente para remover o acréscimo do cartão.</small>
          </label>
          <label className="admin-field">
            Parcelas sem juros
            <input type="number" required min="1" max="12" step="1" value={pricing.interestFreeInstallments}
              onChange={(event) => setForm({ ...form, giftPricing: { ...pricing, interestFreeInstallments: Math.min(12, Math.max(1, Math.round(Number(event.target.value)))) } })} />
            <small>A InfinitePay pode oferecer mais parcelas com acréscimo no checkout.</small>
          </label>
          <label className="admin-field">
            Cálculo do preço do cartão
            <select value={pricing.calculation} onChange={(event) => setForm({ ...form, giftPricing: { ...pricing, calculation: event.target.value as "MARKUP" | "COVER_FEE" } })}>
              <option value="MARKUP">Somar a porcentagem ao valor base</option>
              <option value="COVER_FEE">Compensar a taxa sobre o preço final</option>
            </select>
            <small>Exemplo com valor base de R$ 420,00: cartão {formatCurrency(pricingExample.cardPrice)}; Pix {formatCurrency(pricingExample.pixPrice)}. Os valores base dos presentes continuam preservados.</small>
          </label>
          <label className="admin-field">
            Nome da noiva
            <input
              required
              maxLength={100}
              value={form.brideName}
              onChange={(event) =>
                setForm({ ...form, brideName: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            Nome do noivo
            <input
              required
              maxLength={100}
              value={form.groomName}
              onChange={(event) =>
                setForm({ ...form, groomName: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            Data
            <input
              required
              type="date"
              value={form.eventDate}
              onChange={(event) =>
                setForm({ ...form, eventDate: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            Horário
            <input
              required
              type="time"
              value={form.eventTime.slice(0, 5)}
              onChange={(event) =>
                setForm({ ...form, eventTime: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            Local da cerimônia
            <input
              required
              maxLength={255}
              value={form.ceremonyLocation}
              onChange={(event) =>
                setForm({ ...form, ceremonyLocation: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            Local da recepção
            <input
              required
              maxLength={255}
              value={form.receptionLocation}
              onChange={(event) =>
                setForm({ ...form, receptionLocation: event.target.value })
              }
            />
          </label>
          <label className="admin-field">
            E-mail público de contato
            <input type="email" maxLength={254} value={form.contactEmail ?? ""} onChange={(event) => setForm({ ...form, contactEmail: event.target.value })} />
            <small>Exibido aos convidados na consulta do pagamento.</small>
          </label>
          <label className="admin-field admin-field--wide">
            Link da recepção no Google Maps
            <input type="url" maxLength={2000} value={form.receptionMapUrl ?? ""}
              onChange={(event) => setForm({ ...form, receptionMapUrl: event.target.value })}
              placeholder="https://www.google.com/maps/place/..." />
            <small>Usado na home e no convite. Sem link, buscamos o nome do local.</small>
          </label>
          <label className="admin-field admin-field--wide">
            Mensagem de boas-vindas
            <textarea
              maxLength={4000}
              value={form.welcomeMessage ?? ""}
              onChange={(event) =>
                setForm({ ...form, welcomeMessage: event.target.value })
              }
            />
          </label>
          <label className="admin-field admin-field--wide">
            História do casal
            <textarea
              maxLength={12000}
              value={form.coupleStory ?? ""}
              onChange={(event) =>
                setForm({ ...form, coupleStory: event.target.value })
              }
            />
          </label>
          <label className="admin-field admin-field--wide">
            Avisos aos convidados
            <textarea
              maxLength={4000}
              value={form.notices ?? ""}
              onChange={(event) =>
                setForm({ ...form, notices: event.target.value })
              }
            />
          </label>
          <fieldset className="admin-field--wide gift-delivery-editor">
            <legend>Entrega de presentes comprados por fora</legend>
            <p>Bloco opcional abaixo da lista de presentes. O nome e o endereço ficam visíveis aos visitantes quando esta opção está ativa.</p>
            <label className="guide-setting">
              <input type="checkbox" checked={delivery.enabled} onChange={(event) => updateDelivery({ enabled: event.target.checked })} />
              Mostrar endereço para entrega de presentes
            </label>
            <div className="admin-form-grid">
              <label className="admin-field admin-field--wide">
                Título da entrega de presentes
                <input required={!!form.giftDelivery} maxLength={160} value={delivery.title} onChange={(event) => updateDelivery({ title: event.target.value })} />
              </label>
              <label className="admin-field admin-field--wide">
                Mensagem da entrega de presentes
                <textarea required={!!form.giftDelivery} maxLength={2000} value={delivery.message} onChange={(event) => updateDelivery({ message: event.target.value })} />
              </label>
              <label className="admin-field">
                Destinatário dos presentes
                <input required={!!form.giftDelivery} maxLength={160} value={delivery.recipient} onChange={(event) => updateDelivery({ recipient: event.target.value })} autoComplete="off" />
              </label>
              <label className="admin-field admin-field--wide">
                Endereço para entrega dos presentes
                <textarea required={!!form.giftDelivery} maxLength={1000} value={delivery.address} onChange={(event) => updateDelivery({ address: event.target.value })} autoComplete="off" />
                <small>Inclua complemento e CEP quando necessário. Compras em outras lojas não são confirmadas automaticamente no painel.</small>
              </label>
            </div>
          </fieldset>
          <fieldset className="admin-field--wide invitation-guide-editor">
            <legend>Informações e regras do casamento</legend>
            <p>Edite os textos, a ordem e a visibilidade da área de informações do convite virtual. Os avisos da home continuam no campo “Avisos aos convidados”.</p>
            <fieldset className="guide-layout-editor">
              <legend>Blocos: mostrar, ocultar e ordenar</legend>
              {guide.sections.map((block, index) => <div className="guide-layout-row" key={block.id}>
                <label><input type="checkbox" checked={block.visible} onChange={(event) => updateGuide({ sections: guide.sections.map((item) => item.id === block.id ? { ...item, visible: event.target.checked } : item) })} /> {guideSections.find((item) => item.id === block.id)?.label}</label>
                <div className="admin-actions">
                  {[-1, 1].map((step) => <button key={step} className="icon-button" type="button" disabled={index + step < 0 || index + step >= guide.sections.length} aria-label={`${step < 0 ? "Subir" : "Descer"} bloco ${block.id}`} onClick={() => { const next = [...guide.sections]; [next[index], next[index + step]] = [next[index + step], next[index]]; updateGuide({ sections: next }); }}>{step < 0 ? <ArrowUp /> : <ArrowDown />}</button>)}
                </div>
              </div>)}
              <label className="guide-setting"><input type="checkbox" checked={guide.attireFirst} onChange={(event) => updateGuide({ attireFirst: event.target.checked })} /> Mostrar traje antes das orientações</label>
              <label className="guide-setting"><input type="checkbox" checked={guide.openFirstRule} onChange={(event) => updateGuide({ openFirstRule: event.target.checked })} /> Abrir a primeira orientação automaticamente</label>
            </fieldset>
            <details className="guide-copy-editor">
              <summary>Editar todos os textos, títulos e nomes do menu</summary>
              <p>Use {'{convidado}'}, {'{casal}'}, {'{horario}'} e {'{acompanhantes}'} para inserir os dados automaticamente. Deixe um texto vazio quando não quiser exibi-lo.</p>
              <div className="admin-form-grid">{guideCopyFields.map((field) => <label className="admin-field" key={field.key}>
                {field.label}
                <textarea maxLength={2000} value={guide.copy[field.key]} onChange={(event) => updateGuide({ copy: { ...guide.copy, [field.key]: event.target.value } })} />
              </label>)}</div>
            </details>
            <div className="admin-form-grid">
              <label className="admin-field admin-field--wide">
                Tipo de traje
                <input maxLength={160} value={guide.attireTitle} onChange={(event) => updateGuide({ attireTitle: event.target.value })} />
                <small>Deixe o título vazio para ocultar a seção de traje.</small>
              </label>
              <label className="admin-field admin-field--wide">
                Orientações sobre o traje
                <textarea maxLength={2000} value={guide.attireDescription} onChange={(event) => updateGuide({ attireDescription: event.target.value })} />
              </label>
              <label className="admin-field admin-field--wide">
                Observação sobre o traje
                <textarea maxLength={2000} value={guide.attireNote} onChange={(event) => updateGuide({ attireNote: event.target.value })} />
              </label>
              <label className="admin-field admin-field--wide">
                Título das orientações
                <input required maxLength={160} value={guide.rulesTitle} onChange={(event) => updateGuide({ rulesTitle: event.target.value })} />
              </label>
              {guide.rules.map((rule, index) => <fieldset className="admin-field--wide invitation-rule-editor" key={index}>
                <legend>Orientação {index + 1}</legend>
                <label className="admin-field">
                  Título da orientação {index + 1}
                  <input required maxLength={160} value={rule.title} onChange={(event) => updateGuide({ rules: guide.rules.map((item, i) => i === index ? { ...item, title: event.target.value } : item) })} />
                </label>
                <label className="admin-field">
                  Texto da orientação {index + 1}
                  <textarea required maxLength={2000} value={rule.description} onChange={(event) => updateGuide({ rules: guide.rules.map((item, i) => i === index ? { ...item, description: event.target.value } : item) })} />
                </label>
                <label className="admin-field">Link da orientação {index + 1} (opcional)
                  <input type="url" maxLength={2000} placeholder="https://..." value={rule.linkUrl ?? ""} onChange={(event) => updateGuide({ rules: guide.rules.map((item, i) => i === index ? { ...item, linkUrl: event.target.value } : item) })} />
                </label>
                <label className="admin-field">Texto do link da orientação {index + 1}
                  <input maxLength={160} value={rule.linkLabel ?? ""} onChange={(event) => updateGuide({ rules: guide.rules.map((item, i) => i === index ? { ...item, linkLabel: event.target.value } : item) })} />
                </label>
                <label className="guide-setting"><input type="checkbox" checked={rule.visible !== false} onChange={(event) => updateGuide({ rules: guide.rules.map((item, i) => i === index ? { ...item, visible: event.target.checked } : item) })} /> Exibir orientação {index + 1}</label>
                <div className="admin-actions">{[-1, 1].map((step) => <button className="button button--secondary" key={step} type="button" disabled={index + step < 0 || index + step >= guide.rules.length} aria-label={`${step < 0 ? "Subir" : "Descer"} orientação ${index + 1}`} onClick={() => { const next = [...guide.rules]; [next[index], next[index + step]] = [next[index + step], next[index]]; updateGuide({ rules: next }); }}>{step < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />} {step < 0 ? "Subir" : "Descer"}</button>)}</div>
                <button className="button button--secondary" type="button" onClick={() => updateGuide({ rules: guide.rules.filter((_, i) => i !== index) })} aria-label={`Remover orientação ${index + 1}`}><Trash2 size={16} /> Remover orientação</button>
              </fieldset>)}
            </div>
            <button className="button button--secondary" type="button" disabled={guide.rules.length >= 20} onClick={() => updateGuide({ rules: [...guide.rules, { title: "", description: "" }] })}><Plus size={16} /> Adicionar orientação</button>
            <p>Até 20 orientações. Remova todas para ocultar essa seção do convite. Clique em “Salvar alterações” para publicar os textos.</p>
          </fieldset>
          {imageFields.map(({ field, label, choose, hint }) => (
            <label className="admin-field admin-field--wide" key={field}>
              {label}
              {form[field] ? (
                <span className="upload-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form[field]} alt={`Prévia: ${label}`} />
                  <button
                    type="button"
                    aria-label={`Remover: ${label}`}
                    disabled={saving || uploading !== null}
                    onClick={() => {
                      discardPendingImage(field);
                      setForm((current) => ({ ...current, [field]: null }));
                    }}
                  >
                    <X size={16} />
                  </button>
                </span>
              ) : (
                <span className="upload-zone">
                  <input
                    type="file"
                    aria-label={label}
                    accept="image/jpeg,image/png,image/webp"
                    disabled={saving || uploading !== null}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadImage(field, file);
                    }}
                  />
                  {uploading === field ? <LoaderCircle className="spin" /> : <ImagePlus />}
                  <strong>{uploading === field ? "Enviando a foto..." : choose}</strong>
                  <span>JPG, PNG ou WEBP de até 20 MB. Aceita fotos horizontais ou verticais.</span>
                </span>
              )}
              <small>{hint} A foto é comprimida para até 2400 px.</small>
            </label>
          ))}
        </div>
        <div className="admin-form-actions">
          <button className="button" type="submit" disabled={saving || uploading !== null}>
            {saving && <LoaderCircle className="spin" />}
            {saving ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </>
  );
}
