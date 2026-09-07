"use client";

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useRef,
} from "react";

type SpotlightCardProps = {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
};

type SpotlightVariables = CSSProperties & {
  "--spotlight-color": string;
};

/**
 * Adapted from React Bits' Spotlight Card component.
 * https://www.reactbits.dev/components/spotlight-card
 */
export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(173, 141, 93, 0.18)",
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mouse-x", `${event.clientX - rect.left}px`);
    card.style.setProperty("--mouse-y", `${event.clientY - rect.top}px`);
  };

  return (
    <article
      ref={cardRef}
      className={`spotlight-card ${className}`.trim()}
      onMouseMove={handleMouseMove}
      style={{ "--spotlight-color": spotlightColor } as SpotlightVariables}
    >
      {children}
    </article>
  );
}
