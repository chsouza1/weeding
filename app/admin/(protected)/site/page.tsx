"use client";

import { adminApiFetch } from "@/lib/api";
import type { MediaUpload, SiteSettings } from "@/lib/types";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

const blankSettings: SiteSettings = {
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
};

export default function AdminSitePage() {
  const [form, setForm] = useState<SiteSettings>(blankSettings);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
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

  async function uploadHero(file: File) {
    setUploading(true);
    setError("");
    try {
      const data = new FormData();
      data.append("file", file);
      const media = await adminApiFetch<MediaUpload>("admin/media/images", {
        method: "POST",
        body: data,
      });
      setForm((current) => ({ ...current, heroImageUrl: media.url }));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível enviar a imagem.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await adminApiFetch<SiteSettings>("admin/site-settings", {
        method: "PUT",
        body: JSON.stringify({
          brideName: form.brideName,
          groomName: form.groomName,
          eventDate: form.eventDate,
          eventTime: form.eventTime.slice(0, 5),
          ceremonyLocation: form.ceremonyLocation,
          receptionLocation: form.receptionLocation,
          welcomeMessage: form.welcomeMessage || null,
          coupleStory: form.coupleStory || null,
          notices: form.notices || null,
          heroImageUrl: form.heroImageUrl || null,
        }),
      });
      setForm(result);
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
          <label className="admin-field admin-field--wide">
            Imagem principal
            {form.heroImageUrl ? (
              <span className="upload-preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.heroImageUrl} alt="Prévia da capa" />
                <button
                  type="button"
                  aria-label="Remover imagem"
                  onClick={() => setForm({ ...form, heroImageUrl: null })}
                >
                  <X size={16} />
                </button>
              </span>
            ) : (
              <span className="upload-zone">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadHero(file);
                  }}
                />
                {uploading ? <LoaderCircle className="spin" /> : <ImagePlus />}
                <strong>
                  {uploading ? "Enviando para o Cloudinary..." : "Escolher imagem de capa"}
                </strong>
                <span>Use uma fotografia horizontal e com boa resolução.</span>
              </span>
            )}
            <small>
              Sem uma imagem cadastrada, o site usa a fotografia editorial padrão.
            </small>
          </label>
        </div>
        <div className="admin-form-actions">
          <button className="button" type="submit" disabled={saving || uploading}>
            {saving && <LoaderCircle className="spin" />}
            {saving ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </>
  );
}
