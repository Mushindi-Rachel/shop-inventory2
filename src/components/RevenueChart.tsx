import { money } from "@/lib/format";

type Point = { day: string; revenue: number };

function niceMax(v: number) {
  if (v <= 0) return 100;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function short(v: number) {
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${+(v / 1_000).toFixed(1)}k`;
  return String(Math.round(v));
}

// Plain SVG area chart. No measuring and no chart library, so it always draws.
export default function RevenueChart({ data }: { data: Point[] }) {
  const W = 600;
  const H = 240;
  const padL = 46;
  const padR = 14;
  const padT = 14;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const max = niceMax(Math.max(0, ...data.map((d) => d.revenue)));
  const x = (i: number) => padL + (data.length <= 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const y = (v: number) => padT + innerH - (v / max) * innerH;

  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.revenue).toFixed(1)}`).join(" ");
  const area = data.length
    ? `${line} L${x(data.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${x(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`
    : "";

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Revenue for the last 14 days">
      <defs>
        <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8a539" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#e8a539" stopOpacity="0" />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#e3e7ec" strokeDasharray="3 3" />
          <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b7a92">
            {short(t)}
          </text>
        </g>
      ))}

      {data.map((d, i) =>
        i % 2 === 0 || i === data.length - 1 ? (
          <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7a92">
            {d.day}
          </text>
        ) : null
      )}

      {area && <path d={area} fill="url(#revFill)" />}
      {line && <path d={line} fill="none" stroke="#c9861f" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}

      {data.map((d, i) => (
        <circle key={d.day} cx={x(i)} cy={y(d.revenue)} r={d.revenue > 0 ? 4 : 2.5} fill={d.revenue > 0 ? "#c9861f" : "#e3e7ec"}>
          <title>{`${d.day}: ${money(d.revenue)}`}</title>
        </circle>
      ))}
    </svg>
  );
}