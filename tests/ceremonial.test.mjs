import assert from "node:assert/strict";
import test from "node:test";
import { arrived, careNotes, confirmed, confirmedWithoutTable, eventClock, filteredGuests, nextScheduleItem, pendingGuests, rsvpReminder, tableIssues, whatsapp, dateTime } from "../lib/ceremonial-utils.ts";
const guest = { id:"g", name:"João", familyName:"Silva", inviteCode:"CODE1234", phone:null, allowedCompanions:3, confirmedCompanions:0, rsvpStatus:"CONFIRMADO", members:[{name:"José",checkedInAt:null},{name:"Maria",checkedInAt:"2027-04-10T20:00:00Z"}] };
test("painel conta apenas acompanhantes confirmados e chegadas registradas",()=>{
  assert.equal(confirmed(guest),1); assert.equal(arrived(guest),1);
  assert.equal(confirmed({...guest,confirmedCompanions:2}),3);
  assert.equal(confirmed({...guest,rsvpStatus:"RECUSADO",confirmedCompanions:2}),0);
});
test("busca ignora acentos e encontra responsáveis, famílias e acompanhantes",()=>{
  for(const query of ["joao","jose","silva","CODE1234"]) assert.equal(filteredGuests([guest],query,"TODOS").length,1);
  assert.equal(filteredGuests([guest],"silva","PENDENTE").length,0);
});
test("ordenação por família não altera a lista recebida do servidor",()=>{
  const rows=[{...guest,id:"b",name:"Ana",familyName:"Zagalo"},{...guest,id:"a",name:"Zélia",familyName:"Alves"}];
  assert.deepEqual(filteredGuests(rows,"","TODOS","family").map(g=>g.id),["a","b"]);
  assert.deepEqual(rows.map(g=>g.id),["b","a"]);
});
test("atalhos WhatsApp validam o número e completam o DDI brasileiro",()=>{
  assert.equal(whatsapp("(41) 99999-0000"),"https://wa.me/5541999990000");
  assert.equal(whatsapp("+55 41 99999-0000"),"https://wa.me/5541999990000");
  assert.equal(whatsapp("123"),null); assert.equal(whatsapp(null),null);
});
test("datas de confirmação são exibidas no horário de São Paulo",()=>{
  assert.match(dateTime("2027-04-10T19:00:00Z"),/10\/04\/2027.*16:00/);
  assert.equal(dateTime(null),"—");
});
test("lembrete de RSVP leva o convidado ao código público",()=>{
  const text = rsvpReminder({ name:"Maria Silva", inviteCode:"ABC123" }, "Annelise e Carlos", "https://casamento.test");
  assert.match(text, /Maria Silva/);
  assert.match(text, /Annelise e Carlos/);
  assert.match(text, /https:\/\/casamento\.test\/rsvp/);
  assert.match(text, /ABC123/);
});
test("visão geral separa respostas, mesas, cuidados e o próximo horário",()=>{
  const pending = { ...guest, id:"p", name:"Bruno", rsvpStatus:"PENDENTE", tableNumber:null };
  const loose = { ...guest, id:"l", name:"Carla", rsvpStatus:"CONFIRMADO", tableNumber:"  " };
  const seated = { ...guest, id:"s", name:"Diana", rsvpStatus:"CONFIRMADO", tableNumber:"1", dietaryRestrictions:"", accessibilityNeeds:"", members:[{ id:"ana", name:"Ana", dietaryRestrictions:"Alergia a leite", accessibilityNeeds:"", checkedInAt:null }] };
  const declined = { ...guest, id:"r", name:"Eva", rsvpStatus:"RECUSADO", tableNumber:null, dietaryRestrictions:"Glúten", accessibilityNeeds:"", members:[] };
  assert.deepEqual(pendingGuests([seated, pending]).map(item => item.id), ["p"]);
  assert.deepEqual(confirmedWithoutTable([pending, loose, seated]).map(item => item.id), ["l"]);
  assert.deepEqual(careNotes([seated, declined]).map(item => item.detail), ["Alergia a leite"]);
  assert.equal(tableIssues(null, [{ id:"t", name:"A", capacity:null, occupied:null }]).length, 2);
  assert.deepEqual(tableIssues("CONFIRMED_ONLY", [{ id:"t", name:"A", capacity:4, occupied:6 }]).map(item => item.id), ["t"]);
  assert.equal(tableIssues("CONFIRMED_ONLY", [{ id:"t", name:"A", capacity:8, occupied:6 }]).length, 0);
  assert.equal(eventClock("2027-04-10T16:00"), "10/04/2027 às 16:00");
  const next = nextScheduleItem([
    { id:"old", kind:"CRONOGRAMA", startsAt:"2027-04-10T15:30", endsAt:null, status:"PENDENTE" },
    { id:"done", kind:"CRONOGRAMA", startsAt:"2027-04-10T16:00", endsAt:null, status:"CONCLUIDO" },
    { id:"new", kind:"CRONOGRAMA", startsAt:"2027-04-10T18:00", endsAt:"2027-04-10T19:00", status:"PENDENTE" },
  ], new Date("2027-04-10T16:30:00"));
  assert.equal(next.item.id, "new");
  assert.equal(next.phase, "proximo");
  const live = nextScheduleItem([
    { id:"now", kind:"CRONOGRAMA", startsAt:"2027-04-10T16:00", endsAt:"2027-04-10T17:00", status:"EM_ANDAMENTO" },
    { id:"later", kind:"CRONOGRAMA", startsAt:"2027-04-10T18:00", endsAt:null, status:"PENDENTE" },
  ], new Date("2027-04-10T16:30:00"));
  assert.equal(live.phase, "agora");
});
