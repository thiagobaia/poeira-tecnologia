"use client";

import { cn } from "@/lib/cn";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";

// Ícone SVG embutido (data URI) — evita depender de resolução de assets estáticos
// do Leaflet via bundler, que não funciona de forma confiável com o Turbopack.
const PIN_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="30" height="42" viewBox="0 0 30 42">
  <path fill="#E86A3C" stroke="#ffffff" stroke-width="1.5" d="M15 1C7.268 1 1 7.268 1 15c0 10.5 14 25 14 25s14-14.5 14-25C29 7.268 22.732 1 15 1z"/>
  <circle cx="15" cy="15" r="6" fill="#ffffff"/>
</svg>`.trim();

const defaultIcon = L.icon({
  iconUrl: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(PIN_SVG)}`,
  iconSize: [30, 42],
  iconAnchor: [15, 42],
  popupAnchor: [0, -38],
});

const OSM_TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

type LeafletMapViewProps = {
  latitude: number;
  longitude: number;
  /** Zoom inicial/recentralização. Padrão: 16 (nível de rua). */
  zoom?: number;
  /** Ativa arrastar o marcador e clicar no mapa para mover o pin. */
  draggable?: boolean;
  /** Desativa controles de interação do mapa (zoom, scroll, teclado) para exibição estática. */
  readOnly?: boolean;
  /** Oculta o marcador (ex.: antes do endereço ser definido). Padrão: true. */
  showMarker?: boolean;
  onPositionChange?: (latitude: number, longitude: number) => void;
  className?: string;
};

function Recenter({
  latitude,
  longitude,
  zoom,
}: {
  latitude: number;
  longitude: number;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView([latitude, longitude], zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  return null;
}

function ClickToMove({
  onMove,
}: {
  onMove: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    click(event) {
      onMove(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export function LeafletMapView({
  latitude,
  longitude,
  zoom = 16,
  draggable = false,
  readOnly = false,
  showMarker = true,
  onPositionChange,
  className,
}: LeafletMapViewProps) {
  return (
    <MapContainer
      center={[latitude, longitude]}
      zoom={zoom}
      zoomControl={!readOnly}
      scrollWheelZoom={!readOnly}
      doubleClickZoom={!readOnly}
      touchZoom={!readOnly}
      keyboard={!readOnly}
      dragging
      className={cn(
        "z-0 h-[200px] w-full overflow-hidden rounded-xl border border-border",
        className,
      )}
    >
      <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} maxZoom={19} />
      {showMarker ? (
        <Marker
          position={[latitude, longitude]}
          icon={defaultIcon}
          draggable={draggable}
          eventHandlers={
            draggable
              ? {
                  dragend: (event) => {
                    const position = event.target.getLatLng();
                    onPositionChange?.(position.lat, position.lng);
                  },
                }
              : undefined
          }
        />
      ) : null}
      {draggable ? (
        <ClickToMove
          onMove={(lat, lng) => onPositionChange?.(lat, lng)}
        />
      ) : null}
      <Recenter latitude={latitude} longitude={longitude} zoom={zoom} />
    </MapContainer>
  );
}
