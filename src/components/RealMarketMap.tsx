import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { TARGET_MARKETS, getMarketById } from '../data/markets.ts';

interface Props {
  selectedMarketId: string;
  onSelectMarket: (marketId: string) => void;
}

export function RealMarketMap({ selectedMarketId, onSelectMarket }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectMarket);
  onSelectRef.current = onSelectMarket;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initial = getMarketById(selectedMarketId);
    const map = L.map(containerRef.current, {
      center: [initial.lat, initial.lng],
      zoom: initial.zoom,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 14,
      minZoom: 2,
    }).addTo(map);

    TARGET_MARKETS.forEach((market) => {
      const marker = L.marker([market.lat, market.lng], {
        icon: createPinIcon(market.flag, market.name, market.id === selectedMarketId),
        zIndexOffset: market.id === selectedMarketId ? 500 : 10,
      }).addTo(map);

      marker.on('click', () => {
        onSelectRef.current(market.id);
      });

      markersRef.current.set(market.id, marker);
    });

    mapRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const selected = getMarketById(selectedMarketId);
    map.flyTo([selected.lat, selected.lng], selected.zoom, {
      duration: 0.85,
      easeLinearity: 0.25,
    });

    TARGET_MARKETS.forEach((market) => {
      const marker = markersRef.current.get(market.id);
      if (!marker) return;
      const isSelected = market.id === selectedMarketId;
      marker.setIcon(createPinIcon(market.flag, market.name, isSelected));
      marker.setZIndexOffset(isSelected ? 500 : 10);
    });
  }, [selectedMarketId]);

  const current = getMarketById(selectedMarketId);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div
        ref={containerRef}
        className="w-full h-64 sm:h-72"
        aria-label={`Interactive map showing ${current.name}`}
      />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-xl px-3 py-2 shadow-sm max-w-[85%]">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span>{current.flag}</span>
          <span>{current.name}</span>
          <span className="text-xs font-normal text-slate-500">
            · {current.currencySymbol} {current.currency}
          </span>
        </div>
        <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{current.summary}</p>
      </div>
    </div>
  );
}

function createPinIcon(flag: string, name: string, isSelected: boolean): L.DivIcon {
  const shortName = name.split(' / ')[0].split(' (')[0];
  const html = isSelected
    ? `<div style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:10px;background:#0f766e;color:#ffffff;font-weight:700;font-size:12px;white-space:nowrap;box-shadow:0 6px 16px rgba(15,118,110,0.35);border:2px solid #ffffff;transform:translate(-50%,-100%);">
         <span>${flag}</span><span>${shortName}</span>
       </div>`
    : `<div style="display:inline-flex;align-items:center;gap:4px;padding:3px 7px;border-radius:8px;background:rgba(255,255,255,0.92);color:#334155;font-weight:600;font-size:11px;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.12);border:1px solid #cbd5e1;transform:translate(-50%,-100%);">
         <span>${flag}</span><span>${shortName}</span>
       </div>`;

  return L.divIcon({
    className: 'fh-market-pin',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}
