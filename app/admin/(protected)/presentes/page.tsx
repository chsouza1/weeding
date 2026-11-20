"use client";

import { partnerStoreDetails, partnerStores } from "@/lib/partner-stores";
import { allowedMediaUrl } from "@/lib/media-url";
import { adminApiFetch } from "@/lib/api";
import { type PrepareResponse, compressPhoto, declaration, sendToStorage } from "@/lib/direct-upload";
import { formatCurrency, formatPriceInput, parsePriceInput } from "@/lib/format";
import { useEventSettings } from "@/components/site/EventProvider";
import { GiftPaymentDetails } from "@/components/site/GiftPaymentDetails";
import { defaultGiftPricing, quoteGiftPrice } from "@/lib/gift-pricing";
import type { Gift, MediaUpload, PartnerStore } from "@/lib/types";
import {
  Gift as GiftIcon,
  ImagePlus,
  Link2,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

type GiftForm = {
  version?: number;
  id?: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  imagePublicId: string;
  active: boolean;
  manuallyGifted: boolean;
  displayOrder: string;
  category: "TRADICIONAL" | "DIVERTIDO";
  quantity: string;
  receiptType: "PIX" | "LOJA_EXTERNA";
  externalUrl: string;
  partnerStore: PartnerStore;
};

type ImageInputMode = "upload" | "url";

const emptyForm: GiftForm = {
  name: "",
  description: "",
  price: "",
  imageUrl: "",
  imagePublicId: "",
  active: true,
  manuallyGifted: false,
  displayOrder: "0",
  category: "TRADICIONAL",
  quantity: "1",
  receiptType: "PIX",
  externalUrl: "",
  partnerStore: "MAGAZINE_LUIZA",
};

const toForm = (gift: Gift): GiftForm => ({
  id: gift.id,
  version: gift.version,
  name: gift.name,
  description: gift.description ?? "",
  price: gift.price == null ? "" : formatPriceInput(gift.price),
  imageUrl: gift.imageUrl ?? "",
  imagePublicId: gift.imagePublicId ?? "",
  active: gift.active,
  manuallyGifted: gift.manuallyGifted ?? false,
  displayOrder: String(gift.displayOrder),
  category: gift.category ?? "TRADICIONAL",
  quantity: String(gift.quantity ?? 1),
  receiptType: gift.receiptType ?? "PIX",
  externalUrl: gift.externalUrl ?? "",
  partnerStore: gift.partnerStore ?? "MAGAZINE_LUIZA",
});

export default function AdminGiftsPage() {
  const { settings } = useEventSettings();
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [form, setForm] = useState<GiftForm | null>(null);
  const [imageInputMode, setImageInputMode] =
    useState<ImageInputMode>("upload");
  const [originalImagePublicId, setOriginalImagePublicId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const pricePreview = (() => {
    if (!form || form.receiptType === "LOJA_EXTERNA") return null;
    try {
      const base = parsePriceInput(form.price);
      return base === null ? null : quoteGiftPrice(base, settings?.giftPricing ?? defaultGiftPricing);
    } catch { return null; }
  })();

  async function loadGifts() {
    setLoading(true);
    try {
      setGifts(await adminApiFetch<Gift[]>("admin/gifts"));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível carregar os presentes.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    adminApiFetch<Gift[]>("admin/gifts")
      .then(setGifts)
      .catch((reason) =>
        setError(
          reason instanceof Error
            ? reason.message
            : "Não foi possível carregar os presentes.",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  function openCreate() {
    setForm({ ...emptyForm, displayOrder: String(gifts.length + 1) });
    setImageInputMode("upload");
    setOriginalImagePublicId("");
    setError("");
    setSuccess("");
  }

  function openEdit(gift: Gift) {
    setForm(toForm(gift));
    setImageInputMode(
      gift.imageUrl && !gift.imagePublicId ? "url" : "upload",
    );
    setOriginalImagePublicId(gift.imagePublicId ?? "");
    setError("");
    setSuccess("");
  }

  function chooseImageInputMode(mode: ImageInputMode) {
    if (!form || mode === imageInputMode) return;

    const unusedUploadPublicId = form.imagePublicId;
    setImageInputMode(mode);
    setForm({ ...form, imageUrl: "", imagePublicId: "" });

    if (
      unusedUploadPublicId &&
      unusedUploadPublicId !== originalImagePublicId
    ) {
      void adminApiFetch<void>(
        `admin/media/images?publicId=${encodeURIComponent(unusedUploadPublicId)}`,
        { method: "DELETE" },
      ).catch(() => setError("Não foi possível agendar a limpeza. O arquivo ficará para a rotina de uploads órfãos."));
    }
  }

  async function uploadImage(file: File) {
    if (!form) return;
    setUploading(true);
    setError("");
    try {
      const image = await compressPhoto(file, { maxEdge: 2400, quality: 0.86, maxSourceBytes: 40 * 1024 * 1024 });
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
      setForm((current) =>
        current
          ? {
              ...current,
              imageUrl: media.url,
              imagePublicId: media.publicId,
            }
          : current,
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível enviar a foto. Tente novamente.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const price = parsePriceInput(form.price);
      if (form.receiptType === "PIX" && price === null) throw new Error("Informe o valor do presente.");
      if (!allowedMediaUrl(form.imageUrl.trim(), window.location.origin)) throw new Error("Use uma imagem deste site ou do Cloudflare R2, ou envie o arquivo.");
      const body = {
        version: form.version,
        name: form.name,
        description: form.description || null,
        price,
        imageUrl: form.imageUrl || null,
        imagePublicId: form.imagePublicId || null,
        active: form.active,
        manuallyGifted: form.manuallyGifted,
        displayOrder: Number(form.displayOrder),
        category: form.category,
        quantity: Number(form.quantity),
        receiptType: form.receiptType,
        externalUrl: form.receiptType === "LOJA_EXTERNA" ? form.externalUrl : null,
        partnerStore: form.receiptType === "LOJA_EXTERNA" ? form.partnerStore : null,
      };
      await adminApiFetch<Gift>(
        form.id ? `admin/gifts/${form.id}` : "admin/gifts",
        {
          method: form.id ? "PUT" : "POST",
          body: JSON.stringify(body),
        },
      );

      setSuccess(form.id ? "Presente atualizado." : "Presente adicionado.");
      setForm(null);
      await loadGifts();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível salvar o presente.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeGift(gift: Gift) {
    if (deletingId) return;
    if (
      !window.confirm(
        `Excluir “${gift.name}” definitivamente? Esta ação não pode ser desfeita. Se houver cobranças vinculadas, a exclusão será bloqueada para preservar o histórico.`,
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    setDeletingId(gift.id);
    try {
      await adminApiFetch<void>(`admin/gifts/${gift.id}`, {
        method: "DELETE",
      });
      setGifts((current) => current.filter((item) => item.id !== gift.id));
      setSuccess("Presente excluído definitivamente. A limpeza de imagens armazenadas será processada em segundo plano.");
      await loadGifts();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Não foi possível excluir o presente.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (loading && !gifts.length) {
    return <div className="admin-loading"><LoaderCircle className="spin" /></div>;
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p>Catálogo</p>
          <h1>Lista de presentes</h1>
          <span>Cadastre presentes simbólicos por Pix ou cartão, ou compartilhe suas listas da Havan e do Magalu.</span>
        </div>
        {!form && (
          <button type="button" className="button" onClick={openCreate}>
            <Plus size={16} /> Adicionar presente
          </button>
        )}
      </div>

      {error && <div className="admin-alert" role="alert">{error}</div>}
      {success && <div className="admin-alert admin-alert--success">{success}</div>}

      {form ? (
        <form className="admin-form-panel" onSubmit={save}>
          <div className="admin-panel-header admin-form-panel-header">
            <h2>{form.id ? "Editar presente" : "Novo presente"}</h2>
            <button type="button" onClick={() => setForm(null)}>Fechar</button>
          </div>
          <div className="admin-form-grid">
            <label className="admin-field admin-field--wide">
              Nome do presente
              <input
                required
                maxLength={160}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Ex.: A geladeira dos sonhos"
              />
            </label>
            <label className="admin-field admin-field--wide">
              Descrição
              <textarea
                maxLength={4000}
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Conte de forma leve o que este presente representa."
              />
              <small>
                Formatação: *itálico*, **negrito**, ~~riscado~~, `destaque`,
                listas com - item e quebras de linha.
              </small>
            </label>
            <div className="admin-field">
              <label htmlFor="gift-price">{form.receiptType === "LOJA_EXTERNA" ? "Valor de referência (opcional)" : "Valor base"}</label>
              <input
                id="gift-price"
                aria-describedby="gift-price-hint"
                required={form.receiptType === "PIX"}
                type="text"
                inputMode="decimal"
                maxLength={32}
                value={form.price}
                onChange={(event) =>
                  setForm({ ...form, price: event.target.value })
                }
                placeholder="Ex.: 5.000,90"
              />
              <small id="gift-price-hint">Aceita 5.000 ou 5.000,90.
                {form.receiptType === "PIX" && " Informe o valor sem acrescentar taxas. O preço do site é calculado automaticamente."}
                {form.receiptType === "LOJA_EXTERNA" && " O valor é opcional: o convidado consulta a lista e finaliza a compra diretamente na loja."}
              </small>
              {pricePreview && <div className="admin-price-preview">
                <small>Preço no site: <strong>{formatCurrency(pricePreview.cardPrice)}</strong></small>
                <GiftPaymentDetails pricing={pricePreview} />
              </div>}
            </div>
            <label className="admin-field">
              Ordem de exibição
              <input
                required
                type="number"
                min="0"
                max="100000"
                value={form.displayOrder}
                onChange={(event) =>
                  setForm({ ...form, displayOrder: event.target.value })
                }
              />
            </label>
            <label className="admin-field">
              Categoria
              <select
                value={form.category}
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value as GiftForm["category"],
                  })
                }
              >
                <option value="TRADICIONAL">Lista de presentes</option>
                <option value="DIVERTIDO">Presentes divertidos</option>
              </select>
            </label>
            <label className="admin-field">
              {form.receiptType === "LOJA_EXTERNA" ? "Quantidade cadastrada" : "Quantidade de contribuições"}
              <input
                required
                type="number"
                min="1"
                max="100000"
                value={form.quantity}
                onChange={(event) =>
                  setForm({ ...form, quantity: event.target.value })
                }
              />
              {form.receiptType === "PIX" && <small>Cada quantidade permite uma contribuição neste valor. Não representa entrega de um produto físico.</small>}
              {form.id && (
                <small>
                  {gifts.find((gift) => gift.id === form.id)?.giftedQuantity ?? 0}
                  {" "}já presenteado(s)
                </small>
              )}
            </label>
            <label className="admin-field">
              Forma de recebimento
              <select value={form.receiptType} onChange={(event) => setForm({ ...form, receiptType: event.target.value as GiftForm["receiptType"] })}>
                <option value="PIX">Pagamento pelo site (Pix ou cartão)</option>
                <option value="LOJA_EXTERNA">Lista em loja externa</option>
              </select>
            </label>
            {form.receiptType === "LOJA_EXTERNA" && <>
              <label className="admin-field">
                Loja parceira
                <select value={form.partnerStore} onChange={(event) => setForm({ ...form, partnerStore: event.target.value as GiftForm["partnerStore"] })}>
                  {partnerStores.map((store) => <option key={store.value} value={store.value}>{store.label}</option>)}
                </select>
              </label>
              <label className="admin-field admin-field--wide">
                Link da lista externa
                <input required type="url" pattern="https://.*" maxLength={1000} value={form.externalUrl} onChange={(event) => setForm({ ...form, externalUrl: event.target.value })} placeholder="https://..." />
                <small>Cole o link de compartilhamento da lista de casamento de vocês na Havan ou no Magalu. As compras são acompanhadas na própria loja.</small>
              </label>
            </>}
            <div className="admin-field admin-field--wide">
              <span>Fotografia</span>
              <div className="image-input-modes" role="group" aria-label="Forma de adicionar a fotografia">
                <button
                  type="button"
                  className={imageInputMode === "upload" ? "is-selected" : ""}
                  aria-pressed={imageInputMode === "upload"}
                  onClick={() => chooseImageInputMode("upload")}
                >
                  <ImagePlus size={16} /> Enviar arquivo
                </button>
                <button
                  type="button"
                  className={imageInputMode === "url" ? "is-selected" : ""}
                  aria-pressed={imageInputMode === "url"}
                  onClick={() => chooseImageInputMode("url")}
                >
                  <Link2 size={16} /> Usar link
                </button>
              </div>

              {imageInputMode === "url" && (
                <label className="image-url-field">
                  Link direto da imagem
                  <input
                    type="url"
                    pattern="https://.*"
                    maxLength={1000}
                    value={form.imageUrl}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        imageUrl: event.target.value,
                        imagePublicId: "",
                      })
                    }
                    placeholder="https://seu-bucket.r2.cloudflarestorage.com/..."
                  />
                  <small>Use um endereço deste site ou do Cloudflare R2. Para outros domínios, envie o arquivo.</small>
                </label>
              )}

              {form.imageUrl ? (
                <span className="upload-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.imageUrl} alt="Prévia do presente" />
                  <button
                    type="button"
                    aria-label="Remover imagem"
                    onClick={() => {
                      const unused = form.imagePublicId;
                      setForm({ ...form, imageUrl: "", imagePublicId: "" });
                      if (unused && unused !== originalImagePublicId) {
                        void adminApiFetch<void>(
                          `admin/media/images?publicId=${encodeURIComponent(unused)}`,
                          { method: "DELETE" },
                        ).catch(() => setError("Não foi possível agendar a limpeza. O arquivo ficará para a rotina de uploads órfãos."));
                      }
                    }}
                  >
                    <X size={16} />
                  </button>
                </span>
              ) : imageInputMode === "upload" ? (
                <label className="upload-zone">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void uploadImage(file);
                    }}
                  />
                  {uploading ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    <ImagePlus />
                  )}
                  <strong>
                    {uploading ? "Enviando a foto..." : "Escolher imagem"}
                  </strong>
                  <span>JPG, PNG ou WebP. Fotos de até 20 MB.</span>
                </label>
              ) : null}
            </div>
            <div className="admin-field admin-field--wide">
              <label>
                <input type="checkbox" className="admin-checkbox" checked={form.manuallyGifted}
                  aria-describedby="manual-gifted-help"
                  onChange={(event) => setForm({ ...form, manuallyGifted: event.target.checked })} />
                Já presenteado
              </label>
              <small id="manual-gifted-help">Marca o item inteiro, mesmo que ainda haja contribuições disponíveis. Continua visível no site, mas sem permitir novas escolhas. Não registra nem cancela pagamentos. Desmarque para disponibilizar novamente, se houver saldo de unidades.</small>
            </div>
            <label className="admin-field admin-field--wide">
              <span>
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) =>
                    setForm({ ...form, active: event.target.checked })
                  }
                  className="admin-checkbox"
                />
                Exibir este presente no site
              </span>
            </label>
          </div>
          <div className="admin-form-actions">
            <button className="button" type="submit" disabled={saving || uploading}>
              {saving && <LoaderCircle className="spin" />}
              {saving ? "Salvando..." : "Salvar presente"}
            </button>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => setForm(null)}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <section className="admin-panel">
          <div className="admin-panel-header">
            <h2>{gifts.length} itens cadastrados</h2>
          </div>
          {gifts.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Presente</th>
                    <th>Valor base</th>
                    <th>Ordem</th>
                    <th>Categoria</th>
                    <th>Estoque</th>
                    <th>Recebimento</th>
                    <th>Visibilidade</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {gifts.map((gift) => (
                    <tr key={gift.id}>
                      <td>
                        <div className="gift-admin-name">
                          <span className="gift-admin-thumb">
                            {gift.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={gift.imageUrl} alt="" />
                            ) : (
                              <GiftIcon />
                            )}
                          </span>
                          <span>
                            <strong>{gift.name}</strong>
                            <small>{gift.description || "Sem descrição"}</small>
                          </span>
                        </div>
                      </td>
                      <td>{gift.receiptType === "LOJA_EXTERNA" ? "Consultar preço na loja" : formatCurrency(Number(gift.price))}</td>
                      <td>{gift.displayOrder}</td>
                      <td>
                        {gift.category === "DIVERTIDO"
                          ? "Divertido"
                          : "Lista de presentes"}
                      </td>
                      <td>
                        {gift.remainingQuantity ?? gift.quantity ?? 1} de{" "}
                        {gift.quantity ?? 1}
                      </td>
                      <td>{gift.receiptType === "LOJA_EXTERNA" ? partnerStoreDetails(gift.partnerStore).label : "PIX"}</td>
                      <td>
                        <span
                          className={`status-pill status-pill--${gift.active ? "paid" : "pending"}`}
                        >
                          {gift.manuallyGifted
                            ? "Já presenteado"
                            : gift.soldOut ?? gift.gifted
                            ? "Esgotado"
                            : gift.active
                              ? "Ativo"
                              : "Oculto"}
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Editar ${gift.name}`}
                            onClick={() => openEdit(gift)}
                          >
                            <Pencil />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Excluir ${gift.name}`}
                            disabled={deletingId !== null}
                            onClick={() => void removeGift(gift)}
                          >
                            {deletingId === gift.id ? <LoaderCircle className="spin" /> : <Trash2 />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <GiftIcon />
              <h3>Comecem a montar a lista.</h3>
              <p>Os presentes cadastrados aparecem automaticamente no site.</p>
            </div>
          )}
        </section>
      )}
    </>
  );
}
