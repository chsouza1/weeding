"use client";

import { useEffect, useMemo, useState } from "react";

type Remaining = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function calculate(target: Date): Remaining {
  const difference = Math.max(0, target.getTime() - Date.now());
  return {
    days: Math.floor(difference / 86_400_000),
    hours: Math.floor((difference / 3_600_000) % 24),
    minutes: Math.floor((difference / 60_000) % 60),
    seconds: Math.floor((difference / 1_000) % 60),
  };
}

export function Countdown({
  eventDate,
  eventTime,
}: {
  eventDate: string;
  eventTime: string;
}) {
  const normalizedTime = eventTime?.slice(0, 5) || "16:00";
  const target = useMemo(
    () => new Date(`${eventDate}T${normalizedTime}:00-03:00`),
    [eventDate, normalizedTime],
  );
  const [remaining, setRemaining] = useState<Remaining | null>(null);

  useEffect(() => {
    const tick = () => setRemaining(calculate(target));
    tick();
    const timer = window.setInterval(tick, 1_000);
    return () => window.clearInterval(timer);
  }, [target]);

  return (
    <div className="countdown" aria-label="Contagem regressiva para o grande dia">
      {(
        [
          ["dias", remaining?.days],
          ["horas", remaining?.hours],
          ["minutos", remaining?.minutes],
          ["segundos", remaining?.seconds],
        ] as const
      ).map(([label, value]) => (
        <div key={label}>
          <strong>{value == null ? "––" : String(value).padStart(2, "0")}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
