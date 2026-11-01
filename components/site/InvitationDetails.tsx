"use client";

import Image from "next/image";
import { Fragment, type ReactNode, useState } from "react";
import { Check, ChevronDown, MapPin, ExternalLink } from "lucide-react";
import { mapUrl, coupleNames, receptionMapQuery } from "@/lib/event-settings";
import { guideCopy, guideLink, invitationGuide } from "@/lib/invitation-guide";
import { formatDate, normalizeTime } from "@/lib/format";
import type { SiteSettings } from "@/lib/types";

type InvitationDetailsProps = {
  settings: SiteSettings;
  guestName: string;
  attending: boolean;
  companions: number;
  responded: boolean;
  onChangeResponse: () => void;
};

export function InvitationDetails({ settings, guestName, attending, companions, responded, onChangeResponse }: InvitationDetailsProps) {
  const [venue, setVenue] = useState<"ceremony" | "reception">("ceremony");
  const guide = invitationGuide(settings);
  const hasAttire = Boolean(guide.attireTitle.trim());
  const visibleRules = guide.rules.filter((rule) => rule.visible !== false);
  const hasRules = visibleRules.length > 0;
  const copy = guideCopy(guide.copy, { convidado: guestName, casal: coupleNames(settings), horario: normalizeTime(settings.eventTime),
    acompanhantes: companions ? ` e ${companions} ${companions === 1 ? "acompanhante" : "acompanhantes"}` : "" });
  const ceremonyQuery = encodeURIComponent(settings.ceremonyLocation);
  const receptionQuery = encodeURIComponent(receptionMapQuery(settings));
  const isCeremony = venue === "ceremony";
  const venueName = isCeremony ? settings.ceremonyLocation : settings.receptionLocation;
  const mapQuery = isCeremony ? ceremonyQuery : receptionQuery;
  const mapsUrl = isCeremony
    ? `https://www.google.com/maps/search/?api=1&query=${ceremonyQuery}`
    : mapUrl(settings.receptionLocation, settings.receptionMapUrl);
  const wazeUrl = isCeremony
    ? `https://waze.com/ul?q=${ceremonyQuery}&utm_source=anne_carlos`
    : `https://waze.com/ul?q=${receptionQuery}&navigate=yes&utm_source=anne_carlos`;

  const blocks: Record<string, ReactNode> = {
    HEADING: <header className="guide-heading">
        <div>
          {copy.greeting && <p>{copy.greeting}</p>}
          {copy.title && <h2 id="invitation-guide-title">{copy.title}</h2>}
        </div>
        <div className="guide-date">
          <time dateTime={settings.eventDate}>{formatDate(settings.eventDate)}</time>
          {copy.dateNote && <span>{copy.dateNote}</span>}
        </div>
      </header>,

    PHOTO: <figure className="guide-photo">
        <Image src="/images/paroquia-sao-pedro-umbara-hd.png" alt={settings.ceremonyLocation} width={1400} height={760} sizes="(max-width: 760px) 100vw, 1080px" />
        {copy.photoCaption && <figcaption>{copy.photoCaption}</figcaption>}
      </figure>,

    DIRECTIONS: <section className="guide-journey" id="como-chegar" aria-labelledby="guide-journey-title">
        <div className="guide-places">
          <h3 id="guide-journey-title">{copy.journeyTitle}</h3>
          {copy.journeyDescription && <p>{copy.journeyDescription}</p>}
          <div className="guide-destinations" aria-label="Destino do mapa">
            <button type="button" className="guide-destination" aria-pressed={isCeremony} aria-controls="invitation-venue-map" onClick={() => setVenue("ceremony")}>
              <span className="guide-route-dot" aria-hidden="true" />
              <span><span className="guide-venue-time">{normalizeTime(settings.eventTime)} · {copy.ceremonyLabel}</span><strong>{settings.ceremonyLocation}</strong></span>
              <MapPin aria-hidden="true" />
            </button>
            <button type="button" className="guide-destination" aria-pressed={!isCeremony} aria-controls="invitation-venue-map" onClick={() => setVenue("reception")}>
              <span className="guide-route-dot" aria-hidden="true" />
              <span><span className="guide-venue-time">{copy.receptionTimeLabel} · {copy.receptionLabel}</span><strong>{settings.receptionLocation}</strong></span>
              <MapPin aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="guide-map" id="invitation-venue-map">
          <iframe title={`Mapa da ${isCeremony ? "cerimônia" : "recepção"}: ${venueName}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${mapQuery}&z=17&output=embed`} />
          <div className="guide-map-footer">
            <p aria-live="polite">{isCeremony ? copy.mapCeremonyLabel : copy.mapReceptionLabel}</p>
            <div>
              {copy.googleMapsLabel && <a href={mapsUrl} target="_blank" rel="noreferrer">{copy.googleMapsLabel} <ExternalLink aria-hidden="true" /></a>}
              {copy.wazeLabel && <a href={wazeUrl} aria-label={`${copy.wazeLabel}: ${venueName}`}>{copy.wazeLabel} <ExternalLink aria-hidden="true" /></a>}
            </div>
          </div>
        </div>
      </section>,

    NOTES: (hasAttire || hasRules) && <div className={`guide-notes${hasAttire && hasRules ? "" : " guide-notes--single"}${guide.attireFirst ? "" : " guide-notes--rules-first"}`}>
        {hasAttire && <section className="guide-attire" style={{ order: guide.attireFirst ? 0 : 1 }} id="traje" aria-labelledby="guide-attire-title">
          {copy.attireLabel && <span className="guide-section-label">{copy.attireLabel}</span>}
          <h3 id="guide-attire-title">{guide.attireTitle}</h3>
          {guide.attireDescription && <p>{guide.attireDescription}</p>}
          {guide.attireNote && <p className="guide-attire-note">{guide.attireNote}</p>}
        </section>}
        {hasRules && <section className="guide-guest-notes" id="manual" aria-labelledby="guide-notes-title">
          <h3 id="guide-notes-title">{guide.rulesTitle}</h3>
          {copy.rulesDescription && <p className="guide-rules-intro">{copy.rulesDescription}</p>}
          {visibleRules.map((rule, index) => <details key={index} open={guide.openFirstRule && index === 0}>
            <summary>{rule.title} <ChevronDown aria-hidden="true" /></summary>
            <p>{rule.description}</p>
            {guideLink(rule.linkUrl) && <a className="guide-rule-link" href={guideLink(rule.linkUrl)!} target="_blank" rel="noopener noreferrer">{rule.linkLabel || rule.title} <ExternalLink aria-hidden="true" /></a>}
          </details>)}
        </section>}
      </div>,

    RESPONSE: responded && <footer className="guide-response">
        <Check aria-hidden="true" />
        <div>
          <strong>{attending ? copy.attendingTitle : copy.declinedTitle}</strong>
          <p>{attending ? copy.attendingMessage : copy.declinedMessage}</p>
        </div>
        {copy.changeResponseLabel && <button type="button" onClick={onChangeResponse}>{copy.changeResponseLabel}</button>}
      </footer>,
    SIGNATURE: copy.signature && <p className="guide-signature signature">{copy.signature}</p>,
  };

  return <section className="invitation-guide" id="detalhes-convite" aria-label={copy.title || "Informações do casamento"}>
    {guide.sections.filter((block) => block.visible).map((block) => <Fragment key={block.id}>{blocks[block.id]}</Fragment>)}
  </section>;
}
