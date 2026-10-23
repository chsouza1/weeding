import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { confirmedPeople } from "../lib/guest-count.ts";
import { exportGuestsCsv, importGuestsCsv } from "../lib/guest-csv.ts";
import { allowedMediaUrl } from "../lib/media-url.ts";
import { coupleNames, eventTitle, mapUrl } from "../lib/event-settings.ts";
import { restoreAlbumSession } from "../lib/album-session.ts";
import { watchPayment } from "../lib/payment-polling.ts";

test("três integrantes cadastrados e zero acompanhantes confirmados contam uma presença", () => {
  assert.equal(confirmedPeople({ rsvpStatus: "CONFIRMADO", confirmedCompanions: 0, members: [{}, {}, {}] }), 1);
  assert.equal(confirmedPeople({ rsvpStatus: "CONFIRMADO", confirmedCompanions: 2 }), 3);
  assert.equal(confirmedPeople({ rsvpStatus: "RECUSADO", confirmedCompanions: 0 }), 0);
});

test("CSV preserva vírgulas, aspas, quebras de linha, integrantes e mesa", () => {
  const guest = { name: 'Família "Silva", Oliveira\nConvidados', phone: "+5541999999999", email: "a@example.com", tableNumber: '08, "jardim"', rsvpStatus: "CONFIRMADO", confirmedCompanions: 0,
    members: [{ name: 'Maria, "Ana"', category: "ADULTO" }, { name: "João; Pedro", category: "CRIANCA" }] };
  const [imported] = importGuestsCsv(exportGuestsCsv([guest]));
  assert.equal(imported.name, guest.name);
  assert.equal(imported.tableNumber, guest.tableNumber);
  assert.deepEqual(imported.members, guest.members);
  assert.equal(imported.allowedCompanions, 1);
  assert.equal(imported.rsvpStatus, undefined);
});

test("CSV inválido ou sem identificação é rejeitado antes de enviar ao backend", () => {
  assert.throws(() => importGuestsCsv('Identificação,Telefone\n"aspas sem fechar,123'), /CSV inválido/);
  assert.throws(() => importGuestsCsv("Outro,Telefone\nNome,123"), /Identificação/);
});

test("endereços de mídia seguem a CSP e rejeitam domínios e credenciais inesperados", () => {
  const origin = "https://casamento.example";
  assert.equal(allowedMediaUrl("https://account.r2.cloudflarestorage.com/bucket/photo.jpg", origin), true);
  assert.equal(allowedMediaUrl(`${origin}/photo.jpg`, origin), true);
  assert.equal(allowedMediaUrl("https://res.cloudinary.com/legacy/image.jpg", origin), true);
  for (const url of ["https://outro.example/image.jpg", "https://account.r2.cloudflarestorage.com.evil.test/a.jpg", "http://account.r2.cloudflarestorage.com/a.jpg", "https://user:pass@casamento.example/image.jpg", "javascript:alert(1)"]) {
    assert.equal(allowedMediaUrl(url, origin), false, url);
  }
});

test("título, nomes e mapas são derivados da configuração editável", () => {
  const settings = { brideName: "Luisa", groomName: "Miguel", eventDate: "2028-06-12" };
  assert.equal(coupleNames(settings), "Luisa e Miguel");
  assert.equal(eventTitle(settings), "Luisa e Miguel — 12.06.28");
  assert.equal(eventTitle(null), "Nosso casamento");
  assert.match(mapUrl("Novo local, Curitiba"), /Novo%20local%2C%20Curitiba/);
});

test("polling para após vinte tentativas e avisa o limite", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0; let stopped = 0;
  const cleanup = watchPayment(async () => { calls++; return { status: "PENDING" }; }, () => {}, () => {}, () => stopped++);
  await setImmediate();
  for (let i = 0; i < 30; i++) { t.mock.timers.tick(3000); await setImmediate(); }
  assert.equal(calls, 20); assert.equal(stopped, 1);
  cleanup();
});

test("cleanup do polling limpa timer e aborta requisição sem atualizar a tela", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0; let updates = 0; let signal; let finish;
  const cleanup = watchPayment((currentSignal) => { calls++; signal = currentSignal; return new Promise((resolve) => { finish = resolve; }); }, () => updates++, () => {}, () => {});
  cleanup();
  finish({ status: "PENDING" }); await setImmediate();
  t.mock.timers.tick(60000); await setImmediate();
  assert.equal(signal.aborted, true); assert.equal(calls, 1); assert.equal(updates, 0);
  const cleanupTimer = watchPayment(async () => { calls++; return { status: "PENDING" }; }, () => {}, () => {}, () => {});
  await setImmediate(); cleanupTimer(); t.mock.timers.tick(60000); await setImmediate();
  assert.equal(calls, 2);
});

test("pagamento confirmado encerra o polling imediatamente", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  const cleanup = watchPayment(async () => { calls++; return { status: "PAID" }; }, () => {}, () => {}, () => assert.fail("não deve atingir o limite"));
  await setImmediate(); t.mock.timers.tick(60000); await setImmediate();
  assert.equal(calls, 1); cleanup();
});


test("sessão do álbum expirada ou revogada pede um novo convite", async () => {
  const stored = JSON.stringify({ token: "token", csrfToken: "csrf", profile: { displayName: "Maria" } });
  for (const status of [401, 403]) {
    const result = await restoreAlbumSession(stored, async () => { throw { status }; });
    assert.equal(result.session, null);
  }
});

test("indisponibilidade temporária do álbum preserva a sessão válida do aparelho", async () => {
  const session = { token: "token", csrfToken: "csrf", profile: { displayName: "Maria" } };
  const result = await restoreAlbumSession(JSON.stringify(session), async () => { throw { status: 503 }; });
  assert.deepEqual(result.session, session);
  assert.equal(result.unavailable, true);
});

test("sessão local malformada é descartada sem consulta ao servidor", async () => {
  let calls = 0;
  for (const stored of [null, "not-json", "null", "{}", '{"token":123}']) {
    const result = await restoreAlbumSession(stored, async () => { calls++; });
    assert.equal(result.session, null);
  }
  assert.equal(calls, 0);
});
