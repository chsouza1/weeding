"use client";
import { Children, cloneElement, useEffect, useId, useRef, type ReactElement, type ReactNode } from "react";
export function Heading({ title, description, children }: { title: string; description: string; children?: ReactNode }) { return <div className="admin-page-heading"><div><p>Área da cerimonialista</p><h1>{title}</h1><span>{description}</span></div>{children}</div>; }
export function ErrorNotice({ error }: { error: string }) { return error ? <div className="admin-alert" role="alert">{error}</div> : null; }
export function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  const id = useId();
  return <div className={`cer-field${wide ? " cer-field--wide" : ""}`}><label htmlFor={id}>{label}</label>{cloneElement(Children.only(children) as ReactElement<{ id?: string }>, { id })}</div>;
}
export function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLElement>(null), closer = useRef(close);
  useEffect(() => { closer.current = close; }, [close]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const panel = ref.current; panel?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); closer.current(); }
      if (e.key === "Tab" && panel) {
        const nodes = [...panel.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')].filter(n => n.getClientRects().length);
        if (!nodes.length) { e.preventDefault(); return; }
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || document.activeElement === panel)) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener("keydown", key); const overflow = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return <div className="cer-dialog-backdrop"><section ref={ref} className="cer-dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}><header><h2>{title}</h2><button className="button button--secondary" type="button" aria-label="Fechar formulário" onClick={close}>Fechar</button></header>{children}</section></div>;
}
export function Pager({ page, total, size, change }: { page: number; total: number; size: number; change: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return <nav className="cer-pager" aria-label="Paginação"><button className="button button--secondary" disabled={page <= 0} onClick={() => change(page - 1)}>Anterior</button><span>{Math.min(page + 1, pages)} / {pages} · {total} registros</span><button className="button button--secondary" disabled={page >= pages - 1} onClick={() => change(page + 1)}>Próxima</button></nav>;
}
