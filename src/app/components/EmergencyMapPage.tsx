/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { APIProvider, Map as GoogleMap, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { MarkerClusterer, SuperClusterAlgorithm, type Renderer } from '@googlemaps/markerclusterer';
import { ArrowLeft, Bell, Phone, Navigation, X, Plus, Search, BadgeCheck, MapPin } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { MAP_CATEGORIES, MapPinItem, ServiceCategoryKey } from '../types/map';
import { geocodeGermanLocation, getCategoryIcon } from '../utils/mapHelpers';
import { AddPinModal } from './AddPinModal';

interface EmergencyMapPageProps {
  onNavigate: (tab: string) => void;
}

type CameraTarget = { lat: number; lng: number; zoom?: number };

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const GOOGLE_MAPS_MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
const GERMANY_CENTER = { lat: 51.1657, lng: 10.4515 };

const USER_COLOR = '#38BDF8';
const VERIFIED_COLOR = '#10B981';
const SERVICE_COLOR = '#DC143C';

function getPinColor(pin: MapPinItem): string {
  if (pin.kind === 'here_i_am') return USER_COLOR;
  if (pin.isVerified) return VERIFIED_COLOR;
  return MAP_CATEGORIES.find((c) => c.key === pin.category)?.pinColor || SERVICE_COLOR;
}

/** SVG teardrop pin with category icon, active state and verified badge. */
function createPinElement(pin: MapPinItem, active: boolean): HTMLDivElement {
  const width = active ? 42 : 34;
  const height = Math.round(width * 1.3);
  const icon = renderToStaticMarkup(<>{getCategoryIcon(pin.category)}</>);

  const el = document.createElement('div');
  el.className = 'relative cursor-pointer';
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  el.innerHTML = `
    <svg width="${width}" height="${height}" viewBox="0 0 40 52" aria-hidden="true">
      <path d="M20 2C10 2 2 10 2 20c0 13 18 30 18 30s18-17 18-30C38 10 30 2 20 2z"
        fill="${getPinColor(pin)}" stroke="#ffffff" stroke-width="${active ? 4 : 2.5}"/>
    </svg>
    <span class="absolute inset-x-0 top-0 flex items-center justify-center text-white [&>svg]:w-4 [&>svg]:h-4"
      style="height:${width}px">${icon}</span>
    ${
      pin.isVerified
        ? '<span class="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-emerald-500 text-[10px] font-bold text-slate-950">✓</span>'
        : ''
    }
  `;
  return el;
}

function createClusterRenderer(color: string): Renderer {
  return {
    render: ({ count, position }) => {
      const el = document.createElement('div');
      el.className =
        'flex h-10 w-10 translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-sm font-extrabold text-white shadow-xl';
      el.style.backgroundColor = color;
      el.textContent = String(count);

      return new google.maps.marker.AdvancedMarkerElement({
        position,
        content: el,
        zIndex: 1000 + count,
      });
    },
  };
}

const ClusteredPinsLayer: React.FC<{
  pins: MapPinItem[];
  selectedPinId: MapPinItem['id'] | null;
  onSelect: (pin: MapPinItem) => void;
}> = ({ pins, selectedPinId, onSelect }) => {
  const map = useMap();
  const markerLibrary = useMapsLibrary('marker');
  const markersRef = useRef(
    new Map<MapPinItem['id'], { marker: google.maps.marker.AdvancedMarkerElement; pin: MapPinItem }>()
  );

  // Build markers and clusters. Selection is handled separately, so clusters are not rebuilt on click.
  useEffect(() => {
    if (!map || !markerLibrary || !window.google?.maps) return;

    const registry = markersRef.current;
    const userMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
    const serviceMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
    const listeners: google.maps.MapsEventListener[] = [];

    for (const pin of pins) {
      if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lng)) continue;

      const marker = new markerLibrary.AdvancedMarkerElement({
        position: { lat: pin.lat, lng: pin.lng },
        content: createPinElement(pin, false),
        title: pin.title,
      });
      listeners.push(marker.addListener('click', () => onSelect(pin)));
      registry.set(pin.id, { marker, pin });
      (pin.kind === 'here_i_am' ? userMarkers : serviceMarkers).push(marker);
    }

    const clusterers = [
      { markers: userMarkers, color: USER_COLOR },
      { markers: serviceMarkers, color: SERVICE_COLOR },
    ].map(
      ({ markers, color }) =>
        new MarkerClusterer({
          map,
          markers,
          algorithm: new SuperClusterAlgorithm({ radius: 60, minPoints: 2 }),
          renderer: createClusterRenderer(color),
        })
    );

    return () => {
      listeners.forEach((listener) => listener.remove());
      clusterers.forEach((clusterer) => {
        clusterer.clearMarkers();
        clusterer.setMap(null);
      });
      registry.forEach(({ marker }) => {
        marker.map = null;
      });
      registry.clear();
    };
  }, [map, markerLibrary, pins, onSelect]);

  // Highlight the selected pin.
  useEffect(() => {
    markersRef.current.forEach(({ marker, pin }, id) => {
      const active = id === selectedPinId;
      marker.content = createPinElement(pin, active);
      marker.zIndex = active ? 500 : null;
    });
  }, [selectedPinId, pins, map, markerLibrary]);

  return null;
};

const MapCameraController: React.FC<{ target: CameraTarget | null }> = ({ target }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo({ lat: target.lat, lng: target.lng });
    if (target.zoom) map.setZoom(target.zoom);
  }, [map, target]);

  return null;
};

export function EmergencyMapPage({ onNavigate }: EmergencyMapPageProps) {
  const [selectedFilter, setSelectedFilter] = useState<ServiceCategoryKey>('all');
  const [pins, setPins] = useState<MapPinItem[]>([]);
  const [selectedPin, setSelectedPin] = useState<MapPinItem | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const loadMapPins = useCallback(async () => {
    const combined: MapPinItem[] = [];

    const { data: usersData, error: usersError } = await supabase
      .from('users')
      .select('id, full_name, plz, city, bio, map_lat, map_lng')
      .eq('show_on_map', true)
      .not('map_lat', 'is', null)
      .not('map_lng', 'is', null);

    if (usersError) console.error('Failed to load users:', usersError.message);

    for (const u of usersData ?? []) {
      combined.push({
        id: `user-${u.id}`,
        kind: 'here_i_am',
        title: u.full_name || 'მომხმარებელი',
        category: 'here_i_am',
        description: u.bio,
        plz: u.plz || '',
        city: u.city || 'გერმანია',
        lat: Number(u.map_lat),
        lng: Number(u.map_lng),
      });
    }

    const { data: servicesData, error: servicesError } = await supabase
      .from('map_services')
      .select('*')
      .eq('status', 'approved');

    if (servicesError) console.error('Failed to load services:', servicesError.message);

    for (const s of servicesData ?? []) {
      combined.push({
        id: `service-${s.id}`,
        kind: 'service',
        title: s.title,
        category: s.category as Exclude<ServiceCategoryKey, 'all'>,
        description: s.description,
        phone: s.phone,
        whatsapp: s.whatsapp,
        plz: s.plz,
        city: s.city,
        address: s.address,
        lat: Number(s.lat),
        lng: Number(s.lng),
        isVerified: Boolean(s.is_verified),
      });
    }

    setPins(combined);
  }, []);

  useEffect(() => {
    void loadMapPins();
  }, [loadMapPins]);

  // Memoized so that markers are rebuilt only when data or the filter changes.
  const filteredPins = useMemo(
    () => pins.filter((pin) => selectedFilter === 'all' || pin.category === selectedFilter),
    [pins, selectedFilter]
  );

  const handleSearchLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchQuery.trim();
    if (!query) return;

    const isPlz = /^\d{5}$/.test(query);
    const geo = await geocodeGermanLocation(isPlz ? query : '', isPlz ? '' : query, false);
    if (geo) {
      setCameraTarget({ lat: geo.lat, lng: geo.lng, zoom: isPlz ? 12 : 10 });
    }
  };

  const handleShareMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS მხარდაჭერილი არ არის.');
      return;
    }
    setGpsStatus('კოორდინატების განსაზღვრა...');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCameraTarget({ lat: coords.latitude, lng: coords.longitude, zoom: 14 });
        setGpsStatus(`GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`);
      },
      () => setGpsStatus('ლოკაციაზე წვდომა არ დადასტურდა.')
    );
  };

  return (
    <div className="min-h-screen pb-32 text-white bg-[#0D1B2A]">
      <div className="flex items-center justify-between sticky top-0 z-20 p-4 bg-[#0D1B2A] border-b border-white/10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-transparent border-0 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="text-white" size={22} />
          </button>
          <h1 className="text-white m-0 text-[28px] font-bold tracking-tight">Gza</h1>
        </div>

        <button
          type="button"
          onClick={() => setSosOpen((prev) => !prev)}
          className="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-white shadow-lg bg-[#DC143C]"
        >
          <Bell size={15} />
          SOS
        </button>
      </div>

      {sosOpen && (
        <div className="mx-4 mt-3 rounded-3xl p-4 text-white shadow-xl bg-[#DC143C]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell size={20} className="shrink-0" />
              <div>
                <h3 className="text-sm font-bold m-0">სასწრაფო დახმარება!</h3>
                <p className="text-xs text-white/90 m-0">გჭირდებათ დახმარება? დააჭირეთ ქვემოთ.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSosOpen(false)}
              className="p-1.5 rounded-full bg-black/25 hover:bg-black/40"
              aria-label="Close SOS"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShareMyLocation}
              className="flex items-center justify-center gap-1.5 rounded-2xl border border-white py-2.5 px-2 text-xs font-bold"
            >
              <Navigation size={15} />
              ჩემი მდებარეობა
            </button>
            <a
              href="tel:112"
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-white py-2.5 px-2 text-xs font-extrabold text-[#DC143C]"
            >
              <Phone size={15} />
              სასწრაფო ზარი (112)
            </a>
          </div>

          {gpsStatus && (
            <p className="mt-2 mb-0 text-[11px] bg-black/25 rounded-xl px-3 py-1.5">{gpsStatus}</p>
          )}
        </div>
      )}

      <div className="px-4 pt-3 pb-3">
        <h2 className="text-white m-0 text-center text-[22px] font-bold leading-snug">
          სერვისები და „აქ ვარ მე“
        </h2>

        <form onSubmit={handleSearchLocation} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="PLZ ან ქალაქი (მაგ: 87700, Memmingen)..."
              className="w-full rounded-2xl bg-[#16263B] border border-white/10 pl-10 pr-3 py-2.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#DC143C]"
            />
          </div>
          <button
            type="submit"
            className="rounded-2xl bg-[#16263B] border border-white/10 hover:border-[#DC143C] px-4 py-2.5 text-xs font-semibold text-white"
          >
            ძებნა
          </button>
        </form>
      </div>

      <div className="flex gap-2.5 overflow-x-auto px-4 pb-3 no-scrollbar">
        {MAP_CATEGORIES.map((cat) => {
          const active = selectedFilter === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => {
                setSelectedFilter(cat.key);
                setSelectedPin(null);
              }}
              className={`flex flex-col items-center justify-center gap-1.5 min-w-[94px] rounded-2xl px-3 py-2.5 text-center shrink-0 border ${
                active ? 'bg-[#DC143C] border-white/35' : 'bg-[#16263B] border-white/10'
              }`}
            >
              {getCategoryIcon(cat.key)}
              <span className="text-[11px] font-semibold leading-tight text-white line-clamp-2">
                {cat.labelGe}
              </span>
            </button>
          );
        })}
      </div>

      <div className="px-4 pb-4">
        <div className="relative rounded-3xl overflow-hidden h-[440px] shadow-2xl border-2 border-white/15">
          <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
            <GoogleMap
              mapId={GOOGLE_MAPS_MAP_ID}
              defaultCenter={GERMANY_CENTER}
              defaultZoom={6}
              colorScheme="DARK"
              gestureHandling="greedy"
              disableDefaultUI
              style={{ width: '100%', height: '100%' }}
              onClick={() => setSelectedPin(null)}
            >
              <MapCameraController target={cameraTarget} />
              <ClusteredPinsLayer
                pins={filteredPins}
                selectedPinId={selectedPin?.id ?? null}
                onSelect={setSelectedPin}
              />
            </GoogleMap>
          </APIProvider>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="absolute right-3.5 bottom-3.5 z-10 flex items-center gap-1.5 rounded-full px-4 py-3 text-xs font-extrabold text-white shadow-xl bg-[#DC143C]"
          >
            <Plus size={16} />
            დამატება
          </button>

          {selectedPin && (
            <div className="absolute left-3 right-3 bottom-20 z-10 rounded-2xl p-3.5 shadow-2xl bg-[#0D1B2A] border border-white/15">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-white">{selectedPin.title}</span>
                    {selectedPin.isVerified && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        <BadgeCheck size={12} />
                        გადამოწმებულია
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-white/75">
                    <MapPin size={13} className="text-sky-400 shrink-0" />
                    <span>
                      {selectedPin.plz} {selectedPin.city}
                      {selectedPin.kind === 'here_i_am' ? ' • მხოლოდ PLZ/ქალაქი' : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPin(null)}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20"
                  aria-label="Close"
                >
                  <X size={14} />
                </button>
              </div>

              {selectedPin.description && (
                <p className="mt-2 mb-0 text-xs text-white/80 line-clamp-2">{selectedPin.description}</p>
              )}

              {selectedPin.kind === 'service' && (selectedPin.phone || selectedPin.whatsapp) && (
                <div className="mt-3 flex gap-2">
                  {selectedPin.phone && (
                    <a
                      href={`tel:${selectedPin.phone}`}
                      className="flex-1 text-center rounded-xl py-2 text-xs font-bold text-white bg-[#DC143C]"
                    >
                      დარეკვა
                    </a>
                  )}
                  {selectedPin.whatsapp && (
                    <a
                      href={`https://wa.me/${selectedPin.whatsapp.replace(/[^\d]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 text-center rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
                    >
                      WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <AddPinModal
        isOpen={modalOpen}
        defaultMode={selectedFilter === 'here_i_am' ? 'here_i_am' : 'service'}
        onClose={() => setModalOpen(false)}
        onSaved={loadMapPins}
      />
    </div>
  );
}