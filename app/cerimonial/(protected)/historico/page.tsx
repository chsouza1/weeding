"use client";
import { useEffect, useState } from "react";
import { useCeremonial } from "@/components/cerimonial/CeremonialShell";
import { ErrorNotice, Heading } from "@/components/cerimonial/Controls";
import { ceremonialApi, dateTime, type CeremonyAudit } from "@/lib/ceremonial";
export default function History() {
  const { data } = useCeremonial(); const [records, setRecords] = useState<CeremonyAudit[]>([]), [page, setPage] = useState(0), [error, setError] = useState("");
  useEffect(() => { const controller = new AbortController(); ceremonialApi<CeremonyAudit[]>(`history?page=${page}&size=50`, { signal: controller.signal }).then(value => { setRecords(value); setError(""); }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Não foi possível carregar o histórico."); }); return () => controller.abort(); }, [page, data?.settings.revision]);
  return <><Heading title="Histórico de alterações" description="Registros de operações no painel e de confirmações feitas pelo site." /><ErrorNotice error={error} /><section className="admin-panel cer-panel"><ul className="cer-history">{records.map(a => <li key={a.id}><strong>{a.action}</strong><span>{a.entityLabel}</span><span>Registrado por {a.actor}</span><small>{dateTime(a.createdAt)}</small></li>)}</ul>{!records.length && <p>Nenhum registro nesta página.</p>}<nav className="cer-pager" aria-label="Páginas do histórico"><button className="button button--secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Anterior</button><span>Página {page + 1}</span><button className="button button--secondary" disabled={records.length < 50} onClick={() => setPage(p => p + 1)}>Próxima</button></nav></section></>;
}
