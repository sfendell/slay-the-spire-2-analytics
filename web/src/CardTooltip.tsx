import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CardPreview } from "./CardPreview";

type CardTooltipProps = {
  cardId: string;
  children: ReactNode;
};

export function CardTooltip({ cardId, children }: CardTooltipProps) {
  const tooltipId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const updatePosition = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cardW = 260;
    const cardH = 420;
    let x = r.right + 12;
    let y = r.top + r.height / 2 - cardH / 2;
    if (x + cardW > window.innerWidth - 8) {
      x = r.left - cardW - 12;
    }
    x = Math.max(8, Math.min(x, window.innerWidth - cardW - 8));
    y = Math.max(8, Math.min(y, window.innerHeight - cardH - 8));
    setPos({ x, y });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onScroll = () => updatePosition();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={anchorRef}
      className="card-tooltip-anchor"
      onMouseEnter={() => {
        updatePosition();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => {
        updatePosition();
        setOpen(true);
      }}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? tooltipId : undefined}
    >
      {children}
      {open &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            className="card-tooltip-floating"
            style={{ left: pos.x, top: pos.y }}
          >
            <CardPreview cardId={cardId} />
          </div>,
          document.body,
        )}
    </span>
  );
}