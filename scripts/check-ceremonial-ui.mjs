import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

// Uses a real Spring server, real authentication and disposable PostgreSQL only.
// The Java harness checks AUDIT_DB_URL; only its Turnstile verifier is mocked.
const stop = process.env.CEREMONIAL_STOP_FILE;
if (!stop || !process.env.CEREMONIAL_BROWSER || process.env.CEREMONIAL_BROWSER !== "true") throw new Error("Enable the disposable Java browser harness first");
const root = fileURLToPath(new URL("../", import.meta.url)), output = new URL("../outputs/cerimonial-ui/", import.meta.url);
await mkdir(output, { recursive: true });
const base = "http://127.0.0.1:3019", passed = [], errors = [], contrasts = [];
let browser, server, log = "";
async function ready(url) { for (let i = 0; i < 150; i++) { try { if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return; } catch {} await new Promise(r => setTimeout(r, 200)); } throw new Error(`Local service not ready: ${url}`); }
async function setup(context) {
  await context.route("https://challenges.cloudflare.com/**", r => r.fulfill({ status: 200, contentType: "application/javascript", body: 'window.turnstile={render(c,o){window.__cerCaptcha=o;c.textContent="Verificação local";return "widget";},remove(){},reset(){}};' }));
}
async function snapshot(context) { const r = await context.request.get(`${base}/api/backend/cerimonial/snapshot`); assert.equal(r.status(), 200); return r.json(); }
async function noOverflow(page, label) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `Overflow: ${label}`); }
async function picture(page, file) { await page.screenshot({ path: fileURLToPath(new URL(file, output)), fullPage: true }); }
async function contrast(page, label) { await page.mouse.move(0, 0); await page.waitForTimeout(250); const result = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze(); for (const v of result.violations) for (const n of v.nodes) contrasts.push({ label, target: n.target, summary: n.failureSummary }); }
async function latestGuest(context, name) { return (await snapshot(context)).guests.find(g => g.name === name); }
async function captcha(page) { await page.waitForFunction(() => !!window.__cerCaptcha); await page.evaluate(() => window.__cerCaptcha.callback("local-browser-captcha")); }
async function clickSave(page, name) { await page.getByRole("button", { name, exact: true }).click(); await page.getByRole("dialog").waitFor({ state: "hidden" }); }

try {
  await ready("http://127.0.0.1:18183/api/v1/public/site");
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3019"], { cwd: root, env: { ...process.env, BACKEND_API_URL: "http://127.0.0.1:18183" }, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", b => log += b); server.stderr.on("data", b => log += b);
  await ready(base);
  browser = await chromium.launch({ headless: true });
  for (const width of [1440, 390, 768]) {
    const owner = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: width === 1440 ? "light" : "dark" }); await setup(owner);
    const login = await owner.request.post(`${base}/api/backend/admin/auth/login`, { data: { email: "owner.browser@test.local", password: "owner-browser-password-123", turnstileToken: "local-browser-captcha" } }); assert.equal(login.status(), 200);
    const opEmail = `operator${width}@test.local`, opPassword = "operator-browser-password-123";
    const ownerPage = await owner.newPage(); await ownerPage.goto(`${base}/admin/cerimonial`);
    await ownerPage.getByLabel("E-mail da cerimonialista", { exact: true }).fill(opEmail); await ownerPage.getByLabel("Senha inicial", { exact: true }).fill(opPassword);
    await ownerPage.getByRole("button", { name: "Criar acesso da cerimonialista", exact: true }).click(); await ownerPage.getByRole("heading", { name: opEmail, exact: true }).waitFor();
    await noOverflow(ownerPage, `owner access ${width}`); await contrast(ownerPage, `owner access ${width}`);
    const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: width === 1440 ? "light" : "dark", acceptDownloads: true }); await setup(context);
    const page = await context.newPage(); page.on("pageerror", e => errors.push(e.message));
    await page.goto(`${base}/cerimonial`); await page.waitForURL("**/cerimonial/login");
    await noOverflow(page, `login ${width}`); await contrast(page, `login ${width}`);
    await page.getByRole("textbox", { name: "E-mail", exact: true }).fill(opEmail); await page.getByLabel("Senha", { exact: true }).fill(opPassword);
    assert.equal(await page.getByRole("button", { name: "Entrar na organização", exact: true }).isDisabled(), true);
    await captcha(page); await page.getByRole("button", { name: "Entrar na organização", exact: true }).click();
    await page.getByRole("heading", { name: "Visão geral", exact: true }).waitFor(); await page.locator(".cer-metrics").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), width === 1440 ? "light" : "dark");
    assert.equal((await context.request.get(`${base}/api/backend/admin/site-settings`)).status(), 403);
    assert.equal((await context.request.get(`${base}/api/backend/admin/cerimonial/accounts`)).status(), 403);
    await noOverflow(page, `dashboard ${width}`); await contrast(page, `dashboard ${width}`); await picture(page, `dashboard-${width}.png`);
    const name = `Maria Silva ${width}`, child = `Ana Silva ${width}`;
    await page.goto(`${base}/cerimonial/convidados`); await page.getByRole("button", { name: "Cadastrar convidado", exact: true }).click();
    await page.getByLabel("Nome completo do responsável", { exact: true }).fill(name); await page.getByLabel("Grupo familiar", { exact: true }).fill(`Silva ${width}`); await page.getByLabel("WhatsApp", { exact: true }).fill("41999990000");
    await page.getByRole("button", { name: "Adicionar integrante", exact: true }).click(); await page.getByLabel("Nome do integrante 2", { exact: true }).fill(child); await page.getByLabel("Categoria do integrante 2", { exact: true }).selectOption("CRIANCA"); await page.getByLabel("Idade do integrante 2", { exact: true }).fill("7");
    await page.getByLabel("Restrições alimentares e alergias do integrante 2", { exact: true }).fill("Alergia a leite"); await page.getByLabel("Observações gerais", { exact: true }).fill("Chegada com a família");
    await noOverflow(page, `guest form ${width}`); await contrast(page, `guest form ${width}`); await picture(page, `cadastro-${width}.png`);
    await clickSave(page, "Salvar convidado"); await page.getByRole("button", { name: `Editar ${name}`, exact: true }).waitFor();
    let guest = await latestGuest(context, name); assert.equal(guest.members[1].age, 7);
    await page.getByLabel("Buscar nome, família ou código").fill(child); assert.equal(await page.locator("tbody tr").count(), 1);
    const publicResponse = await context.request.put(`${base}/api/backend/rsvp/confirmar`, { data: { code: guest.inviteCode, attending: true, companions: 0, version: guest.version } }); assert.equal(publicResponse.status(), 200);
    await page.getByText("1 pessoas confirmadas", { exact: true }).waitFor({ timeout: 20000 });
    guest = await latestGuest(context, name); const beforeManual = guest.version;
    await page.getByRole("button", { name: "Atualizar RSVP", exact: true }).click(); await page.getByLabel("Acompanhantes confirmados", { exact: true }).fill("1"); await page.getByLabel("Nome de quem confirmou", { exact: true }).fill("Maria"); await clickSave(page, "Salvar confirmação");
    assert.equal((await context.request.put(`${base}/api/backend/rsvp/confirmar`, { data: { code: guest.inviteCode, attending: false, companions: 0, version: beforeManual } })).status(), 409);
    await page.getByRole("button", { name: `Editar ${name}`, exact: true }).click(); assert.equal(await page.getByLabel("Idade do integrante 2", { exact: true }).inputValue(), "7"); await page.getByLabel("Observações gerais", { exact: true }).fill("Levar cadeira infantil"); await clickSave(page, "Salvar convidado");
    await contrast(page, `guest list ${width}`);
    await page.getByRole("button", { name: "Copiar lembrete", exact: true }).waitFor(); assert.match(await page.getByRole("link", { name: "WhatsApp", exact: true }).getAttribute("href"), /wa\.me\/5541/);
    passed.push(`login, permissões, cadastro familiar, idade/alergia, RSVP público automático, manual protegido e edição ${width}px`);

    await page.goto(`${base}/cerimonial/mesas`); await page.getByRole("heading", { name: "Organização das mesas", exact: true }).waitFor();
    if (!(await snapshot(context)).settings.seatPolicy) { await page.getByLabel("Como contar os lugares", { exact: true }).selectOption("RESERVE_ALLOWED"); await page.getByRole("button", { name: "Salvar regra", exact: true }).click(); await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent === "Salvar regra" && b.disabled)); }
    for (const [label, capacity] of [[`Mesa ${width}`, 2], [`Destino ${width}`, 1]]) {
      await page.getByRole("button", { name: "Cadastrar mesa", exact: true }).click(); await page.getByLabel("Nome ou número da mesa", { exact: true }).fill(label); await page.getByLabel("Capacidade máxima", { exact: true }).fill(String(capacity)); await clickSave(page, "Salvar mesa");
    }
    let state = await snapshot(context), first = state.tables.find(t => t.name === `Mesa ${width}`), destination = state.tables.find(t => t.name === `Destino ${width}`);
    const assignment = page.getByLabel(`Mesa de ${name}`, { exact: true }); await assignment.selectOption(first.id);
    await page.getByRole("heading", { name: `Mesa Mesa ${width}`, exact: true }).locator("..").getByText("0 lugares disponíveis", { exact: true }).waitFor();
    await assignment.selectOption(destination.id); await page.getByRole("alert").filter({ hasText: "não possui lugares suficientes" }).waitFor(); assert.equal((await latestGuest(context, name)).tableNumber, first.name);
    await page.getByRole("button", { name: `Editar mesa Destino ${width}`, exact: true }).click(); await page.getByLabel("Capacidade máxima", { exact: true }).fill("3"); await page.getByLabel("Posição X (%)", { exact: true }).fill("70"); await page.getByLabel("Posição Y (%)", { exact: true }).fill("60"); await page.getByLabel("Formato", { exact: true }).selectOption("RECTANGLE"); await clickSave(page, "Salvar mesa");
    await assignment.selectOption(destination.id); await page.getByRole("heading", { name: `Mesa Destino ${width}`, exact: true }).locator("..").getByText("1 lugares disponíveis", { exact: true }).waitFor();
    await page.getByRole("button", { name: `Ver integrantes de Destino ${width}`, exact: true }).click(); await page.getByRole("heading", { name: `Integrantes da mesa Destino ${width}`, exact: true }).waitFor();
    await noOverflow(page, `tables ${width}`); await contrast(page, `tables ${width}`); await picture(page, `mesas-${width}.png`); passed.push(`planta persistente, capacidade, bloqueio de excesso e transferência ${width}px`);

    await page.goto(`${base}/cerimonial/presenca`); await page.getByLabel("Buscar na lista de presença", { exact: true }).fill(child);
    assert.equal(await page.getByLabel("Filtrar chegadas", { exact: true }).inputValue(), "AGUARDANDO");
    await page.getByRole("button", { name: `Registrar chegada de ${child}`, exact: true }).click();
    await page.getByRole("button", { name: `Registrar chegada de ${child}`, exact: true }).waitFor({ state: "hidden" });
    assert.equal((await latestGuest(context, name)).members.filter(p => p.checkedInAt).length, 1);
    await page.getByRole("button", { name: "Registrar chegada da família", exact: true }).click();
    await page.getByRole("heading", { name, exact: true }).waitFor({ state: "hidden" });
    await page.getByLabel("Filtrar chegadas", { exact: true }).selectOption("PRESENTES");
    await page.getByText("2 de 2 pessoas confirmadas já chegaram.", { exact: true }).waitFor();
    page.once("dialog", d => d.accept()); await page.getByRole("button", { name: `Desfazer chegada de ${child}`, exact: true }).click(); await page.getByText("1 de 2 pessoas confirmadas já chegaram.", { exact: true }).waitFor();
    await noOverflow(page, `attendance ${width}`); await contrast(page, `attendance ${width}`); await picture(page, `presenca-${width}.png`); passed.push(`busca por acompanhante, check-in individual/familiar e reversão ${width}px`);

    await page.goto(`${base}/cerimonial/organizacao`);
    for (const [kind, tab] of [["FORNECEDOR", "Fornecedores e contatos"], ["CRONOGRAMA", "Cronograma"], ["TAREFA", "Checklist de tarefas"], ["OCORRENCIA", "Pendências e ocorrências"]]) {
      await page.getByRole("tab", { name: tab, exact: true }).click(); await page.getByRole("button", { name: "Adicionar registro", exact: true }).click();
      await page.getByLabel("Título", { exact: true }).fill(`${kind} ${width}`); await page.getByLabel("Descrição e observações", { exact: true }).fill("Informações reais no teste local, sem envios externos.");
      if (kind === "CRONOGRAMA") await page.getByLabel("Início (horário local do evento)", { exact: true }).fill("2027-04-10T15:30");
      if (kind === "FORNECEDOR") { await page.getByLabel("Telefone do contato", { exact: true }).fill("41999990000"); await page.getByLabel("Nome do contato", { exact: true }).fill("Contato local"); }
      await clickSave(page, "Salvar registro"); await page.getByRole("heading", { name: `${kind} ${width}`, exact: true }).waitFor();
      if (kind === "TAREFA") { const task = page.locator(".cer-item").filter({ has: page.getByRole("heading", { name: `${kind} ${width}`, exact: true }) }); await task.getByRole("button", { name: "Marcar como concluído", exact: true }).click(); await task.getByRole("button", { name: "Reabrir", exact: true }).waitFor(); }
    }
    await noOverflow(page, `organization ${width}`); await contrast(page, `organization ${width}`); await picture(page, `organizacao-${width}.png`); passed.push(`fornecedores, cronograma, checklist e ocorrências persistidos ${width}px`);
    await page.goto(`${base}/cerimonial/relatorios`);
    for (const format of ["PDF", "Excel"]) { const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: `Baixar ${format}`, exact: true }).click()]); const path = fileURLToPath(new URL(`relatorio-${width}.${format === "PDF" ? "pdf" : "xlsx"}`, output)); await download.saveAs(path); const bytes = await readFile(path); assert.equal(bytes.subarray(0, format === "PDF" ? 4 : 2).toString(), format === "PDF" ? "%PDF" : "PK"); }
    await page.emulateMedia({ media: "print" }); assert.equal(await page.getByRole("heading", { name: "Lista completa", exact: true }).isVisible(), true); await page.emulateMedia({ media: "screen" });
    await noOverflow(page, `reports ${width}`); await contrast(page, `reports ${width}`); await picture(page, `relatorios-${width}.png`);
    await page.goto(`${base}/cerimonial/historico`); await page.getByText("Chegada registrada", { exact: true }).first().waitFor(); await noOverflow(page, `history ${width}`); passed.push(`PDF e Excel reais, impressão e histórico de operações ${width}px`);
    // Account reset must invalidate the running operator session immediately.
    const account = (await (await owner.request.get(`${base}/api/backend/admin/cerimonial/accounts`)).json()).find(a => a.email === opEmail);
    assert.equal((await owner.request.put(`${base}/api/backend/admin/cerimonial/accounts/${account.id}`, { data: { version: account.version, active: false } })).status(), 200);
    assert.equal((await context.request.get(`${base}/api/backend/cerimonial/snapshot`)).status(), 401);
    await page.reload(); await page.waitForURL("**/cerimonial/login"); passed.push(`revogação imediata de acesso ${width}px`);
    await context.close(); await owner.close();
  }
  const result = { passed, errors, contrasts, realBackend: true, disposableDatabase: true, productionWrites: false };
  await writeFile(new URL("result.json", output), JSON.stringify(result, null, 2)); console.log(JSON.stringify(result, null, 2)); assert.deepEqual(errors, []); assert.deepEqual(contrasts, []);
} finally { await browser?.close(); server?.kill("SIGTERM"); await writeFile(new URL("server.log", output), log); await writeFile(new URL("diagnostics.json", output), JSON.stringify({ passed, errors, contrasts }, null, 2)); await writeFile(stop, "finished"); }
