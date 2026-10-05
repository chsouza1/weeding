"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const RETRY_MS = 4000;

export function useBackendQuery<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [waiting, setWaiting] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    const load = () => {
      apiFetch<T>(path)
        .then((value) => {
          if (cancelled) return;
          setData(value);
          setWaiting(false);
        })
        .catch(() => {
          if (cancelled) return;
          setWaiting(true);
          timer = window.setTimeout(load, RETRY_MS);
        });
    };

    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [path]);

  return { data, waiting };
}
