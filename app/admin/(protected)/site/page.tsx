"use client";

import { useEventSettings } from "@/components/site/EventProvider";
import { allowedReceptionMapUrl } from "@/lib/event-settings";
import { adminApiFetch } from "@/lib/api";
import { MAX_PHOTO_BYTES, type PrepareResponse, compressPhoto, declaration, sendToStorage } from "@/lib/direct-upload";
import type { MediaUpload, SiteSettings } from "@/lib/types";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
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

  useEffect(() => {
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

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!allowedReceptionMapUrl(form.receptionMapUrl?.trim() ?? "")) {
      setError("Informe um link HTTPS do Google Maps (www.google.com/maps/ ou maps.app.goo.gl/).");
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
            <span>Atualize nomes, data, locais, história e imagem de capa.</span>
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
          <span>Atualize nomes, data, locais, história e imagem de capa.</span>
        </div>
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {success && <div className="admin-alert admin-alert--success">{success}</div>}

      <form className="admin-form-panel" onSubmit={save}>
        <div className="admin-form-grid">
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
