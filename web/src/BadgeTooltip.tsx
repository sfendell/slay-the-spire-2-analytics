import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { badgeTooltipContent } from "../shared/badgeLocalization";

type BadgeTooltipProps = {
  badgeId: string;
  children: ReactNode;
};

export function BadgeTooltip({ badgeId, children }: BadgeTooltipProps) {
  const tooltipId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const { title, lines } = badgeTooltipContent(badgeId);

  const updatePosition = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const w = 280;
    const h = 120 + lines.length * 22;
    let x = r.left + r.width / 2 - w / 2;
    let y = r.bottom + 8;
    if (y + h > window.innerHeight - 8) {
      y = r.top - h - 8;
    }
    x = Math.max(8, Math.min(x, window.innerWidth - w - 8));
    y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
    setPos({ x, y });
  }, [lines.length]);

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
      className="badge-tooltip-anchor"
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
            className="badge-tooltip-floating"
            style={{ left: pos.x, top: pos.y }}
          >
            <p className="badge-tooltip-title">{title}</p>
            {lines.map((line, i) => (
              <p key={i} className="badge-tooltip-line">
                {line}
              </p>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}