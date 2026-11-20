import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { guideCopy, guideLink, guideText, invitationGuide } from "../lib/invitation-guide.ts";
import { confirmedPeople } from "../lib/guest-count.ts";
import { exportGuestsCsv, importGuestsCsv } from "../lib/guest-csv.ts";
import { allowedMediaUrl } from "../lib/media-url.ts";
import { coupleNames, eventTitle, mapUrl, allowedReceptionMapUrl, receptionMapQuery } from "../lib/event-settings.ts";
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


test("tipos de convite sobrevivem ao CSV e arquivos antigos continuam compatíveis", () => {
  for (const invitationType of ["FISICO", "VIRTUAL", "NAO_DEFINIDO"]) {
    const [guest] = importGuestsCsv(exportGuestsCsv([{ name: "Família Teste", invitationType, rsvpStatus: "PENDENTE", confirmedCompanions: 0 }]));
    assert.equal(guest.invitationType, invitationType);
  }
  assert.equal(importGuestsCsv("Nome,Telefone\nMaria,+5541999999999")[0].invitationType, "NAO_DEFINIDO");
  assert.throws(() => importGuestsCsv("Nome,Tipo de convite\nMaria,OUTRO"), /Tipo de convite inválido/);
});

test("rota da recepção usa o destino exato e não o centro da câmera do Maps", () => {
  const receptionMapUrl = "https://www.google.com/maps/place/Ch%C3%A1cara+Armin/@-25.8639955,-49.3194227,17z/data=!3d-25.8640003!4d-49.3168478";
  const settings = { receptionLocation: "Chácara dos Armin – Mandirituba/PR", receptionMapUrl };
  assert.equal(mapUrl(settings.receptionLocation, receptionMapUrl), receptionMapUrl);
  assert.equal(receptionMapQuery(settings), "-25.8640003,-49.3168478");
  assert.equal(receptionMapQuery({ receptionLocation: "Outro local" }), "Outro local");
  assert.equal(allowedReceptionMapUrl("https://maps.app.goo.gl/ojvBHMAqh6a7vxW47"), true);
  for (const url of ["javascript:alert(1)", "https://www.google.com.evil.test/maps/", "https://user:pass@www.google.com/maps/", "http://www.google.com/maps/", "https://www.google.com:444/maps/"]) {
    assert.equal(allowedReceptionMapUrl(url), false);
    assert.equal(mapUrl("Chácara", url), mapUrl("Chácara"));
  }
});


test("mapas do Bostelmann usam o endereço novo quando não há coordenadas de um pin", () => {
  const receptionLocation = "Bostelmann Eventos – Unnamed Road, Mandirituba - PR, 83800-000";
  const receptionMapUrl = "https://www.google.com/maps/search/?api=1&query=Bostelmann%20Eventos%2C%20Unnamed%20Road%2C%20Mandirituba%20-%20PR%2C%2083800-000";
  assert.equal(allowedReceptionMapUrl(receptionMapUrl), true);
  assert.equal(mapUrl(receptionLocation, receptionMapUrl), receptionMapUrl);
  assert.equal(receptionMapQuery({ receptionLocation, receptionMapUrl }), receptionLocation);
  assert.match(mapUrl(receptionLocation), /Bostelmann%20Eventos/);
});

test("convite antigo mantém as orientações atuais e uma lista apagada não reaparece", () => {
  assert.equal(invitationGuide({}).attireTitle, "Esporte fino");
  assert.equal(invitationGuide(null).rules.length, 2);
  const edited = { attireTitle: "", attireDescription: "", attireNote: "", rulesTitle: "Orientações", rules: [] };
  const shown = invitationGuide({ invitationGuide: edited });
  assert.equal(shown.attireTitle, ""); assert.deepEqual(shown.rules, []);
});


test("textos vazios, ordem e visibilidade personalizados não retornam aos padrões", () => {
  const saved = { ...invitationGuide(null), copy: { title: "Nossa celebração", attireLabel: "", attireMenuLabel: "Roupa" },
    sections: [...invitationGuide(null).sections].reverse().map((block) => ({ ...block, visible: block.id !== "PHOTO" })), openFirstRule: false, attireFirst: false };
  const guide = invitationGuide({ invitationGuide: saved });
  assert.equal(guide.copy.title, "Nossa celebração"); assert.equal(guide.copy.attireLabel, "");
  assert.deepEqual(guide.sections, saved.sections); assert.equal(guide.openFirstRule, false); assert.equal(guide.attireFirst, false);
});

test("personalização de textos substitui somente os marcadores conhecidos", () => {
  const values = { convidado: "Maria", casal: "Annelise e Carlos", horario: "16:00", acompanhantes: " e 1 acompanhante" };
  assert.equal(guideText("Olá, {convidado}! {casal} espera você às {horario}. {outro}", values), "Olá, Maria! Annelise e Carlos espera você às 16:00. {outro}");
  assert.equal(guideCopy(invitationGuide(null).copy, values).greeting, "Para Maria, com carinho.");
});

test("links de regras aceitam HTTPS e rejeitam execução de código e credenciais", () => {
  assert.equal(guideLink("https://example.com/rota"), "https://example.com/rota");
  for (const url of [null, "", "javascript:alert(1)", "http://example.com", "https://user:pass@example.com", "https://"]) assert.equal(guideLink(url), null);
});
