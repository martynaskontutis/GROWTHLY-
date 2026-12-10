import mapBalticsImg from '../assets/images/map_baltics_1796897762137.jpg';
import mapDachImg from '../assets/images/map_dach_1796897763198.jpg';
import mapEuropeImg from '../assets/images/map_europe_1796897763709.jpg';
import mapLithuaniaImg from '../assets/images/map_lithuania_1796897759269.jpg';
import mapNordicsImg from '../assets/images/map_nordics_1796897762829.jpg';
import mapUkImg from '../assets/images/map_uk_1796897761941.jpg';
import mapUsaImg from '../assets/images/map_usa_1796897763653.jpg';
import { getMarketById, TARGET_MARKETS } from '../data/markets.ts';

interface Props {
  selectedMarketId: string;
  onSelectMarket: (marketId: string) => void;
}

function getMapImageForMarket(marketId: string): string {
  switch (marketId) {
    case 'lithuania':
      return mapLithuaniaImg;
    case 'baltics':
    case 'latvia':
    case 'estonia':
      return mapBalticsImg;
    case 'scandinavia':
    case 'sweden':
    case 'norway':
    case 'denmark':
    case 'finland':
      return mapNordicsImg;
    case 'dach':
    case 'germany':
      return mapDachImg;
    case 'uk':
      return mapUkImg;
    case 'usa':
      return mapUsaImg;
    case 'eu':
    case 'poland':
    case 'netherlands':
    default:
      return mapEuropeImg;
  }
}

const MAP_QUICK_IDS = ['lithuania', 'baltics', 'scandinavia', 'dach', 'uk', 'usa', 'eu'];

export function StaticMarketMap({ selectedMarketId, onSelectMarket }: Props) {
  const selected = getMarketById(selectedMarketId);
  const mapImage = getMapImageForMarket(selected.id);

  return (
    <div className="space-y-3">
      <div className="relative w-full aspect-[16/9] max-h-[340px] rounded-2xl overflow-hidden border border-[var(--border)] bg-[#050505]">
        <img
          src={mapImage}
          alt={`${selected.name} market map`}
          className="w-full h-full object-cover object-center transition-opacity duration-300"
        />

        {/* Subtle bottom contrast scrim for Swiss coordinate caption */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#050505]/92 via-[#050505]/45 to-transparent"
        />

        {/* Top-left Swiss registration & region badge */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-[#050505]/80 backdrop-blur-md border border-white/15 font-mono text-[11px] text-white tracking-wider uppercase">
            + {selected.code} · {selected.regionGroup}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-[#050505]/80 backdrop-blur-md border border-white/15 font-mono text-[11px] text-[#B1C85F] tabular-nums">
            {selected.lat.toFixed(2)}°N, {Math.abs(selected.lng).toFixed(2)}°
            {selected.lng >= 0 ? 'E' : 'W'}
          </span>
        </div>

        {/* Bottom caption */}
        <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
              {selected.flag} {selected.name}
            </p>
            <p className="text-xs text-white/75 line-clamp-1 mt-0.5">{selected.summary}</p>
          </div>
          <span className="text-[11px] font-mono text-white/80 shrink-0">
            {selected.currency} ({selected.currencySymbol}) · {selected.languages.slice(0, 2).join(', ')}
          </span>
        </div>
      </div>

      {/* Quick switch country/region strip under the visual map */}
      <div className="flex flex-wrap items-center gap-1.5">
        {MAP_QUICK_IDS.map((id) => {
          const m = TARGET_MARKETS.find((x) => x.id === id);
          if (!m) return null;
          const active = m.id === selected.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMarket(m.id)}
              className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[var(--lime)] text-[#050505] font-bold'
                  : 'bg-[var(--bg)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]'
              }`}
            >
              {m.flag} {m.id === 'scandinavia' ? 'Nordics' : m.id === 'dach' ? 'DACH' : m.id === 'eu' ? 'EU' : m.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
