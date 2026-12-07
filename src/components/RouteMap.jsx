import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { slicePath, pointAt } from '../geo.js';
import { activeConditions, conditionsOnRoute, kindOf, useConditions } from '../community.js';

const pin = (cls, label) =>
  L.divIcon({ className: '', html: `<div class="pin ${cls}">${label}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

const START = pin('pin-start', 'S');
const FINISH = pin('pin-finish', '★');
const COND = (c) => pin(`pin-cond ${c.block ? 'block' : ''}`, kindOf(c.kind).icon);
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
  // Leaving the page mid-zoom (e.g. right after planning a route) removes the map while Leaflet's
  // 250 ms zoom-end timer is still pending; that timer then reads the removed panes and throws
  // "_leaflet_pos". Marking the zoom finished makes that late timer return early. (By the time this
  // runs react-leaflet has already called map.remove(), so nothing else may touch the map here.)
  useEffect(() => () => { map._animatingZoom = false; }, [map]);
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
  const [reported] = useConditions();
  // Reported conditions: on this route when one is shown, otherwise everywhere in the city.
  const conds = route ? conditionsOnRoute(route, reported, city.id) : activeConditions(reported, city.id).filter((c) => c.pos);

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
          {hideDest ? null : (
            <Marker position={route.endPoint} icon={FINISH}>
              <Tooltip>{route.dest ? route.dest.name : 'Finish'}</Tooltip>
            </Marker>
          )}
          {me && <Marker position={me} icon={ME} />}
        </>
      )}
      {conds.map((c) => (
        <Marker key={c.id} position={c.pos} icon={COND(c)}>
          <Tooltip direction="top" offset={[0, -10]}>{kindOf(c.kind).label}: {c.note}{c.sample ? ' (sample)' : ''}</Tooltip>
        </Marker>
      ))}
      {here && !me && <Marker position={here} icon={ME}><Tooltip>You are here</Tooltip></Marker>}
    </MapContainer>
  );
}
