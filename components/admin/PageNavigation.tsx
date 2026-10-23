"use client";

export function PageNavigation({ page, totalPages, disabled = false, onChange }: {
  page: number; totalPages: number; disabled?: boolean; onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return <nav className="admin-form-actions" aria-label="Paginação">
    <button className="button button--secondary" type="button" disabled={disabled || page === 0} onClick={() => onChange(page - 1)}>Anterior</button>
    <span aria-live="polite">Página {page + 1} de {totalPages}</span>
    <button className="button button--secondary" type="button" disabled={disabled || page + 1 >= totalPages} onClick={() => onChange(page + 1)}>Próxima</button>
  </nav>;
}
