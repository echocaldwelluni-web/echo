import { useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Custom HTML pin — avoids Leaflet's default marker image breaking under bundlers.
const pinIcon = L.divIcon({
  className: 'scrape-pin',
  html: '<span class="scrape-pin-dot"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

// Updates the center when the user clicks the map.
function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

// Reports the current zoom level up to the parent.
function ZoomWatcher({ onZoom }) {
  const map = useMapEvents({
    zoomend() {
      onZoom(map.getZoom())
    },
  })
  return null
}

// Flies to a new point when `recenter` changes (a fresh object signals intent).
function MapController({ recenter }) {
  const map = useMap()
  useEffect(() => {
    if (recenter) map.flyTo([recenter.lat, recenter.lng], map.getZoom(), { duration: 0.6 })
  }, [recenter, map])
  return null
}

export default function ScrapeMap({ center, radiusKm, zoom, recenter, onPick, onZoom }) {
  return (
    <div className="scrape-map">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom
        className="scrape-map-canvas"
      >
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Circle
          center={[center.lat, center.lng]}
          radius={radiusKm * 1000}
          pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.12, weight: 2 }}
        />
        <Marker
          position={[center.lat, center.lng]}
          icon={pinIcon}
          draggable
          eventHandlers={{
            dragend(e) {
              const { lat, lng } = e.target.getLatLng()
              onPick({ lat, lng })
            },
          }}
        />
        <ClickHandler onPick={onPick} />
        <ZoomWatcher onZoom={onZoom} />
        <MapController recenter={recenter} />
      </MapContainer>
      <p className="scrape-map-hint">Click the map or drag the pin to set the search center</p>
    </div>
  )
}
