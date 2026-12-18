import { useMemo, useState, type ReactNode } from "react";
import { cardPortraitPaths } from "../shared/cardPortraits";

const assetBase = `${import.meta.env.BASE_URL}assets/cards/`;

type CardTooltipProps = {
  cardId: string;
  label: string;
  /** CHARACTER.* when skew is narrowed; omit when unknown. */
  characterId?: string;
  children: ReactNode;
};

export function CardTooltip({
  cardId,
  label,
  characterId,
  children,
}: CardTooltipProps) {
  const candidates = useMemo(
    () =>
      cardPortraitPaths(cardId, characterId).map(
        (rel) => `${assetBase}${rel}`,
      ),
    [cardId, characterId],
  );
  const [urlIndex, setUrlIndex] = useState(0);
  const src = candidates[urlIndex];

  return (
    <span className="card-tooltip-host">
      {children}
      <span className="card-tooltip" role="tooltip">
        {src ? (
          <img
            className="card-tooltip-img"
            src={src}
            alt={label}
            onError={() =>
              setUrlIndex((i) => (i + 1 < candidates.length ? i + 1 : i))
            }
          />
        ) : (
          <span className="card-tooltip-fallback">{label}</span>
        )}
      </span>
    </span>
  );
}