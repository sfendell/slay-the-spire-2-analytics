import {
  cardDescriptionResolved,
  cardTitle,
  parseCardDescription,
} from "../shared/cardLocalization";
import { cardStatsForId } from "../shared/cardStats";
import { cardPoolForId } from "../shared/cardCategories";
import {
  cardFrameKind,
  cardPortraitUrl,
  normalizeCardId,
} from "../shared/cardPreview";

type CardPreviewProps = {
  cardId: string;
  className?: string;
};

function poolClass(pool: ReturnType<typeof cardPoolForId>): string {
  return pool ?? "colorless";
}

/** Compact card tooltip: opaque panel, simple borders, compressed portrait. */
export function CardPreview({ cardId, className = "" }: CardPreviewProps) {
  const id = normalizeCardId(cardId);
  const frameKind = cardFrameKind(id);
  const pool = cardPoolForId(id);
  const portrait = cardPortraitUrl(id);
  const title = cardTitle(id);
  const stats = cardStatsForId(id);
  const desc = parseCardDescription(cardDescriptionResolved(id));
  const energy = stats?.energy ?? null;

  return (
    <div
      className={`card-preview card-preview--${frameKind} card-preview--pool-${poolClass(pool)} ${className}`.trim()}
      aria-label={title}
    >
      <div className="card-preview-energy" aria-hidden>
        {energy != null ? <span className="card-preview-energy-cost">{energy}</span> : null}
      </div>
      <div className="card-preview-portrait-wrap">
        {portrait ? (
          <img
            className="card-preview-portrait"
            src={portrait}
            alt=""
            draggable={false}
            loading="lazy"
          />
        ) : (
          <div className="card-preview-portrait card-preview-portrait--empty" />
        )}
      </div>
      <p className="card-preview-title">{title}</p>
      <div className="card-preview-description">
        {desc.map((seg, i) =>
          seg.gold ? (
            <span key={i} className="card-preview-gold">
              {seg.text}
            </span>
          ) : (
            <span key={i}>{seg.text}</span>
          ),
        )}
      </div>
    </div>
  );
}