import type { CheckoutStatus } from "./types";

export function watchPayment(
  load: (signal: AbortSignal) => Promise<CheckoutStatus>,
  onStatus: (status: CheckoutStatus) => void,
  onError: () => void,
  onLimit: () => void,
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempts = 0;
  const check = async () => {
    if (controller.signal.aborted) return;
    attempts++;
    try {
      const status = await load(controller.signal);
      if (controller.signal.aborted) return;
      onStatus(status);
      if (["PAID", "REFUNDED", "CANCELLED", "EXPIRED"].includes(status.status)) return;
    } catch {
      if (controller.signal.aborted) return;
      onError();
    }
    if (attempts >= 20) { onLimit(); return; }
    timer = setTimeout(check, 3000);
  };
  void check();
  return () => { controller.abort(); clearTimeout(timer); };
}
