import { useEffect, useRef } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { TARGET_MARKETS, getMarketById } from '../data/markets.ts';

interface Props {
  selectedMarketId: string;
  onSelectMarket: (marketId: string) => void;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

// Sort markers north-to-south so southern markers cleanly stack in front of northern ones
const SORTED_MARKETS = [...TARGET_MARKETS].sort((a, b) => b.lat - a.lat);

function MapCameraSync({ selectedMarketId }: { selectedMarketId: string }) {
  const map = useMap();
  const prevMarketIdRef = useRef<string>(selectedMarketId);

  useEffect(() => {
    if (!map || prevMarketIdRef.current === selectedMarketId) return;
    prevMarketIdRef.current = selectedMarketId;
    const target = getMarketById(selectedMarketId);
    map.panTo({ lat: target.lat, lng: target.lng });
    map.setZoom(target.zoom);
  }, [map, selectedMarketId]);

  return null;
}

function MapStatusObserver() {
  const status = useApiLoadingStatus();
  const dispatchedRef = useRef(false);

  useEffect(() => {
    if (status === APILoadingStatus.AUTH_FAILURE && !dispatchedRef.current) {
      dispatchedRef.current = true;
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [status]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 bg-[var(--surface)] flex items-center justify-center p-4 text-center">
        <p className="text-xs text-[var(--fg-muted)] max-w-xs">
          Google Maps could not load right now. You can still pick any country or region from the list.
        </p>
      </div>
    );
  }

  return null;
}

export function RealMarketMap({ selectedMarketId, onSelectMarket }: Props) {
  const current = getMarketById(selectedMarketId);
  const initialCenterRef = useRef({ lat: current.lat, lng: current.lng });
  const initialZoomRef = useRef(current.zoom);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--surface)] h-64 sm:h-72 flex items-center justify-center p-6 text-center">
        <p className="text-xs text-[var(--fg-muted)] max-w-xs">
          Google Maps API key is not configured yet. Select any country or region from the list to continue.
        </p>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
      <div
        className="w-full h-64 sm:h-72 relative"
        aria-label={`Google Map showing ${current.name}`}
      >
        <APIProvider
          apiKey={GOOGLE_MAPS_API_KEY}
          libraries={['marker']}
          language="en"
          region="EU"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={initialCenterRef.current}
            defaultZoom={initialZoomRef.current}
            gestureHandling="greedy"
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
          >
            <MapCameraSync selectedMarketId={selectedMarketId} />

            {SORTED_MARKETS.map((market, idx) => {
              const isSelected = market.id === selectedMarketId;
              const shortName = market.name.split(' / ')[0].split(' (')[0];
              return (
                <AdvancedMarker
                  key={market.id}
                  position={{ lat: market.lat, lng: market.lng }}
                  title={market.name}
                  zIndex={isSelected ? 500 : idx + 1}
                  onClick={() => onSelectMarket(market.id)}
                >
                  <div
                    className={`inline-flex items-center gap-1 rounded-lg whitespace-nowrap transition-transform cursor-pointer select-none ${
                      isSelected
                        ? 'px-2.5 py-1 bg-[#B1C85F] text-[#0A0A0A] font-bold text-xs border-2 border-[#0A0A0A] shadow-lg scale-105'
                        : 'px-2 py-0.5 bg-[#0A0A0A]/90 text-white font-semibold text-[11px] border border-white/25 shadow-sm hover:border-[#B1C85F]'
                    }`}
                  >
                    <span>{market.flag}</span>
                    <span>{shortName}</span>
                  </div>
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
          <MapStatusObserver />
        </APIProvider>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 z-10 bg-[var(--bg)]/95 backdrop-blur-sm border border-[var(--border)] rounded-xl px-3 py-2 max-w-[80%]">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
          <span>{current.flag}</span>
          <span>{current.name}</span>
          <span className="text-xs font-normal text-[var(--fg-muted)]">
            · {current.currencySymbol} {current.currency}
          </span>
        </div>
        <p className="text-xs text-[var(--fg-muted)] line-clamp-1 mt-0.5">{current.summary}</p>
      </div>
    </div>
  );
}
