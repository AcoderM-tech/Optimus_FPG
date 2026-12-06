import { Layers3, Radar, Ruler, Trees } from 'lucide-react';
import { formatNumericValue, MISSING_VALUE_LABEL } from '../data/changesLoader';
import type { SummaryStats } from '../types/monitoring';

interface SummaryCardsProps {
  stats: SummaryStats;
}

export function SummaryCards({ stats }: SummaryCardsProps) {
  const cards = [
    {
      label: 'Detected Polygons',
      value:
        stats.hasData && stats.polygonCount !== null
          ? stats.polygonCount.toLocaleString('en-US')
          : 'No data',
      subtext:
        stats.hasData && stats.persistentCount !== null
          ? `${stats.persistentCount} two-summer persistent`
          : 'Awaiting analysis results',
      icon: Layers3,
      hasValue: stats.hasData && stats.polygonCount !== null,
    },
    {
      label: 'Total Change Area',
      value:
        stats.hasData && stats.totalAreaHa !== null
          ? formatNumericValue(stats.totalAreaHa, 2, 'ha')
          : stats.hasData
            ? MISSING_VALUE_LABEL
            : 'No data',
      subtext: stats.hasData
        ? 'Sum of polygon areas (hectares)'
        : 'Hectare calculation not yet available',
      icon: Ruler,
      hasValue: stats.hasData && stats.totalAreaHa !== null,
    },
    {
      label: 'Hansen GFC Priority',
      value:
        stats.hasData && stats.hansenMatchedCount !== null
          ? stats.hansenMatchedCount.toLocaleString('en-US')
          : 'No data',
      subtext: stats.hasData
        ? 'Polygons corroborated by Hansen'
        : 'Hansen cross-check pending',
      icon: Trees,
      hasValue: stats.hasData && stats.hansenMatchedCount !== null,
    },
    {
      label: 'Radar Verified',
      value:
        stats.hasData && stats.radarCheckedCount !== null
          ? stats.radarCheckedCount.toLocaleString('en-US')
          : 'No data',
      subtext: stats.hasData
        ? 'Reviewed with Sentinel‑1 SAR'
        : 'Sentinel‑1 verification not loaded',
      icon: Radar,
      hasValue: stats.hasData && stats.radarCheckedCount !== null,
    },
  ];

  return (
    <section aria-label="Summary indicators">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-start justify-between gap-3 rounded-xl border border-[#DCE3DD] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(23,61,50,0.04)]"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#53635D]">
                  {card.label}
                </p>
                <p
                  className={`mt-1 tabular-nums text-base font-semibold sm:text-lg ${
                    card.hasValue ? 'text-[#173D32]' : 'text-[#53635D]'
                  }`}
                >
                  {card.value}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7A74]">
                  {card.subtext}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  card.hasValue
                    ? 'bg-[#DCEBE1] text-[#173D32]'
                    : 'bg-[#F6F8F5] text-[#6B7A74]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
