"use client";

import { useEventSettings } from "./EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { formatDate, normalizeTime } from "@/lib/format";

function lines(text: string): string[] {
  const result: string[] = [];
  for (const word of text.split(/\s+/)) {
    if (!result.length || result[result.length - 1].length + word.length > 31) result.push(word);
    else result[result.length - 1] += ` ${word}`;
  }
  return result;
}

export function InvitationCard() {
  const { settings } = useEventSettings();
  const names = coupleNames(settings);
  return <svg className="invitation-art" viewBox="0 0 397 559" role="img" aria-label={`Convite de ${names}`}>
    <title>Convite de {names}</title>
    <rect width="397" height="559" fill="#fbfaf5" />
    <rect x="19" y="19" width="359" height="521" rx="110" fill="none" stroke="#ad8d5d" />
    <rect x="26" y="26" width="345" height="507" rx="104" fill="none" stroke="#ad8d5d" strokeWidth="0.4" />
    <g fill="#75866c" opacity="0.65">
      {[0, 1, 2, 3, 4].map((index) => <g key={index} transform={`translate(${55 + index * 8} ${119 - index * 12}) rotate(${-40 + index * 10})`}>
        <ellipse rx="5" ry="15" /><ellipse cx="12" cy="8" rx="4" ry="12" transform="rotate(50 12 8)" />
      </g>)}
    </g>
    <g textAnchor="middle" fill="#284235" fontFamily="Georgia, serif">
      <text x="198.5" y="145" fontSize="13" letterSpacing="3">NOSSO CASAMENTO</text>
      <text x="198.5" y="210" fontSize={Math.min(34, 400 / Math.max(settings?.brideName.length ?? 10, 1))}>{settings?.brideName ?? ""}</text>
      <text x="198.5" y="245" fontSize="26" fill="#ad8d5d">&amp;</text>
      <text x="198.5" y="286" fontSize={Math.min(34, 400 / Math.max(settings?.groomName.length ?? 10, 1))}>{settings?.groomName ?? ""}</text>
      <text x="198.5" y="337" fontSize="11">CONVIDAM PARA CELEBRAR ESTE DIA</text>
      {settings && <>
        <text x="198.5" y="371" fontSize="15">{formatDate(settings.eventDate)}</text>
        <text x="198.5" y="398" fontSize="13">Às {normalizeTime(settings.eventTime)}</text>
        {lines(settings.ceremonyLocation).slice(0, 4).map((line, index) => <text key={index} x="198.5" y={431 + index * 17} fontSize="12">{line}</text>)}
      </>}
      <text x="198.5" y="510" fontSize="11" fontStyle="italic">Com carinho, esperamos você.</text>
    </g>
  </svg>;
}
