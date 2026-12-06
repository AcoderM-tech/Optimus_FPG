import { BookOpen, Info, Map as MapIcon, Trees } from 'lucide-react';
import type { ActivePage } from '../types/monitoring';

interface NavbarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  hasData: boolean;
  totalPolygons: number;
}

const NAV_ITEMS: Array<{
  id: ActivePage;
  label: string;
  href: string;
  icon: typeof MapIcon;
}> = [
  { id: 'map', label: 'Map', href: '#/map', icon: MapIcon },
  {
    id: 'methodology',
    label: 'Methodology',
    href: '#/methodology',
    icon: BookOpen,
  },
  { id: 'about', label: 'About', href: '#/about', icon: Info },
];

export function Navbar({
  activePage,
  onNavigate,
  hasData,
  totalPolygons,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE3DD] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 px-4 py-2.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-3">
        {/* Brand + Subtitle */}
        <div className="flex items-start justify-between gap-3">
          <a
            href="#/map"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('map');
            }}
            className="group flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#173D32] text-[#DCEBE1] shadow-xs transition-colors group-hover:bg-[#112E25]">
              <Trees className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-[#173D32] sm:text-[17px]">
                Bostanlyk Forest Monitoring
              </div>
              <p className="text-xs leading-snug text-[#53635D]">
                Satellite-based forest cover change
              </p>
            </div>
          </a>

          {/* Mobile compact status indicator */}
          <div className="shrink-0 lg:hidden">
            <StatusBadge hasData={hasData} totalPolygons={totalPolygons} compact />
          </div>
        </div>

        {/* Navigation Links + Desktop Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end lg:gap-5">
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1 rounded-xl border border-[#E3EAE4] bg-[#F6F8F5] p-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 sm:text-sm ${
                    isActive
                      ? 'bg-[#173D32] text-white shadow-xs'
                      : 'text-[#23312C] hover:bg-[#DCEBE1]/60 hover:text-[#173D32]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="hidden lg:block">
            <StatusBadge hasData={hasData} totalPolygons={totalPolygons} />
          </div>
        </div>
      </div>
    </header>
  );
}

function StatusBadge({
  hasData,
  totalPolygons,
  compact = false,
}: {
  hasData: boolean;
  totalPolygons: number;
  compact?: boolean;
}) {
  if (hasData) {
    return (
      <div
        className="inline-flex items-center gap-2 rounded-full border border-[#B7D7C2] bg-[#DCEBE1] px-3 py-1.5 text-xs font-medium text-[#173D32]"
        title="GeoJSON analysis data successfully loaded"
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full bg-[#173D32]"
          aria-hidden="true"
        />
        <span>
          {compact
            ? `${totalPolygons} polygons`
            : `Analysis data loaded (${totalPolygons})`}
        </span>
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-[#E5D8CA] bg-[#FBF7F2] px-3 py-1.5 text-xs font-medium text-[#7C4B27]"
      title="Skeleton mode active with empty GeoJSON data"
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full bg-[#D97736]"
        aria-hidden="true"
      />
      <span>
        {compact ? 'No data' : 'Analysis data not yet loaded'}
      </span>
    </div>
  );
}
