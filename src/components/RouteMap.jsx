import { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, CircleMarker, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { CITY, BUSINESSES } from '../data.js';
import { slicePath, pointAt } from '../geo.js';

const pin = (cls, label) =>
  L.divIcon({ className: '', html: `<div class="pin ${cls}">${label}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

const START = pin('pin-start', 'S');
const FINISH = pin('pin-finish', '★');
const ME = L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] });

function Fit({ route }) {
  const map = useMap();
  useEffect(() => {
    if (route) map.fitBounds(L.latLngBounds(route.path), { padding: [40, 40] });
    else map.setView(CITY.center, CITY.zoom);
  }, [route?.id]);
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(t);
  });
  return null;
}

const tierColor = (t) => (t === 'organic' ? '#2f6b4f' : '#d9831f');

export default function RouteMap({ route, progress = null, surprise = false, revealKm = null, onPick }) {
  const visibleKm = surprise && revealKm != null ? revealKm : route?.distance;
  const shown = route ? slicePath(route.path, route.cum, visibleKm) : null;
  const done = route && progress != null ? slicePath(route.path, route.cum, progress) : null;
  const me = route && progress != null ? pointAt(route.path, route.cum, progress) : null;
  const finished = progress != null && route && progress >= route.distance - 0.01;
  const hideDest = surprise && !finished;

  return (
    <MapContainer center={CITY.center} zoom={CITY.zoom} className="map" zoomControl={false} attributionControl>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <Fit route={route} />

      {!route &&
        BUSINESSES.map((b) => (
          <CircleMarker key={b.id} center={b.pos} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: tierColor(b.tier), fillOpacity: 1 }}
            eventHandlers={{ click: () => onPick?.(b) }}>
            <Tooltip direction="top" offset={[0, -6]}>{b.name}{b.tier !== 'organic' ? ' · Sponsored' : ''}</Tooltip>
          </CircleMarker>
        ))}

      {route && (
        <>
          <Polyline positions={route.path} pathOptions={{ color: '#14261f', weight: 9, opacity: 0.08 }} />
          <Polyline positions={shown} pathOptions={{ color: '#ff5a1f', weight: 5, opacity: 0.95, lineCap: 'round' }} />
          {done && <Polyline positions={done} pathOptions={{ color: '#14261f', weight: 5, opacity: 0.9 }} />}
          <Marker position={route.path[0]} icon={START}><Tooltip>Start</Tooltip></Marker>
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
    </MapContainer>
  );
}
