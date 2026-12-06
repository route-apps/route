import { useEffect, useMemo } from 'react';
import { useReports, reportsOnRoute, conditionLabel, blocksPath } from '../conditions.js';
import { MapContainer, TileLayer, Polyline, CircleMarker, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { slicePath, pointAt } from '../geo.js';

const pin = (cls, label) =>
  L.divIcon({ className: '', html: `<div class="pin ${cls}">${label}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

const START = pin('pin-start', 'S');
const FINISH = pin('pin-finish', '★');
const ALERT = pin('pin-alert', '!');
const ALERT_SOFT = pin('pin-alert soft', '!');
const ME = L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] });

function Fit({ city, route }) {
  const map = useMap();
  useEffect(() => {
    if (route) map.fitBounds(L.latLngBounds(route.path), { padding: [40, 40] });
    else map.setView(city.center, city.zoom);
  }, [route?.id, city.id]);
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(t);
  });
  return null;
}

const tierColor = (t) => (t === 'organic' ? '#527a77' : '#202c3b');
const WISH_RING = '#d98a2b';

// CARTO Positron: a light, quiet basemap that lets the teal route stand out.
// Free with a CARTO basemaps key (VITE_CARTO_KEY); without one CARTO adds an "API key required" watermark.
const CARTO_KEY = import.meta.env.VITE_CARTO_KEY;
const TILES = `https://basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png${CARTO_KEY ? `?key=${CARTO_KEY}` : ''}`;
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attribution">CARTO</a>';

export default function RouteMap({ city, route, progress = null, surprise = false, revealKm = null, onPick, here = null, liveHere = null }) {
  const visibleKm = surprise && revealKm != null ? revealKm : route?.distance;
  const shown = route ? slicePath(route.path, route.cum, visibleKm) : null;
  const done = route && progress != null ? slicePath(route.path, route.cum, progress) : null;
  const me = route && progress != null ? pointAt(route.path, route.cum, progress) : null;
  const finished = progress != null && route && progress >= route.distance - 0.01;
  const hideDest = surprise && !finished;
  const { active } = useReports(route?.trail.id ?? 'none');
  const spots = useMemo(() => (route ? reportsOnRoute(route).filter((r) => r.km != null && r.km <= visibleKm) : []), [route?.id, active.length, visibleKm]);

  return (
    <MapContainer center={city.center} zoom={city.zoom} className="map" zoomControl={false} attributionControl>
      <TileLayer url={TILES} attribution={CREDIT} maxZoom={20} detectRetina />
      <Fit city={city} route={route} />

      {!route &&
        city.businesses.map((b) => (
          <CircleMarker key={b.id} center={b.pos} radius={b.wished ? 8 : 7} pathOptions={{ color: b.wished ? WISH_RING : '#fff', weight: b.wished ? 3 : 2, fillColor: tierColor(b.tier), fillOpacity: 1 }}
            eventHandlers={{ click: () => onPick?.(b) }}>
            <Tooltip direction="top" offset={[0, -6]}>{b.name}{b.tier !== 'organic' ? ' · Sponsored' : ''}{b.sample ? ' (sample)' : ''}{b.wished ? ' · On your wishlist' : ''}</Tooltip>
          </CircleMarker>
        ))}

      {route && (
        <>
          <Polyline positions={route.path} pathOptions={{ color: '#202c3b', weight: 9, opacity: 0.08 }} />
          <Polyline positions={shown} pathOptions={{ color: '#527a77', weight: 5, opacity: 0.95, lineCap: 'round' }} />
          {done && <Polyline positions={done} pathOptions={{ color: '#202c3b', weight: 5, opacity: 0.9 }} />}
          {route.origin && route.toStart > 0.05 && (
            <Polyline positions={[route.origin, route.path[0]]} pathOptions={{ color: '#202c3b', weight: 3, opacity: 0.6, dashArray: '2 8', lineCap: 'round' }} />
          )}
          <Marker position={route.path[0]} icon={START}><Tooltip>Start{route.toStart != null ? ` · ${route.toStart < 1 ? `${Math.round(route.toStart * 1000)} m` : `${route.toStart.toFixed(1)} km`} from you` : ''}</Tooltip></Marker>
          {route.stops.map((st) => (
            <CircleMarker key={st.business.id} center={st.business.pos} radius={8}
              pathOptions={{ color: '#fff', weight: 2, fillColor: tierColor(st.business.tier), fillOpacity: 1 }}>
              <Tooltip direction="top" offset={[0, -6]}>
                {st.business.name} · {st.business.tier === 'organic' ? 'Organic pick' : 'Sponsored stop'}
              </Tooltip>
            </CircleMarker>
          ))}
          {spots.map((r) => (
            <Marker key={r.id} position={r.pos} icon={blocksPath(r) ? ALERT : ALERT_SOFT}>
              <Tooltip direction="top" offset={[0, -10]}>{conditionLabel(r.type)}{r.note ? `: ${r.note}` : ''} · reported {new Date(r.at).toLocaleDateString()}</Tooltip>
            </Marker>
          ))}
          {hideDest ? null : (
            <Marker position={route.endPoint} icon={FINISH}>
              <Tooltip>{route.dest ? route.dest.name : 'Finish'}</Tooltip>
            </Marker>
          )}
          {me && <Marker position={me} icon={ME} />}
        </>
      )}
      {here && !me && <Marker position={here} icon={ME}><Tooltip>You are here</Tooltip></Marker>}
    </MapContainer>
  );
}
