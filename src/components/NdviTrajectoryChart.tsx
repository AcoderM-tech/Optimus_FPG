import type { ForestChangeProperties } from '../types/monitoring';

interface NdviTrajectoryChartProps {
  props: ForestChangeProperties;
  eventYear: number | null;
}

const YEARS = [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025] as const;

function extractNdviSeries(
  props?: ForestChangeProperties | null,
): Array<{ year: number; ndvi: number | null }> {
  return YEARS.map((yr) => {
    const raw = props?.[`ndvi_${yr}`];
    return {
      year: yr,
      ndvi: typeof raw === 'number' && Number.isFinite(raw) ? raw : null,
    };
  });
}

export function NdviTrajectoryChart({
  props,
  eventYear,
}: NdviTrajectoryChartProps) {
  const series = extractNdviSeries(props);
  const validPts = series.filter((p) => p.ndvi !== null);

  if (validPts.length === 0) {
    return (
      <div className="rounded-xl border border-[#DCE3DD] bg-[#F6F8F5] p-3 text-xs text-[#53635D]">
        8-year July–August NDVI series not available for this polygon.
      </div>
    );
  }

  const width = 320;
  const height = 148;
  const padL = 32;
  const padR = 12;
  const padT = 16;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMin = 0.0;
  const yMax = 1.0;

  const xForIdx = (i: number) =>
    padL + (i / (YEARS.length - 1)) * plotW;
  const yForVal = (v: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, v));
    return padT + ((yMax - clamped) / (yMax - yMin)) * plotH;
  };

  // Build SVG path segments across non-null points
  const pathSegments: string[] = [];
  let currentCmd = '';
  series.forEach((pt, idx) => {
    if (pt.ndvi === null) {
      currentCmd = '';
      return;
    }
    const x = xForIdx(idx).toFixed(1);
    const y = yForVal(pt.ndvi).toFixed(1);
    if (!currentCmd) {
      currentCmd = `M ${x} ${y}`;
      pathSegments.push(currentCmd);
    } else {
      pathSegments[pathSegments.length - 1] += ` L ${x} ${y}`;
    }
  });

  const eventIdx = eventYear ? YEARS.indexOf(eventYear as (typeof YEARS)[number]) : -1;
  const hasPersistenceWindow =
    eventIdx >= 1 && eventIdx + 2 < YEARS.length;

  const y040 = yForVal(0.4);

  return (
    <div className="rounded-xl border border-[#DCE3DD] bg-white p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] text-[#53635D]">
        <span>July–August Median NDVI (2018–2025)</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#D97736]" />
          <span>Onset {eventYear ?? '—'}</span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-36 w-full overflow-visible"
        role="img"
        aria-label="Eight-year July to August Sentinel-2 NDVI time series chart"
      >
        {/* Horizontal grid lines */}
        {[0.0, 0.2, 0.4, 0.6, 0.8, 1.0].map((tick) => {
          const y = yForVal(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke={tick === 0.4 ? '#9FB7A9' : '#EDF2EE'}
                strokeWidth={tick === 0.4 ? 1 : 0.8}
                strokeDasharray={tick === 0.4 ? '3 3' : undefined}
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                className="fill-[#6B7A74] text-[9px] font-mono"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* 0.40 forest baseline threshold label */}
        <text
          x={padL + 4}
          y={y040 - 4}
          textAnchor="start"
          className="fill-[#53635D] text-[8px]"
        >
          0.40 threshold
        </text>

        {/* Highlight persistence window (eventYear .. eventYear+2) */}
        {hasPersistenceWindow && (
          <rect
            x={xForIdx(eventIdx) - 8}
            y={padT}
            width={xForIdx(eventIdx + 2) - xForIdx(eventIdx) + 16}
            height={plotH}
            rx={4}
            fill="#FBF4EE"
            opacity={0.75}
          />
        )}

        {/* Vertical onset line */}
        {eventIdx >= 0 && (
          <line
            x1={xForIdx(eventIdx)}
            y1={padT}
            x2={xForIdx(eventIdx)}
            y2={padT + plotH}
            stroke="#D97736"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
        )}

        {/* Trajectory polyline */}
        {pathSegments.map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="#173D32"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* Data points + labels */}
        {series.map((pt, idx) => {
          if (pt.ndvi === null) return null;
          const x = xForIdx(idx);
          const y = yForVal(pt.ndvi);
          const isEvent = eventYear === pt.year;
          const isPersist =
            hasPersistenceWindow &&
            (idx === eventIdx + 1 || idx === eventIdx + 2);
          return (
            <g key={pt.year}>
              <circle
                cx={x}
                cy={y}
                r={isEvent ? 4.2 : 3}
                fill={
                  isEvent ? '#D97736' : isPersist ? '#B85B20' : '#173D32'
                }
                stroke="#FFFFFF"
                strokeWidth={1.3}
              >
                <title>{`${pt.year}: NDVI ${pt.ndvi.toFixed(3)}`}</title>
              </circle>
              <text
                x={x}
                y={y - 7}
                textAnchor="middle"
                className={`text-[8px] font-mono ${
                  isEvent ? 'fill-[#B85B20] font-semibold' : 'fill-[#23312C]'
                }`}
              >
                {pt.ndvi.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* X-axis year labels */}
        {YEARS.map((yr, idx) => (
          <text
            key={yr}
            x={xForIdx(idx)}
            y={height - 6}
            textAnchor="middle"
            className={`text-[9px] font-mono ${
              eventYear === yr
                ? 'fill-[#B85B20] font-semibold'
                : 'fill-[#53635D]'
            }`}
          >
            {String(yr).slice(2)}
          </text>
        ))}
      </svg>
    </div>
  );
}
