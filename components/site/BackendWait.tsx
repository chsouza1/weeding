import { LoaderCircle } from "lucide-react";

export function BackendWait({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={compact ? "backend-wait backend-wait--compact" : "backend-wait"}
      role="status"
      aria-live="polite"
      aria-label="Carregando"
    >
      <LoaderCircle className="spin" aria-hidden="true" />
    </div>
  );
}
