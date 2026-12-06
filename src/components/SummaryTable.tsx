import { Table2 } from 'lucide-react';
import { DATA_SOURCES } from '../config/dataSources';
import type { AnnualSummaryRow } from '../types/monitoring';

interface SummaryTableProps {
  rows: AnnualSummaryRow[];
  hasData: boolean;
}

export function SummaryTable({ rows, hasData }: SummaryTableProps) {
  const formatCell = (val: number | null, suffix = '') => {
    if (!hasData || val === null) return 'No data';
    return suffix ? `${val.toFixed(2)} ${suffix}` : val.toLocaleString('en-US');
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#DCE3DD] bg-white shadow-[0_1px_4px_rgba(23,61,50,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE8] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCEBE1] text-[#173D32]">
            <Table2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#173D32]">
              Annual Forest Cover Change Summary ({DATA_SOURCES.baselineYear}{' '}
              Baseline)
            </h2>
            <p className="text-xs text-[#53635D]">
              Aggregated by detection year, area (ha), probable cause, and
              Sentinel‑1 verification
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
            hasData
              ? 'bg-[#DCEBE1] text-[#173D32]'
              : 'bg-[#FBF7F2] text-[#7C4B27] border border-[#E5D8CA]'
          }`}
        >
          {hasData ? 'Computed from loaded GeoJSON' : 'Awaiting GeoJSON data'}
        </span>
      </div>

      <div className="thin-scrollbar flex-1 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5ECE6] bg-[#F6F8F5] text-[11px] font-semibold uppercase tracking-wider text-[#53635D]">
              <th className="px-4 py-3">Year</th>
              <th className="px-4 py-3">Polygons</th>
              <th className="px-4 py-3">Area (ha)</th>
              <th className="px-4 py-3">2-Yr Persistent</th>
              <th className="px-4 py-3">Hansen Match</th>
              <th className="px-4 py-3">Logging</th>
              <th className="px-4 py-3">Fire</th>
              <th className="px-4 py-3">Construction</th>
              <th className="px-4 py-3">Nat. Degradation</th>
              <th className="px-4 py-3">Radar Confirmed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDF2EE]">
            {rows.map((row) => (
              <tr
                key={row.year}
                className="transition-colors hover:bg-[#F6F8F5]/80"
              >
                <td className="px-4 py-3 font-mono-tabular font-semibold text-[#173D32]">
                  {row.year}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.polygonCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {row.totalAreaHa !== null ? row.totalAreaHa.toFixed(2) : 'No data'}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.persistentCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.hansenMatchedCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.loggingCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.fireCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.constructionCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.degradationCount)}
                </td>
                <td className="px-4 py-3 tabular-nums text-[#23312C]">
                  {formatCell(row.radarConfirmedCount)}
                </td>
              </tr>
            ))}
          </tbody>
          {hasData && (
            <tfoot>
              <tr className="border-t-2 border-[#DCE3DD] bg-[#F6F8F5] font-semibold text-[#173D32]">
                <td className="px-4 py-3">Total</td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.polygonCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.totalAreaHa ?? 0), 0).toFixed(2)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.persistentCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.hansenMatchedCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.loggingCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.fireCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.constructionCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.degradationCount ?? 0), 0)}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {rows.reduce((s, r) => s + (r.radarConfirmedCount ?? 0), 0)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {!hasData && (
        <div className="border-t border-[#E7ECE8] bg-[#FBF8F4] px-5 py-3 text-xs text-[#5F4B3B]">
          This table automatically aggregates polygon counts, hectares, and
          cause breakdowns once a GeoJSON analysis layer is loaded.
        </div>
      )}
    </div>
  );
}
