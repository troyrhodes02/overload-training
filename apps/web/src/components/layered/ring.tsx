/**
 * The Layered ring (design.md §5.1): a 4 px `edge-strong` track and an
 * accent arc with round caps from 12 o'clock, at its final value (so Reduce
 * Motion needs nothing else). The centre is one line ("0 of 12", "86%"); the
 * accessible name says it in words.
 */
export function Ring({
  value,
  label,
  ariaLabel,
  size = 56,
  stroke = 4,
}: {
  /** 0–1. */
  value: number;
  label: string;
  ariaLabel: string;
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        className="absolute inset-0 -rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-edge-strong"
        />
        {v > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - v)}
            className="stroke-primary"
          />
        ) : null}
      </svg>
      <span
        className="font-medium whitespace-nowrap tabular-nums"
        style={{ fontSize: Math.max(12, Math.round(size * 0.24)) }}
      >
        {label}
      </span>
    </div>
  );
}
