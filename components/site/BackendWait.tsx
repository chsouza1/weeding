export function BackendWait({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "backend-wait backend-wait--compact" : "backend-wait"}
      role="status"
      aria-live="polite"
    >
      {!compact && (
        <img src="/images/casorio-monogram.png" alt="" />
      )}
      <p>Aguardando resposta do backend...</p>
    </div>
  );
}
