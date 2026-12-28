import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// All API requests use local fixtures. This test never authenticates or writes to production.
const root = fileURLToPath(new URL("../", import.meta.url));
const output = new URL("../outputs/invitation-ui/", import.meta.url);
await mkdir(output, { recursive: true });
const reception = "Bostelmann Eventos – Unnamed Road, Mandirituba - PR, 83800-000";
const map = "https://www.google.com/maps/search/?api=1&query=Bostelmann%20Eventos%2C%20Unnamed%20Road%2C%20Mandirituba%20-%20PR%2C%2083800-000";
const settings = {
  paymentProvider: "ASAAS",
  giftPricing: { cardFeePercent: 0, pixDiscountPercent: 10, interestFreeInstallments: 6, calculation: "MARKUP" },
  version: 1, brideName: "Annelise", groomName: "Carlos", eventDate: "2027-04-10", eventTime: "16:00:00",
  ceremonyLocation: "Paróquia São Pedro em Rua Nicola Pellanda, nº 5000, Bairro Umbará, Curitiba-PR",
  receptionLocation: reception, receptionMapUrl: map,
  welcomeMessage: "Estamos muito felizes em celebrar este momento com você.",
  coupleStory: null, notices: null, heroImageUrl: null, welcomeImageUrl: null, closingImageUrl: null, contactEmail: null,
};
settings.giftDelivery = {
  enabled: true,
  title: "Prefere escolher um presente por conta própria?",
  message: "Receberemos com carinho! Se desejar comprar em outra loja e enviar diretamente para nossa casa, utilize o endereço abaixo:",
  recipient: "Annelise Hoffmann Goslar",
  address: "Rua Treze de Maio, 629\nLapa – PR",
};
const guests = ["FISICO", "VIRTUAL", "NAO_DEFINIDO"].map((invitationType, i) => ({
  id: `guest-${i}`, version: 0, name: ["Família Papel", "Família Online", "Sem classificação"][i],
  inviteCode: `TEST000${i}`, allowedCompanions: 1, confirmedCompanions: 0, rsvpStatus: "PENDENTE",
  phone: "+5541999999999", email: "teste@example.com", invitationType, whatsappStatus: "PENDENTE",
  members: [{ name: "Maria", category: "ADULTO" }, { name: "João", category: "CRIANCA" }], createdAt: "2026-11-01T12:00:00Z",
}));
const paged = (content) => ({ content, page: 0, size: 20, totalPages: 1, totalElements: content.length });
const event = { version: 0, slug: "annelise-e-carlos-2027", name: "Annelise e Carlos", eventDate: "2027-04-10", status: "OPEN", uploadsEnabled: true, approvedPhotos: 1, guests: 3 };
const photos = [{ id: "photo1", version: 0, imageUrl: "/images/paroquia-sao-pedro-umbara-hd.png", width: 1122, height: 1402, images: [], author: { id: "author", displayName: "Maria", avatarUrl: null }, likes: 1, comments: 0, status: "PENDING", createdAt: "2026-11-01T12:00:00Z", displayOrder: 0 }];
const transaction = { id: "payment", giftName: "Jantar", guestName: "Maria", guestEmail: "maria@example.com", guestMessage: "Felicidades aos noivos!", amount: 100, paymentMethod: "PIX", status: "PAID", createdAt: "2026-11-01T12:00:00Z" };
const uiGifts = [{ id: "gift1", version: 0, name: "Jantar", price: 100, description: "Celebração", imageUrl: null, active: true, quantity: 5, giftedQuantity: 1, remainingQuantity: 4, category: "TRADICIONAL", receiptType: "PIX", displayOrder: 0 }];
function publicGift(gift) {
  if (gift.receiptType === "LOJA_EXTERNA" || settings.paymentProvider !== "INFINITEPAY") return gift;
  const p = settings.giftPricing;
  const cardPrice = Math.round((p.calculation === "COVER_FEE" ? gift.price / (1 - p.cardFeePercent / 100) : gift.price * (1 + p.cardFeePercent / 100)) * 100) / 100;
  return { ...gift, price: cardPrice, pricing: { cardPrice, pixPrice: p.pixAtBase === false ? Math.round(cardPrice * (1 - p.pixDiscountPercent / 100) * 100) / 100 : gift.price,
    interestFreeInstallments: p.interestFreeInstallments, pixDiscountPercent: (cardPrice - gift.price) / cardPrice * 100 } };
}
let giftSaves = 0;
let giftDeletes = 0;
let externalRefunds = 0;
const paymentRequests = [];
const failedCardKeys = new Set();
const errors = [];
const contrastIssues = [];
const passed = [];
let rsvpSaves = 0;
let browser;
let next;
let serverLog = "";
const fixture = createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/api/v1/public/site") res.end(JSON.stringify(settings));
  else { res.statusCode = 404; res.end("{}"); }
});

async function setup(context, { login = false, mockPayments = false, infinitePayConfigured = true } = {}) {
  await context.addInitScript(() => {
    sessionStorage.setItem("wedding_invite_code", "TEST0000");
    if (!localStorage.getItem("wedding_theme")) localStorage.setItem("wedding_theme", "dark");
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__violations.push(e.violatedDirective));
  });
  await context.route("**/api/backend/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/backend/", "");
    const method = route.request().method();
    let body;
    if (mockPayments && path === "checkout/infinitepay") {
      assert.equal(method, "POST");
      const input = route.request().postDataJSON();
      const key = route.request().headers()["idempotency-key"];
      assert.match(key, /^[0-9a-f-]{36}$/i);
      assert.equal(settings.paymentProvider, "INFINITEPAY");
      assert.equal(input.giftId, "gift1");
      assert.equal(input.turnstileToken, "local-captcha-token");
      assert.equal("amount" in input, false); assert.equal("guestCpfCnpj" in input, false);
      assert.equal("apiKey" in input, false); assert.equal("handle" in input, false);
      paymentRequests.push({ path, key, input });
      return route.fulfill({ status: 201, json: { transactionId: "local-infinitepay", status: "PENDING", amount: publicGift(uiGifts[0]).price, checkoutUrl: "https://checkout.infinitepay.io/local-test" } });
    }
    if (mockPayments && path === "checkout/local-infinitepay/infinitepay/confirm") {
      assert.equal(method, "POST");
      assert.deepEqual(route.request().postDataJSON(), { slug: "test-invoice", transactionNsu: "test-nsu" });
      return route.fulfill({ status: 200, json: { transactionId: "local-infinitepay", status: "PAID", paymentMethod: "PIX", paymentProvider: "INFINITEPAY", amount: 100, giftName: "Jantar", paidAt: new Date().toISOString() } });
    }
    if (mockPayments && (path === "checkout/pix" || path === "checkout/card")) {
      assert.equal(method, "POST");
      const input = route.request().postDataJSON();
      const key = route.request().headers()["idempotency-key"];
      assert.match(key, /^[0-9a-f-]{36}$/i);
      assert.equal(input.giftId, "gift1"); assert.equal(input.guestCpfCnpj, "52998224725");
      assert.equal(input.turnstileToken, "local-captcha-token");
      assert.equal("amount" in input, false); assert.equal("cardNumber" in input, false);
      paymentRequests.push({ path, key, input });
      if (path === "checkout/card") {
        if (!failedCardKeys.has(key)) {
          failedCardKeys.add(key);
          return route.fulfill({ status: 503, json: { detail: "Falha temporária simulada no pagamento" } });
        }
        return route.fulfill({ status: 200, json: { transactionId: "local-card", status: "PENDING", amount: 100, checkoutUrl: "https://payment.test/checkout-card" } });
      }
      return route.fulfill({ status: 200, json: { transactionId: `local-pix-${paymentRequests.length}`, status: "PENDING", amount: 100, pixCopyPaste: "PIX-LOCAL-TEST", qrCodeBase64: null, expiresAt: new Date(Date.now() + 900000).toISOString() } });
    }
    if (mockPayments && /^checkout\/local-pix-.*\/status$/.test(path)) {
      return route.fulfill({ status: 200, json: { transactionId: path.split("/")[1], status: "PAID", paymentMethod: "PIX", amount: 100, giftName: "Jantar", paidAt: new Date().toISOString() } });
    }
    if (path === "admin/site-settings/payment-providers") body = { infinitePayConfigured };
    else if (path === "admin/site-settings" && method === "PUT") {
      const input = route.request().postDataJSON();
      assert.equal(input.version, settings.version);
      Object.assign(settings, input, { version: settings.version + 1, eventTime: input.eventTime.length === 5 ? `${input.eventTime}:00` : input.eventTime });
      body = settings;
    } else if (path === "public/site" || path === "admin/site-settings") body = settings;
    else if (path === "admin/auth/session") return route.fulfill({ status: login ? 401 : 204, body: "" });
    else if (path === "rsvp/validar-codigo") body = { name: "Família Oliveira", allowedCompanions: 1, confirmedCompanions: 0, status: "PENDENTE" };
    else if (path === "rsvp/confirmar") {
      rsvpSaves++;
      const p = route.request().postDataJSON();
      body = { name: "Família Oliveira", allowedCompanions: 1, confirmedCompanions: p.companions, status: p.attending ? "CONFIRMADO" : "RECUSADO" };
    } else if (path === "admin/convidados") body = guests;
    else if (path.startsWith("admin/convidados/") && method === "PUT") {
      const index = guests.findIndex((g) => g.id === path.split("/").at(-1));
      const input = route.request().postDataJSON();
      assert.equal(input.version, guests[index].version);
      body = guests[index] = { ...guests[index], ...input, version: input.version + 1 };
    } else if (path === "admin/gifts" && method === "POST") {
      giftSaves++;
      const input = route.request().postDataJSON();
      body = { ...input, id: `new-gift-${giftSaves}`, version: 0, giftedQuantity: 0,
        manuallyGifted: input.manuallyGifted ?? false,
        remainingQuantity: input.manuallyGifted ? 0 : input.quantity, soldOut: !!input.manuallyGifted };
      uiGifts.push(body);
    } else if (path.startsWith("admin/gifts/") && method === "DELETE") {
      giftDeletes++;
      const id = path.split("/").at(-1);
      if (id === "gift1") return route.fulfill({ status: 409, json: { detail: "Este presente possui cobranças vinculadas e não pode ser excluído para preservar o histórico. Para ocultá-lo, edite o presente." } });
      const index = uiGifts.findIndex((gift) => gift.id === id);
      if (index < 0) return route.fulfill({ status: 404, json: { detail: "Presente não encontrado" } });
      uiGifts.splice(index, 1);
      return route.fulfill({ status: 204, body: "" });
    } else if (path.startsWith("admin/gifts/") && method === "PUT") {
      giftSaves++;
      const index = uiGifts.findIndex((gift) => gift.id === path.split("/").at(-1));
      const input = route.request().postDataJSON();
      assert.equal(input.version, uiGifts[index].version);
      body = uiGifts[index] = { ...uiGifts[index], ...input, version: input.version + 1 };
      body.remainingQuantity = body.manuallyGifted ? 0 : Math.max(0, body.quantity - body.giftedQuantity);
      body.soldOut = body.remainingQuantity === 0;
    } else if (path === "admin/gifts") body = uiGifts;
    else if (path === "public/gifts") body = uiGifts.map(publicGift);
    else if (path.startsWith("public/gifts/")) {
      const found = uiGifts.find((gift) => gift.id === path.split("/").at(-1));
      body = found ? publicGift(found) : null;
      if (!body) return route.fulfill({ status: 404, json: { detail: "Presente não encontrado" } });
    }
    else if (path === "admin/dashboard/summary") body = { totalReceived: 100, paidTransactions: 1, pendingTransactions: 0, giftsAvailable: 4 };
    else if (path === "admin/dashboard/transactions/payment/confirm-external-refund") {
      assert.equal(method, "POST");
      assert.deepEqual(route.request().postDataJSON(), { refundedAtProvider: true });
      assert.equal(transaction.paymentProvider, "INFINITEPAY");
      externalRefunds++;
      transaction.status = "REFUNDED";
      body = transaction;
    }
    else if (path.startsWith("admin/dashboard/transactions") || path === "admin/dashboard/messages") body = paged([transaction]);
    else if (path.endsWith("/summary")) body = { event, pendingPhotos: 1, pendingComments: 0, totalLikes: 1, totalComments: 0 };
    else if (path.endsWith("/photos")) body = paged(photos);
    else if (["public/guestbook"].includes(path) || path.endsWith("/comments/pending")) body = [];
    else {
      errors.push(`Unmocked ${method} ${path}`);
      return route.fulfill({ status: 404, json: { detail: "Not in fixture" } });
    }
    return route.fulfill({ status: 200, json: body });
  });
  await context.route("https://www.google.com/**", (r) => r.fulfill({ status: 200, body: "<html>Mapa em teste local</html>", contentType: "text/html" }));
  await context.route("https://challenges.cloudflare.com/**", (r) => mockPayments
    ? r.fulfill({ status: 200, contentType: "application/javascript", body: 'window.turnstile = { render(container, options) { window.__checkoutTurnstile = options; container.textContent = "Verificação local simulada"; return "local-widget"; }, remove() {}, reset() { window.__checkoutResetCount = (window.__checkoutResetCount || 0) + 1; } };' })
    : r.abort());
  if (mockPayments) await context.route("https://payment.test/**", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: "<h1>Checkout de cartão simulado</h1>" }));
  if (mockPayments) await context.route("https://checkout.infinitepay.io/**", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: "<h1>Checkout InfinitePay simulado</h1>" }));
}
async function noOverflow(page, label) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `overflow ${label}`);
}
async function textContrast(page, label, selector) {
  const builder = new AxeBuilder({ page }).withRules(["color-contrast"]);
  if (selector) builder.include(selector);
  const result = await builder.analyze();
  for (const violation of result.violations) for (const node of violation.nodes) contrastIssues.push({ label, target: node.target, summary: node.failureSummary });
}
async function controlContrast(page, label) {
  const bad = await page.locator('input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]),textarea,select').evaluateAll((elements) => {
    const channels = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    const luminance = (a) => a.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((v, x, i) => v + x * [.2126, .7152, .0722][i], 0);
    return elements.filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().height).flatMap((e) => {
      const c = getComputedStyle(e), f = luminance(channels(c.color)), b = luminance(channels(c.backgroundColor));
      const ratio = (Math.max(f, b) + .05) / (Math.min(f, b) + .05);
      return ratio < 4.5 ? [{ label: e.getAttribute("aria-label") || e.placeholder, color: c.color, bg: c.backgroundColor, ratio }] : [];
    });
  });
  assert.deepEqual(bad, [], `control contrast ${label}`);
}
async function screenshot(locator, name) { await locator.screenshot({ path: fileURLToPath(new URL(name, output)) }); }

try {
  await new Promise((resolve, reject) => { fixture.once("error", reject); fixture.listen(18182, "127.0.0.1", resolve); });
  next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3018"], { cwd: root, env: { ...process.env, BACKEND_API_URL: "http://127.0.0.1:18182" }, stdio: ["ignore", "pipe", "pipe"] });
  next.stdout.on("data", (b) => serverLog += b); next.stderr.on("data", (b) => serverLog += b);
  for (let i = 0; i < 100; i++) {
    if (next.exitCode !== null) throw new Error(serverLog);
    try { if ((await fetch("http://127.0.0.1:3018/", { signal: AbortSignal.timeout(1000) })).ok) break; } catch { /* Wait for the local server. */ }
    if (i === 99) throw new Error(serverLog);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({ headless: true });
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: "dark" }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3018/convite"); await page.getByRole("button", { name: "Abrir o convite", exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".envelope-seal img").evaluate(async (img) => { await img.decode(); if (!img.naturalWidth) throw new Error("Selo não carregou"); });
    await noOverflow(page, `envelope ${width}`);
    if (width !== 320) await screenshot(page, `envelope-${width}.png`);
    await page.getByRole("button", { name: "Abrir o convite", exact: true }).click(); await page.waitForTimeout(2400);
    assert.match(await page.locator(".invitation-art").innerText(), /Com a benção de Deus e de seus pais/);
    assert.match(await page.locator(".invitation-date").innerText(), /10 de Abril de 2027, às 16:00/);
    assert.match(await page.locator(".invitation-locations").innerText(), /Bostelmann Eventos, Unnamed Road, Mandirituba - PR, 83800-000/);
    assert.doesNotMatch(await page.locator(".invitation-art").innerText(), /Armin/i);
    await noOverflow(page, `open ${width}`); await screenshot(page.locator(".invitation-paper-wrap"), `convite-${width}.png`);
    await page.locator(".guide-destination").nth(1).click();
    assert.equal(await page.getByRole("link", { name: "Google Maps", exact: true }).getAttribute("href"), map);
    const embeddedMap = new URL(await page.locator(".guide-map iframe").getAttribute("src"));
    assert.equal(embeddedMap.searchParams.get("q"), reception);
    const waze = new URL(await page.getByRole("link", { name: `Waze: ${reception}`, exact: true }).getAttribute("href"));
    assert.equal(waze.searchParams.get("q"), reception);
    assert.doesNotMatch(embeddedMap.href + waze.href, /Armin|-25\.8640003|-49\.3168478/i);
    await page.getByRole("button", { name: "Confirmar presença", exact: true }).click();
    await page.getByText("Sua presença está confirmada", { exact: true }).waitFor(); assert.equal(await page.locator(".rsvp-module").count(), 0);
    assert.deepEqual(await page.evaluate(() => window.__violations), []);
    passed.push(`convite, mapa, abertura e RSVP ${width}px`); await context.close();
  }
  const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }); await setup(reduced);
  const rp = await reduced.newPage(); await rp.goto("http://127.0.0.1:3018/convite");
  await rp.getByRole("button", { name: "Abrir o convite", exact: true }).focus(); await rp.keyboard.press("Enter"); await rp.locator(".invitation-guide").waitFor();
  assert.equal(await rp.locator(".invitation-names").evaluate((e) => getComputedStyle(e).animationName), "none");
  await reduced.close(); passed.push("teclado e movimento reduzido");
  const editor = await browser.newContext({ viewport: { width: 390, height: 1000 }, colorScheme: "dark" }); await setup(editor);
  const ep = await editor.newPage(); ep.on("pageerror", (e) => errors.push(e.message));
  await ep.goto("http://127.0.0.1:3018/admin/site");
  await ep.getByRole("textbox", { name: /^Tipo de traje/ }).fill("Traje social");
  await ep.getByRole("textbox", { name: "Orientações sobre o traje", exact: true }).fill("Venha com conforto.\nA cerimônia será na igreja.");
  await ep.getByRole("textbox", { name: "Observação sobre o traje", exact: true }).fill("Prefira sapatos confortáveis.");
  await ep.getByLabel("Título das orientações", { exact: true }).fill("Informações para o grande dia");
  await ep.getByLabel("Título da orientação 1", { exact: true }).fill("Estacionamento");
  await ep.getByRole("textbox", { name: "Texto da orientação 1", exact: true }).fill("A entrada será pelo portão principal.");
  await ep.getByRole("button", { name: "Remover orientação 2", exact: true }).click();
  await ep.getByRole("button", { name: "Adicionar orientação", exact: true }).click();
  await ep.getByLabel("Título da orientação 2", { exact: true }).fill("Contato");
  await ep.getByRole("textbox", { name: "Texto da orientação 2", exact: true }).fill("Em caso de dúvida, fale com os noivos.");
  await controlContrast(ep, "guide editor"); await textContrast(ep, "guide editor"); await noOverflow(ep, "guide editor");
  await ep.locator(".invitation-guide-editor").scrollIntoViewIfNeeded(); await screenshot(ep, "admin-regras-390.png");
  await ep.getByRole("button", { name: "Salvar alterações", exact: true }).click();
  await ep.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
  assert.equal(settings.eventDate, "2027-04-10"); assert.equal(settings.eventTime, "16:00:00"); assert.equal(settings.receptionMapUrl, map);
  await ep.goto("http://127.0.0.1:3018/convite"); await ep.getByRole("button", { name: "Abrir o convite", exact: true }).click();
  await ep.getByRole("heading", { name: "Informações para o grande dia", exact: true }).waitFor();
  assert.match(await ep.locator(".guide-attire").innerText(), /Traje social/); assert.equal(await ep.locator(".guide-guest-notes details").count(), 2);
  assert.match(await ep.locator(".guide-guest-notes").innerText(), /Estacionamento/); assert.doesNotMatch(await ep.locator(".guide-guest-notes").innerText(), /antecedência/);
  await ep.reload(); await ep.getByRole("button", { name: "Abrir o convite", exact: true }).click();
  await ep.getByRole("heading", { name: "Informações para o grande dia", exact: true }).waitFor();
  await ep.goto("http://127.0.0.1:3018/admin/site"); await ep.getByRole("textbox", { name: /^Tipo de traje/ }).fill("");
  await ep.getByRole("button", { name: "Remover orientação 2", exact: true }).click();
  await ep.getByRole("button", { name: "Remover orientação 1", exact: true }).click();
  await ep.getByRole("button", { name: "Salvar alterações", exact: true }).click();
  await ep.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
  await ep.goto("http://127.0.0.1:3018/convite"); await ep.getByRole("button", { name: "Abrir o convite", exact: true }).click();
  await ep.locator(".invitation-guide").waitFor();
  assert.equal(await ep.locator(".guide-notes").count(), 0); assert.equal(await ep.locator('.invite-nav a[href="#traje"], .invite-nav a[href="#manual"]').count(), 0);
  passed.push("edição, inclusão, remoção e persistência das regras no convite");
  await ep.goto("http://127.0.0.1:3018/admin/site");
  await ep.getByRole("textbox", { name: /^Tipo de traje/ }).fill("Social");
  await ep.getByText("Editar todos os textos, títulos e nomes do menu", { exact: true }).click();
  await ep.getByRole("textbox", { name: "Título da área de informações", exact: true }).fill("Informações da celebração");
  await ep.getByRole("textbox", { name: "Saudação ao convidado", exact: true }).fill("Olá, {convidado}!");
  await ep.getByRole("textbox", { name: "Menu: traje", exact: true }).fill("Como se vestir");
  await ep.getByRole("textbox", { name: "Chamada acima do traje", exact: true }).fill("Dress code");
  await ep.getByRole("textbox", { name: "Assinatura final", exact: true }).fill("Esperamos você! {casal}");
  await ep.getByRole("checkbox", { name: "Foto e legenda", exact: true }).uncheck();
  await ep.getByRole("checkbox", { name: "Mostrar traje antes das orientações", exact: true }).uncheck();
  await ep.getByRole("checkbox", { name: "Abrir a primeira orientação automaticamente", exact: true }).uncheck();
  for (let i = 0; i < 3; i++) await ep.getByRole("button", { name: "Subir bloco NOTES", exact: true }).click();
  await ep.getByRole("button", { name: "Adicionar orientação", exact: true }).click();
  await ep.getByLabel("Título da orientação 1", { exact: true }).fill("Entrada da recepção");
  await ep.getByRole("textbox", { name: "Texto da orientação 1", exact: true }).fill("Use o portão principal.");
  await ep.getByRole("textbox", { name: "Link da orientação 1 (opcional)", exact: true }).fill(map);
  await ep.getByRole("textbox", { name: "Texto do link da orientação 1", exact: true }).fill("Ver rota da chácara");
  await controlContrast(ep, "complete guide editor"); await textContrast(ep, "complete guide editor"); await noOverflow(ep, "complete guide editor");
  await ep.getByRole("button", { name: "Salvar alterações", exact: true }).click();
  await ep.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
  await ep.goto("http://127.0.0.1:3018/convite"); await ep.getByRole("button", { name: "Abrir o convite", exact: true }).click();
  await ep.getByRole("heading", { name: "Informações da celebração", exact: true }).waitFor();
  assert.equal(await ep.locator(".guide-photo").count(), 0);
  assert.equal(await ep.locator(".invitation-guide > :first-child").getAttribute("class"), "guide-notes guide-notes--rules-first");
  assert.equal(await ep.getByRole("link", { name: "Como se vestir", exact: true }).count(), 1);
  assert.match(await ep.locator(".guide-heading").innerText(), /Olá, Família Oliveira!/);
  assert.match(await ep.locator(".guide-attire").innerText(), /Dress code/);
  assert.equal(await ep.locator(".guide-guest-notes details").getAttribute("open"), null);
  await ep.getByText("Entrada da recepção", { exact: true }).click();
  assert.equal(await ep.getByRole("link", { name: "Ver rota da chácara", exact: true }).getAttribute("href"), map);
  await noOverflow(ep, "custom complete guide");
  await ep.waitForTimeout(2000);
  await ep.locator(".guide-notes").evaluate((element) => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - 100, behavior: "instant" }));
  await screenshot(ep, "convite-regras-personalizadas-390.png");
  passed.push("todos os textos, menu, ordem, visibilidade e links personalizados"); await editor.close();
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: "dark" }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3018/admin/convidados"); await page.getByRole("button", { name: "Novo convite", exact: true }).waitFor();
    await page.getByLabel("Filtrar por tipo de convite").selectOption("FISICO"); assert.equal(await page.locator(".admin-table tbody tr").count(), 1);
    await page.getByRole("button", { name: "Editar Família Papel", exact: true }).click(); await controlContrast(page, "guest dialog");
    if (width === 1440) await textContrast(page, "guest dialog");
    await page.getByRole("combobox", { name: /^Tipo de convite/ }).selectOption("VIRTUAL");
    await screenshot(page, `admin-convite-${width}.png`);
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click(); await page.getByText("Nenhum convite corresponde a esta busca.").waitFor();
    assert.equal(guests[0].invitationType, "VIRTUAL"); await page.getByLabel("Filtrar por tipo de convite").selectOption("VIRTUAL");
    assert.equal(await page.locator(".admin-table tbody tr").count(), 2); await noOverflow(page, `guests ${width}`);
    guests[0].invitationType = "FISICO";
    for (const path of ["/admin", "/admin/site", "/admin/presentes", "/admin/mensagens", "/admin/album"]) {
      await page.goto("http://127.0.0.1:3018" + path); await page.locator(".admin-page-heading").waitFor(); await page.waitForTimeout(350);
      await noOverflow(page, path + width); await controlContrast(page, path + width);
      if (width === 1440) await textContrast(page, path);
      if (path === "/admin/presentes") { await page.getByRole("button", { name: /Adicionar presente/ }).click(); await controlContrast(page, "gift form"); if (width === 1440) await textContrast(page, "gift form"); }
      if (path === "/admin/site") await screenshot(page, `admin-site-${width}.png`);
    }
    passed.push(`admin escuro, filtro e edição ${width}px`);
    await page.getByRole("button", { name: "Ativar tema claro" }).click();
    await page.goto("http://127.0.0.1:3018/admin/convidados"); await page.getByRole("button", { name: "Novo convite", exact: true }).click();
    await controlContrast(page, "guest light"); await noOverflow(page, "guest light");
    assert.equal(await page.getByRole("combobox", { name: /^Tipo de convite/ }).inputValue(), "NAO_DEFINIDO");
    passed.push(`admin claro ${width}px`); await context.close();
  }
  const login = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" }); await setup(login, { login: true });
  const lp = await login.newPage(); await lp.goto("http://127.0.0.1:3018/admin/login"); await lp.getByLabel("E-mail", { exact: true }).waitFor();
  await controlContrast(lp, "login"); await noOverflow(lp, "login"); await textContrast(lp, "login"); passed.push("login escuro"); await login.close();
  settings.paymentProvider = "ASAAS"; // Explicit legacy fixture; production defaults to InfinitePay.
  const shops = await browser.newContext({ viewport: { width: 390, height: 1000 } }); await setup(shops);
  const sp = await shops.newPage(); sp.on("pageerror", (e) => errors.push(e.message));
  const stores = [
    { value: "HAVAN", label: "Havan", action: "Ver na Havan", url: "https://lista.havan.com.br/lista/casal" },
    { value: "MAGAZINE_LUIZA", label: "Magalu", action: "Ver na Magalu", url: "https://www.querodecasamento.com.br/lista/casal" },
  ];
  await sp.goto("http://127.0.0.1:3018/admin/presentes");
  for (const store of stores) {
    await sp.getByRole("button", { name: "Adicionar presente", exact: true }).click();
    await sp.getByRole("textbox", { name: "Nome do presente", exact: true }).fill(`Nossa lista ${store.label}`);
    assert.equal(await sp.getByRole("textbox", { name: "Valor base", exact: true }).getAttribute("required"), "");
    await sp.getByRole("combobox", { name: "Forma de recebimento", exact: true }).selectOption("LOJA_EXTERNA");
    assert.equal(await sp.getByRole("textbox", { name: /^Valor de referência/ }).getAttribute("required"), null);
    await sp.getByRole("combobox", { name: "Loja parceira", exact: true }).selectOption(store.value);
    await sp.getByRole("textbox", { name: /^Link da lista externa/ }).fill(store.url);
    await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
    await sp.getByText("Presente adicionado.", { exact: true }).waitFor();
    assert.equal(uiGifts.at(-1).price, null); assert.equal(uiGifts.at(-1).externalUrl, store.url);
  }
  // External lists are independent of the stock tracked by our Pix checkout.
  Object.assign(uiGifts[1], { soldOut: true, remainingQuantity: 0 });
  for (const width of [390, 1440]) {
    await sp.setViewportSize({ width, height: 1000 });
    await sp.goto("http://127.0.0.1:3018/presentes");
    const lists = sp.getByRole("region", { name: "Nossas listas em lojas.", exact: true }); await lists.waitFor();
    for (const store of stores) {
      const link = lists.getByRole("link", { name: `${store.action}: Nossa lista ${store.label}`, exact: true });
      assert.equal(await link.getAttribute("href"), store.url); assert.equal(await link.getAttribute("target"), "_blank");
      assert.match(await link.getAttribute("rel"), /noopener/);
    }
    assert.equal(await lists.locator(".gift-stock-badge").count(), 0);
    assert.doesNotMatch(await lists.innerText(), /R\$/);
    assert.equal(await sp.locator(".catalog-tabs").count(), 0);
    assert.equal(await sp.getByText("Presentes divertidos").count(), 0);
    assert.match(await sp.locator(".gift-card").filter({ has: sp.getByRole("heading", { name: "Jantar", exact: true }) }).innerText(), /R\$\s*100,00/);
    await lists.scrollIntoViewIfNeeded(); await noOverflow(sp, `external wedding lists ${width}`);
    await screenshot(lists, `listas-havan-magalu-${width}.png`);
  }
  await sp.goto(`http://127.0.0.1:3018/checkout/${uiGifts[1].id}`);
  await sp.getByRole("heading", { name: "Nossa lista Havan", exact: true }).waitFor();
  assert.equal(await sp.getByRole("link", { name: "Ver na Havan", exact: false }).getAttribute("href"), stores[0].url);
  assert.equal(await sp.getByRole("button", { name: "Presentear este item", exact: false }).count(), 0);
  await sp.goto("http://127.0.0.1:3018/checkout/gift1");
  await sp.getByRole("button", { name: "Presentear este item", exact: false }).click();
  await sp.getByRole("button", { name: "Gerar QR Code Pix", exact: true }).waitFor();
  const cardMethod = sp.getByRole("button", { name: /Cartão de crédito/ });
  await cardMethod.click();
  assert.equal(await cardMethod.getAttribute("aria-pressed"), "true");
  assert.equal(await sp.getByRole("button", { name: "Ir para o pagamento seguro", exact: true }).isDisabled(), true);
  await sp.getByRole("button", { name: /^Pix/ }).click();
  assert.equal(await sp.getByRole("button", { name: "Gerar QR Code Pix", exact: true }).isDisabled(), true);
  assert.equal(giftSaves, 2);
  passed.push("Pix preservado e listas da Havan e do Magalu cadastradas sem preço, com links públicos em desktop e celular");
  for (const width of [390, 1440]) {
    await sp.setViewportSize({ width, height: 1000 });
    await sp.goto("http://127.0.0.1:3018/admin/presentes");
    for (const [suffix, input, expected] of [["milhares", "5.000", 5000], ["centavos", "5.000,90", 5000.9]]) {
      await sp.getByRole("button", { name: "Adicionar presente", exact: true }).click();
      await sp.getByRole("textbox", { name: "Nome do presente", exact: true }).fill(`Valor ${suffix} ${width}`);
      const price = sp.getByRole("textbox", { name: "Valor base", exact: true });
      assert.equal(await price.getAttribute("inputmode"), "decimal");
      await price.fill(input);
      await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
      await sp.getByText("Presente adicionado.", { exact: true }).waitFor();
      assert.equal(uiGifts.at(-1).price, expected);
    }
    const gift = uiGifts.at(-1);
    await sp.getByRole("button", { name: `Editar ${gift.name}`, exact: true }).click();
    const price = sp.getByRole("textbox", { name: "Valor base", exact: true });
    assert.equal(await price.inputValue(), "5.000,90");
    const savedBefore = giftSaves;
    await price.fill("5.00,90");
    await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
    await sp.getByRole("alert").filter({ hasText: "Informe um valor válido" }).waitFor();
    assert.equal(giftSaves, savedBefore);
    await price.fill("5.000,90");
    await controlContrast(sp, `price ${width}`); await noOverflow(sp, `price ${width}`);
    await price.scrollIntoViewIfNeeded(); await screenshot(sp, `preco-brasileiro-${width}.png`);
    await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
    await sp.getByText("Presente atualizado.", { exact: true }).waitFor();
    assert.equal(uiGifts.find((item) => item.id === gift.id).price, 5000.9);
    await sp.goto("http://127.0.0.1:3018/presentes");
    const card = sp.locator(".gift-card").filter({ has: sp.getByRole("heading", { name: gift.name, exact: true }) });
    await card.waitFor(); assert.match(await card.innerText(), /R\$\s*5\.000,90/);
    await sp.goto(`http://127.0.0.1:3018/checkout/${gift.id}`);
    await sp.locator(".gift-detail-purchase strong").waitFor();
    assert.match(await sp.locator(".gift-detail-purchase strong").innerText(), /R\$\s*5\.000,90/);
    await noOverflow(sp, `price checkout ${width}`);
  }
  assert.equal(giftSaves, 8);
  passed.push("preço brasileiro: 5.000 e 5.000,90, edição sem perda de centavos e rejeição de formato inválido em desktop e celular");
  await sp.setViewportSize({ width: 390, height: 1000 });
  await sp.goto("http://127.0.0.1:3018/admin/presentes");
  await sp.getByRole("button", { name: "Adicionar presente", exact: true }).click();
  await sp.getByRole("textbox", { name: "Nome do presente", exact: true }).fill("Presente recebido por fora");
  await sp.getByRole("textbox", { name: "Valor base", exact: true }).fill("50,00");
  await sp.getByRole("spinbutton", { name: /^Quantidade de contribuições/ }).fill("3");
  await sp.getByRole("checkbox", { name: "Já presenteado", exact: true }).check();
  await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
  await sp.getByText("Presente adicionado.", { exact: true }).waitFor();
  const marked = uiGifts.at(-1);
  assert.equal(marked.manuallyGifted, true); assert.equal(marked.giftedQuantity, 0); assert.equal(marked.remainingQuantity, 0);
  await sp.goto("http://127.0.0.1:3018/presentes");
  const markedCard = sp.locator(".gift-card").filter({ has: sp.getByRole("heading", { name: marked.name, exact: true }) });
  await markedCard.waitFor(); assert.equal(await markedCard.locator("a").count(), 0);
  assert.match(await markedCard.innerText(), /Já presenteado/i);
  await markedCard.scrollIntoViewIfNeeded(); await sp.waitForTimeout(800); await screenshot(markedCard, "presente-marcado-390.png");
  await sp.goto(`http://127.0.0.1:3018/checkout/${marked.id}`);
  await sp.getByRole("heading", { name: "Este presente já foi presenteado.", exact: true }).waitFor();
  await sp.goto("http://127.0.0.1:3018/admin/presentes");
  await sp.getByRole("button", { name: `Editar ${marked.name}`, exact: true }).click();
  assert.equal(await sp.getByRole("checkbox", { name: "Já presenteado", exact: true }).isChecked(), true);
  await sp.getByRole("checkbox", { name: "Já presenteado", exact: true }).uncheck();
  await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
  await sp.getByText("Presente atualizado.", { exact: true }).waitFor();
  assert.equal(uiGifts.find((gift) => gift.id === marked.id).remainingQuantity, 3);
  await sp.goto("http://127.0.0.1:3018/presentes");
  await sp.getByRole("link", { name: `Ver ${marked.name}`, exact: true }).waitFor();
  for (const isMarked of [true, false]) {
    await sp.goto("http://127.0.0.1:3018/admin/presentes");
    await sp.getByRole("button", { name: "Editar Nossa lista Havan", exact: true }).click();
    await sp.getByRole("checkbox", { name: "Já presenteado", exact: true }).setChecked(isMarked);
    await sp.getByRole("button", { name: "Salvar presente", exact: true }).click();
    await sp.getByText("Presente atualizado.", { exact: true }).waitFor();
    await sp.goto("http://127.0.0.1:3018/presentes");
    const card = sp.locator(".gift-card").filter({ has: sp.getByRole("heading", { name: "Nossa lista Havan", exact: true }) });
    await card.waitFor(); assert.equal(await card.locator("a").count(), isMarked ? 0 : 1);
    if (isMarked) {
      await sp.goto(`http://127.0.0.1:3018/checkout/${uiGifts[1].id}`);
      await sp.getByRole("heading", { name: "Este presente já foi presenteado.", exact: true }).waitFor();
    }
  }
  assert.equal(giftSaves, 12);
  passed.push("já presenteado manual: criar, bloquear Pix e lista externa, preservar quantidade paga e desmarcar");
  await shops.close();
  const removal = await browser.newContext({ viewport: { width: 390, height: 1000 } }); await setup(removal);
  const dp = await removal.newPage(); dp.on("pageerror", (e) => errors.push(e.message));
  const disposable = uiGifts.find((gift) => gift.id !== "gift1" && gift.receiptType === "PIX");
  await dp.goto("http://127.0.0.1:3018/admin/presentes");
  dp.once("dialog", (dialog) => dialog.dismiss());
  await dp.getByRole("button", { name: `Excluir ${disposable.name}`, exact: true }).click();
  assert.equal(giftDeletes, 0); assert.ok(uiGifts.some((gift) => gift.id === disposable.id));
  dp.once("dialog", async (dialog) => { assert.match(dialog.message(), /definitivamente/); await dialog.accept(); });
  await dp.getByRole("button", { name: `Excluir ${disposable.name}`, exact: true }).click();
  await dp.getByText("Presente excluído definitivamente. A limpeza de imagens armazenadas será processada em segundo plano.", { exact: true }).waitFor();
  assert.equal(await dp.getByRole("button", { name: `Excluir ${disposable.name}`, exact: true }).count(), 0);
  assert.equal(uiGifts.some((gift) => gift.id === disposable.id), false);
  await dp.goto(`http://127.0.0.1:3018/checkout/${disposable.id}`);
  await dp.getByRole("heading", { name: "Não encontramos este presente.", exact: true }).waitFor();
  await dp.goto("http://127.0.0.1:3018/admin/presentes");
  dp.once("dialog", (dialog) => dialog.accept());
  await dp.getByRole("button", { name: "Excluir Jantar", exact: true }).click();
  await dp.getByRole("alert").filter({ hasText: "cobranças vinculadas" }).waitFor();
  assert.equal(await dp.getByRole("button", { name: "Excluir Jantar", exact: true }).count(), 1);
  assert.equal(uiGifts.find((gift) => gift.id === "gift1").active, true);
  assert.equal(giftDeletes, 2); await noOverflow(dp, "gift deletion");
  await dp.goto("http://127.0.0.1:3018/presentes");
  await dp.getByRole("link", { name: "Ver Jantar", exact: true }).waitFor();
  passed.push("exclusão definitiva remove a linha; cancelar preserva o item e cobranças vinculadas bloqueiam sem ocultar");
  await removal.close();
  const originalDelivery = { ...settings.giftDelivery };
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: "dark" }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3018/presentes");
    const block = page.getByRole("region", { name: originalDelivery.title, exact: true });
    await block.waitFor();
    assert.match(await block.innerText(), /Annelise Hoffmann Goslar/);
    assert.equal(await block.locator("address span").innerText(), "Rua Treze de Maio, 629\nLapa – PR");
    assert.equal(await block.locator("address").evaluate((el) => getComputedStyle(el).fontStyle), "normal");
    await block.scrollIntoViewIfNeeded(); await noOverflow(page, `gift delivery ${width}`); await textContrast(page, `gift delivery ${width}`, ".gift-delivery");
    await screenshot(block, `entrega-presentes-${width}.png`);
    if (width === 320) {
      passed.push("endereço externo público 320px"); await context.close(); continue;
    }
    await page.goto("http://127.0.0.1:3018/admin/site");
    await page.getByRole("textbox", { name: "Título da entrega de presentes", exact: true }).fill("Endereço para os presentes");
    await page.getByRole("textbox", { name: "Mensagem da entrega de presentes", exact: true }).fill("Comprou em outra loja? Envie para nós.");
    await page.getByRole("textbox", { name: "Destinatário dos presentes", exact: true }).fill("Destinatária de teste");
    await page.getByRole("textbox", { name: /^Endereço para entrega dos presentes/ }).fill("Rua de teste, 10\nCidade – PR");
    await controlContrast(page, `gift delivery editor ${width}`); await noOverflow(page, `gift delivery editor ${width}`);
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();
    await page.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
    await page.goto("http://127.0.0.1:3018/presentes");
    await page.getByRole("heading", { name: "Endereço para os presentes", exact: true }).waitFor();
    assert.equal(await page.locator(".gift-delivery address strong").innerText(), "Destinatária de teste");
    assert.equal(await page.locator(".gift-delivery address span").innerText(), "Rua de teste, 10\nCidade – PR");
    await page.goto("http://127.0.0.1:3018/admin/site");
    await page.getByRole("checkbox", { name: "Mostrar endereço para entrega de presentes", exact: true }).uncheck();
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();
    await page.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
    await page.goto("http://127.0.0.1:3018/presentes"); await page.locator(".gift-card").first().waitFor();
    assert.equal(await page.locator(".gift-delivery").count(), 0);
    settings.giftDelivery = { ...originalDelivery };
    passed.push(`endereço externo editável e ocultável ${width}px`); await context.close();
  }
  settings.paymentProvider = "ASAAS"; // Keep coverage for historical Asaas flows.
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } }); await setup(context, { mockPayments: true });
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    const openForm = async () => {
      await page.goto("http://127.0.0.1:3018/checkout/gift1");
      await page.getByRole("button", { name: "Presentear este item", exact: false }).click();
      await page.waitForFunction(() => !!window.__checkoutTurnstile);
      await page.getByRole("textbox", { name: "Seu nome", exact: true }).fill("Convidado de teste");
      await page.getByRole("textbox", { name: "Seu e-mail", exact: true }).fill("convidado@example.com");
      await page.getByRole("textbox", { name: /^CPF ou CNPJ/ }).fill("52998224725");
    };
    await openForm();
    assert.equal(await page.getByRole("button", { name: /^Pix/ }).getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByRole("button", { name: "Gerar QR Code Pix", exact: true }).isDisabled(), true);
    const methods = page.locator(".payment-methods");
    await methods.scrollIntoViewIfNeeded(); await screenshot(methods, `pix-cartao-${width}.png`);
    await textContrast(page, `payment ${width}`, ".checkout-form input, .checkout-form textarea, .payment-methods"); await noOverflow(page, `payment ${width}`);
    assert.ok(await page.locator(".checkout-gift h1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize) <= 44));
    await page.evaluate(() => window.__checkoutTurnstile.callback("local-captcha-token"));
    await page.getByRole("button", { name: "Gerar QR Code Pix", exact: true }).click();
    await page.getByRole("heading", { name: "Agora é só abrir o seu banco.", exact: true }).waitFor();
    assert.equal(await page.getByRole("textbox", { name: "Código Pix Copia e Cola", exact: true }).inputValue(), "PIX-LOCAL-TEST");
    await page.getByRole("heading", { name: "Recebemos seu presente.", exact: true }).waitFor();
    const pixKey = paymentRequests.at(-1).key;
    await openForm();
    await page.evaluate(() => window.__checkoutTurnstile.callback("local-captcha-token"));
    const resetBefore = await page.evaluate(() => window.__checkoutResetCount || 0);
    await page.getByRole("button", { name: /Cartão de crédito/ }).click();
    await page.waitForFunction((before) => (window.__checkoutResetCount || 0) > before, resetBefore);
    assert.equal(await page.getByRole("button", { name: "Ir para o pagamento seguro", exact: true }).isDisabled(), true);
    await page.evaluate(() => window.__checkoutTurnstile.callback("local-captcha-token"));
    const failedResetBefore = await page.evaluate(() => window.__checkoutResetCount || 0);
    await page.getByRole("button", { name: "Ir para o pagamento seguro", exact: true }).click();
    await page.locator(".form-error").filter({ hasText: "Falha temporária simulada" }).waitFor();
    await page.waitForFunction((before) => (window.__checkoutResetCount || 0) > before, failedResetBefore);
    const firstAttempt = paymentRequests.at(-1);
    assert.equal(firstAttempt.path, "checkout/card"); assert.notEqual(firstAttempt.key, pixKey);
    assert.equal(await page.getByRole("button", { name: "Ir para o pagamento seguro", exact: true }).isDisabled(), true);
    await page.evaluate(() => window.__checkoutTurnstile.callback("local-captcha-token"));
    await page.getByRole("button", { name: "Ir para o pagamento seguro", exact: true }).click();
    await page.getByRole("heading", { name: "Checkout de cartão simulado", exact: true }).waitFor();
    assert.equal(page.url(), "https://payment.test/checkout-card");
    assert.equal(paymentRequests.at(-1).key, firstAttempt.key);
    assert.equal(paymentRequests.at(-1).path, "checkout/card");
    passed.push(`Pix confirmado, cartão com redirecionamento, anti-robô e chave preservada na nova tentativa ${width}px`);
    await context.close();
  }
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: "dark" });
    await setup(context, { mockPayments: true });
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3018/admin/site");
    const selector = page.getByRole("textbox", { name: /^Provedor dos pagamentos no site/ });
    await selector.waitFor();
    assert.equal(await selector.inputValue(), "InfinitePay — Pix e cartão");
    assert.equal(await selector.getAttribute("readonly"), "");
    const eventBefore = { eventTime: settings.eventTime, eventDate: settings.eventDate, receptionLocation: settings.receptionLocation };
    await controlContrast(page, `provider admin ${width}`); await noOverflow(page, `provider admin ${width}`);
    await screenshot(page.locator(".admin-form-grid > label").first(), `provedor-admin-${width}.png`);
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();
    await page.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
    assert.equal(settings.paymentProvider, "INFINITEPAY");
    assert.deepEqual({ eventTime: settings.eventTime, eventDate: settings.eventDate, receptionLocation: settings.receptionLocation }, eventBefore);
    await page.goto("http://127.0.0.1:3018/checkout/gift1");
    await page.getByRole("button", { name: /Presentear este item/ }).click();
    await page.waitForFunction(() => !!window.__checkoutTurnstile);
    assert.equal(await page.getByRole("textbox", { name: /^CPF ou CNPJ/ }).count(), 0);
    assert.equal(await page.locator(".payment-methods").count(), 0);
    await page.getByRole("textbox", { name: "Seu nome", exact: true }).fill("Convidado de teste");
    await page.getByRole("textbox", { name: "Seu e-mail", exact: true }).fill("convidado@example.com");
    const pay = page.getByRole("button", { name: "Continuar para a InfinitePay", exact: true });
    assert.equal(await pay.isDisabled(), true);
    await page.evaluate(() => window.__checkoutTurnstile.callback("local-captcha-token"));
    await noOverflow(page, `checkout infinitepay ${width}`);
    await textContrast(page, `checkout infinitepay ${width}`, ".checkout-form input, .checkout-form textarea");
    await screenshot(page, `checkout-infinitepay-${width}.png`);
    await pay.click();
    await page.getByRole("heading", { name: "Checkout InfinitePay simulado", exact: true }).waitFor();
    assert.equal(page.url(), "https://checkout.infinitepay.io/local-test");
    // Switching back must not change the provider used to confirm an older payment.
    settings.paymentProvider = "ASAAS";
    await page.goto("http://127.0.0.1:3018/checkout/retorno?transactionId=local-infinitepay&resultado=sucesso&slug=test-invoice&transaction_nsu=test-nsu");
    await page.getByRole("heading", { name: "Recebemos seu presente.", exact: true }).waitFor();
    await noOverflow(page, `infinitepay return ${width}`);
    transaction.paymentProvider = "INFINITEPAY";
    transaction.paymentMethod = "CREDIT_CARD";
    transaction.status = "PAID";
    await page.goto("http://127.0.0.1:3018/admin");
    const refund = page.getByRole("button", { name: "Registrar estorno já realizado", exact: true });
    await refund.waitFor();
    const beforeRefund = externalRefunds;
    page.once("dialog", (dialog) => dialog.dismiss());
    await refund.click();
    assert.equal(externalRefunds, beforeRefund);
    page.once("dialog", (dialog) => {
      assert.match(dialog.message(), /não devolve o dinheiro/);
      return dialog.accept();
    });
    await refund.click();
    await page.getByText("Estorno realizado na InfinitePay registrado. A unidade voltou à disponibilidade.", { exact: true }).waitFor();
    assert.equal(externalRefunds, beforeRefund + 1);
    assert.equal(transaction.status, "REFUNDED");
    assert.equal(await refund.count(), 0);
    await noOverflow(page, `infinitepay refund ${width}`);
    delete transaction.paymentProvider;
    transaction.paymentMethod = "PIX";
    transaction.status = "PAID";
    passed.push(`seleção admin InfinitePay, redirecionamento, confirmação após troca e registro explícito de estorno ${width}px`);
    await context.close();
  }
  const originalAvailability = { ...uiGifts[0] };
  for (const width of [320, 390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    Object.assign(uiGifts[0], { quantity: 1, giftedQuantity: 0, remainingQuantity: 0, soldOut: true, manuallyGifted: false });
    await page.goto("http://127.0.0.1:3018/presentes");
    const card = page.locator(".gift-card").filter({ has: page.getByRole("heading", { name: "Jantar", exact: true }) });
    await card.locator(".gift-stock-badge").getByText("Reservado temporariamente", { exact: true }).waitFor();
    assert.doesNotMatch(await card.innerText(), /Já presenteado/i);
    assert.equal(await card.getByRole("link").count(), 0);
    await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(900);
    await noOverflow(page, `gift reserved ${width}`);
    await screenshot(card, `presente-reservado-${width}.png`);
    await page.goto("http://127.0.0.1:3018/checkout/gift1");
    await page.getByRole("heading", { name: "Este presente está reservado temporariamente.", exact: true }).waitFor();
    await page.getByText(/depois da confirmação/).waitFor();
    assert.equal(await page.getByRole("button", { name: /Presentear este item/ }).count(), 0);
    await noOverflow(page, `gift reserved detail ${width}`);
    await screenshot(page, `presente-reservado-detalhe-${width}.png`);
    // Only a confirmed paid count changes the public label to gifted.
    uiGifts[0].giftedQuantity = 1;
    await page.goto("http://127.0.0.1:3018/presentes");
    await card.locator(".gift-stock-badge").getByText("Já presenteado", { exact: true }).waitFor();
    assert.doesNotMatch(await card.innerText(), /Reservado temporariamente/i);
    // An expired, unpaid reservation makes the item selectable again.
    Object.assign(uiGifts[0], { giftedQuantity: 0, remainingQuantity: 1, soldOut: false });
    await page.reload();
    await card.getByRole("link", { name: "Ver Jantar", exact: true }).waitFor();
    assert.equal(await card.locator(".gift-stock-badge").count(), 0);
    assert.doesNotMatch(await card.innerText(), /Já presenteado|Reservado temporariamente/i);
    passed.push(`reserva pendente distinta de pagamento confirmado e liberação após expiração ${width}px`);
    await context.close();
  }
  Object.assign(uiGifts[0], originalAvailability);
  const unconfigured = await browser.newContext({ viewport: { width: 390, height: 1000 } });
  await setup(unconfigured, { infinitePayConfigured: false });
  const up = await unconfigured.newPage(); await up.goto("http://127.0.0.1:3018/admin/site");
  await up.getByText(/Para habilitar a InfinitePay, configure/).waitFor();
  assert.equal(await up.getByRole("textbox", { name: /^Provedor dos pagamentos no site/ }).inputValue(), "InfinitePay — Pix e cartão");
  passed.push("InfinitePay principal com orientação quando falta configuração no servidor");
  await unconfigured.close();
  assert.equal(paymentRequests.filter((item) => item.path === "checkout/infinitepay").length, 2);
  settings.paymentProvider = "INFINITEPAY";
  settings.giftPricing = { cardFeePercent: 9.67, pixDiscountPercent: 10, interestFreeInstallments: 6, calculation: "MARKUP" };
  const originalGiftPrice = uiGifts[0].price;
  uiGifts[0].price = 420;
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: "dark" }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://127.0.0.1:3018/presentes");
    const card = page.locator(".gift-card").filter({ has: page.getByRole("heading", { name: "Jantar", exact: true }) });
    await card.waitFor();
    const priceText = await card.innerText();
    assert.match(priceText, /460,61/);
    assert.match(priceText, /Pix[\s\S]*420,00/);
    assert.match(priceText, /6x de R\$\s*76,77 sem juros/);
    assert.doesNotMatch(priceText, /12x/);
    await noOverflow(page, `card pricing ${width}`);
    await card.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await screenshot(card, `presente-taxas-${width}.png`);
    await page.goto("http://127.0.0.1:3018/checkout/gift1");
    await page.locator(".gift-detail-purchase strong").waitFor();
    assert.match(await page.locator(".gift-detail-content").innerText(), /460,61/);
    assert.match(await page.locator(".gift-payment-details").innerText(), /420,00/);
    await page.goto("http://127.0.0.1:3018/admin/presentes");
    await page.getByRole("button", { name: "Editar Jantar", exact: true }).click();
    assert.equal(await page.getByRole("textbox", { name: "Valor base", exact: true }).inputValue(), "420,00");
    assert.match(await page.locator(".admin-price-preview").innerText(), /460,61/);
    await noOverflow(page, `admin price preview ${width}`);
    await controlContrast(page, `admin price preview ${width}`);
    await page.goto("http://127.0.0.1:3018/admin/site");
    await page.getByRole("combobox", { name: /^Cálculo do preço do cartão/ }).selectOption("COVER_FEE");
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();
    await page.getByText("Conteúdo atualizado. As mudanças já estão no site.", { exact: true }).waitFor();
    await page.goto("http://127.0.0.1:3018/presentes");
    await card.waitFor();
    assert.match(await card.innerText(), /464,96/);
    assert.equal(uiGifts[0].price, 420);
    settings.giftPricing.calculation = "MARKUP";
    passed.push(`preço base preservado no Pix, 9,67% incluído no cartão, 6x sem juros e cálculo editável ${width}px`);
    await context.close();
  }
  uiGifts[0].price = originalGiftPrice;
  const titleGift = { ...uiGifts[0], id: "long-title", name: "Jogo de panelas para a nossa casa", manuallyGifted: false, soldOut: false };
  uiGifts.push(titleGift);
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } }); await setup(context);
    const page = await context.newPage(); await page.goto("http://127.0.0.1:3018/presentes");
    const card = page.locator(".gift-card").filter({ has: page.getByRole("heading", { name: titleGift.name, exact: true }) });
    await card.waitFor(); await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    assert.ok(await card.locator("h3").evaluate((el) => parseFloat(getComputedStyle(el).fontSize) <= 25));
    assert.ok(await card.locator(".gift-visual-title").evaluate((el) => parseFloat(getComputedStyle(el).fontSize) <= 30));
    await noOverflow(page, `gift title ${width}`); await screenshot(card, `titulo-presente-${width}.png`);
    await page.goto("http://127.0.0.1:3018/checkout/long-title");
    await page.locator(".gift-detail-content h1").waitFor();
    assert.ok(await page.locator(".gift-detail-content h1").evaluate((el) => parseFloat(getComputedStyle(el).fontSize) <= 48));
    await noOverflow(page, `gift detail title ${width}`);
    passed.push(`títulos menores dos presentes e detalhe ${width}px`); await context.close();
  }
  assert.equal(paymentRequests.filter((item) => item.path === "checkout/pix").length, 2);
  assert.equal(paymentRequests.filter((item) => item.path === "checkout/card").length, 4);
  for (const width of [320, 390, 1440]) {
    const home = await browser.newContext({ viewport: { width, height: 1000 } }); await setup(home);
    const hp = await home.newPage(); await hp.goto("http://127.0.0.1:3018/");
    await hp.locator(".event-section").getByText(reception, { exact: true }).waitFor();
    assert.ok(await hp.locator(`a[href="${map}"]`).count());
    assert.match(await hp.locator(".event-section").innerText(), /16:00/);
    assert.doesNotMatch(await hp.locator(".event-section").innerText(), /Armin/i);
    await noOverflow(hp, `home Bostelmann ${width}`);
    await hp.locator(".event-section").scrollIntoViewIfNeeded(); await hp.waitForTimeout(900);
    await screenshot(hp.locator(".event-section"), `home-recepcao-${width}.png`);
    passed.push(`home com recepção Bostelmann, novo mapa e horário preservado ${width}px`);
    await home.close();
  }
  const result = { passed, errors, contrastIssues, liveWrites: false, screenshots: fileURLToPath(output) };
  await writeFile(new URL("result.json", output), JSON.stringify(result, null, 2)); console.log(JSON.stringify(result, null, 2));
  assert.deepEqual(errors, []); assert.deepEqual(contrastIssues, []); assert.equal(rsvpSaves, 3);
} finally {
  await browser?.close(); next?.kill("SIGTERM"); fixture.close();
  await writeFile(new URL("server.log", output), serverLog);
}
