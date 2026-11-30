import type { Summary } from "./lib";

interface Props { summary: Summary; label: string }

const HARAPAN = "var(--harapan)";
const BNPN = "var(--bnpn)";

/** Grouped bars: seats forecast for each side, next to the "same as last election" rule. */
export default function SeatsChart({ summary, label }: Props) {
  const { total, harapan, bnpn, sameAsLastHarapan } = summary;
  const groups = [
    { name: "Harapan", color: HARAPAN, model: harapan, rule: sameAsLastHarapan },
    { name: "BN / PN", color: BNPN, model: bnpn, rule: total - sameAsLastHarapan },
  ];

  const W = 560, H = 300, left = 44, right = 12, top = 16, bottom = 52;
  const innerW = W - left - right, innerH = H - top - bottom;
  // round axis steps (1, 2, 5, 10 ...) so the labels read 0, 5, 10, 15 and not 0, 8, 15, 23
  const biggest = Math.max(1, ...groups.flatMap((g) => [g.model, g.rule]));
  const step = [1, 2, 5, 10, 20, 50].find((st) => biggest / st <= 5) ?? 100;
  const max = Math.ceil(biggest / step) * step;
  const y = (v: number) => top + innerH - (v / max) * innerH;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const groupW = innerW / groups.length, barW = Math.min(64, groupW / 3);

  const desc = groups
    .map((g) => `${g.name}: ${g.model} seats forecast, ${g.rule} under the same-as-last-election rule`)
    .join(". ");

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="chart-title chart-desc">
        <title id="chart-title">{`Forecast seats by side, ${label}`}</title>
        <desc id="chart-desc">{desc}</desc>
        <defs>
          {groups.map((g, i) => (
            <pattern key={g.name} id={`hatch-${i}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--surface)" />
              <rect width="2.5" height="6" fill={g.color} />
            </pattern>
          ))}
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} className="grid" />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
          </g>
        ))}

        {groups.map((g, i) => {
          const cx = left + groupW * i + groupW / 2;
          const bars = [
            { x: cx - barW - 4, v: g.model, hatched: false },
            { x: cx + 4, v: g.rule, hatched: true },
          ];
          return (
            <g key={g.name} style={{ color: g.color }}>
              {bars.map((b) => (
                <g key={String(b.hatched)}>
                  <rect
                    x={b.x} y={y(b.v)} width={barW} height={Math.max(0, y(0) - y(b.v))} rx={3}
                    fill={b.hatched ? `url(#hatch-${i})` : g.color} stroke={g.color} strokeWidth={b.hatched ? 1.5 : 0}
                  />
                  <text x={b.x + barW / 2} y={y(b.v) - 6} textAnchor="middle" className="value">{b.v}</text>
                </g>
              ))}
              <text x={cx} y={H - 28} textAnchor="middle" className="cat">{g.name}</text>
            </g>
          );
        })}
      </svg>

      <figcaption className="legend">
        <span><i className="swatch solid" /> Model forecast</span>
        <span><i className="swatch hatch" /> Same result as the last election (simple rule)</span>
      </figcaption>
    </figure>
  );
}
