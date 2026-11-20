import assert from "node:assert/strict";
import test from "node:test";
import { arrived, confirmed, filteredGuests, whatsapp, dateTime } from "../lib/ceremonial-utils.ts";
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
