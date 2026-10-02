"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, ChevronDown, MapPin, ExternalLink } from "lucide-react";
import { receptionMapUrl } from "@/lib/event-location";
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
  const ceremonyQuery = encodeURIComponent(settings.ceremonyLocation);
  const receptionQuery = new URL(receptionMapUrl).searchParams.get("q") ?? "";
  const isCeremony = venue === "ceremony";
  const venueName = isCeremony ? settings.ceremonyLocation : settings.receptionLocation;
  const mapQuery = isCeremony ? ceremonyQuery : encodeURIComponent(receptionQuery);
  const mapsUrl = isCeremony
    ? `https://www.google.com/maps/search/?api=1&query=${ceremonyQuery}`
    : receptionMapUrl;
  const wazeUrl = isCeremony
    ? `https://waze.com/ul?q=${ceremonyQuery}&utm_source=anne_carlos`
    : `https://waze.com/ul?ll=${encodeURIComponent(receptionQuery)}&navigate=yes&utm_source=anne_carlos`;

  return (
    <section className="invitation-guide" id="detalhes-convite" aria-labelledby="invitation-guide-title">
      <header className="guide-heading">
        <div>
          <p>Para {guestName}, com carinho.</p>
          <h2 id="invitation-guide-title">O nosso dia.</h2>
        </div>
        <div className="guide-date">
          <time dateTime={settings.eventDate}>{formatDate(settings.eventDate)}</time>
          <span>Às {normalizeTime(settings.eventTime)} · Após a cerimônia, vamos celebrar!</span>
        </div>
      </header>

      <figure className="guide-photo">
        <Image src="/images/paroquia-sao-pedro-umbara-hd.png" alt="Fachada da Paróquia São Pedro do Umbará, local da cerimônia" width={1400} height={760} sizes="(max-width: 760px) 100vw, 1080px" />
        <figcaption>É aqui que começa o nosso sim.</figcaption>
      </figure>

      <section className="guide-journey" id="como-chegar" aria-labelledby="guide-journey-title">
        <div className="guide-places">
          <h3 id="guide-journey-title">Da cerimônia à festa</h3>
          <p>Dois lugares, um dia para guardar. Escolha o destino para ver a rota.</p>
          <div className="guide-destinations" aria-label="Destino do mapa">
            <button type="button" className="guide-destination" aria-pressed={isCeremony} aria-controls="invitation-venue-map" onClick={() => setVenue("ceremony")}>
              <span className="guide-route-dot" aria-hidden="true" />
              <span><span className="guide-venue-time">{normalizeTime(settings.eventTime)} · Cerimônia</span><strong>{settings.ceremonyLocation}</strong></span>
              <MapPin aria-hidden="true" />
            </button>
            <button type="button" className="guide-destination" aria-pressed={!isCeremony} aria-controls="invitation-venue-map" onClick={() => setVenue("reception")}>
              <span className="guide-route-dot" aria-hidden="true" />
              <span><span className="guide-venue-time">Após a cerimônia · Recepção</span><strong>{settings.receptionLocation}</strong></span>
              <MapPin aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="guide-map" id="invitation-venue-map">
          <iframe title={`Mapa da ${isCeremony ? "cerimônia" : "recepção"}: ${venueName}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${mapQuery}&z=17&output=embed`} />
          <div className="guide-map-footer">
            <p aria-live="polite">Como chegar à {isCeremony ? "cerimônia" : "recepção"}</p>
            <div>
              <a href={mapsUrl} target="_blank" rel="noreferrer">Google Maps <ExternalLink aria-hidden="true" /></a>
              <a href={wazeUrl} aria-label={`Abrir ${isCeremony ? "cerimônia" : "recepção"} no Waze`}>Waze <ExternalLink aria-hidden="true" /></a>
            </div>
          </div>
        </div>
      </section>

      <div className="guide-notes">
        <section className="guide-attire" id="traje" aria-labelledby="guide-attire-title">
          <span className="guide-section-label">O que vestir</span>
          <h3 id="guide-attire-title">Esporte fino</h3>
          <p>Elegância com conforto para acompanhar a cerimônia e aproveitar a festa.</p>
          <p className="guide-attire-note">Prefira tons suaves. Branco e off-white ficam reservados aos noivos.</p>
        </section>
        <section className="guide-guest-notes" id="manual" aria-labelledby="guide-notes-title">
          <h3 id="guide-notes-title">Antes de sair de casa</h3>
          <details open>
            <summary>Com quanto tempo de antecedência chegar? <ChevronDown aria-hidden="true" /></summary>
            <p>Chegue com 30 minutos de antecedência para se acomodar com tranquilidade antes da cerimônia.</p>
          </details>
          <details>
            <summary>E durante a cerimônia? <ChevronDown aria-hidden="true" /></summary>
            <p>Mantenha o celular no silencioso para aproveitar esse momento com a gente.</p>
          </details>
        </section>
      </div>

      {responded && <footer className="guide-response">
        <Check aria-hidden="true" />
        <div>
          <strong>{attending ? "Sua presença está confirmada" : "Sua resposta foi registrada"}</strong>
          <p>{attending ? `${guestName}${companions ? ` e ${companions} ${companions === 1 ? "acompanhante" : "acompanhantes"}` : ""}. Esperamos por você!` : "Agradecemos por avisar. Sentiremos sua falta."}</p>
        </div>
        <button type="button" onClick={onChangeResponse}>Alterar resposta</button>
      </footer>}
      <Image className="guide-signature" src="/images/anne-carlos-logo.svg" alt="Com carinho, Anne & Carlos" width={240} height={40} />
    </section>
  );
}
