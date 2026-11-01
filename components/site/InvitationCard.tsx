"use client";

import Image from "next/image";
import { useEventSettings } from "./EventProvider";
import { coupleNames } from "@/lib/event-settings";
import { formatDate, normalizeTime } from "@/lib/format";

export function InvitationCard() {
  const { settings } = useEventSettings();
  if (!settings) return <p className="invitation-card-loading" role="status">Preparando os detalhes do convite…</p>;
  const date = formatDate(settings.eventDate).replace(/ de (\p{L})/u, (_, letter: string) => ` de ${letter.toUpperCase()}`);
  const ceremony = settings.ceremonyLocation.replace(/[.。]$/, "");
  const reception = settings.receptionLocation.replace(/ – /g, ", ").replace(/\/PR$/, "-PR").replace(/[.。]$/, "");

  return (
    <article className="invitation-art" aria-label={`Convite de ${coupleNames(settings)}`}>
      <Image className="invitation-crest" src="/images/casorio-monogram.png" alt="Brasão do casal" width={132} height={132} />
      <blockquote className="invitation-verse">
        <p>“Para que todos vejam, e saibam, e considerem, e juntamente entendam que a mão do Senhor fez isso”</p>
        <cite>Isaías 41:20</cite>
      </blockquote>
      <h2 className="invitation-names">{coupleNames(settings)}</h2>
      <p className="invitation-blessing">Com a benção de Deus e de seus pais, convidam para a celebração de seu casamento.</p>
      <p className="invitation-date"><time dateTime={`${settings.eventDate}T${normalizeTime(settings.eventTime)}`}>{date}, às {normalizeTime(settings.eventTime)}</time></p>
      <div className="invitation-locations">
        <p>Na {ceremony}.</p>
        <p>Após a cerimônia, os convidados serão recepcionados na {reception}.</p>
      </div>
    </article>
  );
}
