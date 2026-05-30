/**
 * LiveMap — production-ready MapLibre GL map component.
 *
 * Features:
 *  - Thunderforest Transport Dark tile layer via VITE_MAP_TILE_URL
 *  - Severity-coded animated markers (critical pulsing red, etc.)
 *  - Click popups with incident summary
 *  - Memory-leak-free: removes all markers + destroys map on unmount
 *  - Loading, empty, and error states
 *  - Fully responsive; height configurable via prop
 */

import { useEffect, useRef, useCallback, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css' // We keep the CSS static, but the JS dynamic


// ─── Types ────────────────────────────────────────────────────────────────────
export interface MapIncident {
  id: string
  lat: number
  lng: number
  severity_tier: 'critical' | 'high' | 'probable' | 'possible' | 'resolved' | string
  status: string
  road_name?: string | null
}

interface LiveMapProps {
  incidents?: MapIncident[]
  /** CSS height value, e.g. '400px' or '50vh' */
  height?: string
  className?: string
  /** Called when user clicks a marker */
  onIncidentClick?: (incidentId: string) => void
  /** Override map center. Defaults to Chennai, India. */
  center?: [number, number]
  /** Override zoom level. Defaults to 10. */
  zoom?: number
  /** If true, disable clustering label and show raw markers only */
  singleMarker?: boolean
}

// ─── Constants ────────────────────────────────────────────────────────────────
const DEFAULT_CENTER: [number, number] = [80.2707, 13.0827] // Chennai
const DEFAULT_ZOOM = 10

const SEVERITY_COLOURS: Record<string, string> = {
  critical: '#dc2626',
  high: '#f97316',
  probable: '#eab308',
  possible: '#3b82f6',
  resolved: '#22c55e',
}

function getSeverityColour(tier: string): string {
  return SEVERITY_COLOURS[tier?.toLowerCase()] ?? '#6366f1'
}

// ─── Marker HTML factory ──────────────────────────────────────────────────────
function createMarkerElement(incident: MapIncident): HTMLDivElement {
  const colour = getSeverityColour(incident.severity_tier)
  const isActive = incident.status !== 'resolved'

  const el = document.createElement('div')
  el.setAttribute('role', 'button')
  el.setAttribute('aria-label', `Incident ${incident.id}, ${incident.severity_tier}`)
  el.style.cssText = `
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: ${colour};
    border: 2px solid rgba(255,255,255,0.9);
    cursor: pointer;
    box-shadow: 0 0 0 0 ${colour};
    ${isActive ? `animation: sos-pulse-${incident.severity_tier} 2s ease-out infinite;` : ''}
    position: relative;
  `

  if (isActive) {
    const ring = document.createElement('div')
    ring.style.cssText = `
      position: absolute;
      inset: -4px;
      border-radius: 50%;
      border: 2px solid ${colour};
      opacity: 0.5;
      animation: sos-ring 2s ease-out infinite;
      pointer-events: none;
    `
    el.appendChild(ring)
  }

  return el
}

// ─── Inject keyframe animations once ─────────────────────────────────────────
let animationsInjected = false
function injectAnimations(): void {
  if (animationsInjected || typeof document === 'undefined') return
  animationsInjected = true
  const style = document.createElement('style')
  style.textContent = `
    @keyframes sos-ring {
      0%   { transform: scale(1);   opacity: 0.6; }
      100% { transform: scale(2.5); opacity: 0;   }
    }
  `
  document.head.appendChild(style)
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function LiveMap({
  incidents = [],
  height = '400px',
  className = '',
  onIncidentClick,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  singleMarker = false,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markersRef = useRef<maplibregl.Marker[]>([])
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)

  const tileUrl = import.meta.env.VITE_MAP_TILE_URL as string | undefined
  const mapConfigError = !tileUrl ? 'Map tile URL not configured. Set VITE_MAP_TILE_URL in your .env file.' : null

  // ── Cleanup helpers ──────────────────────────────────────────────────────────
  const clearMarkers = useCallback(() => {
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []
    popupRef.current?.remove()
    popupRef.current = null
  }, [])

  // ── Initialise map ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    if (!tileUrl) return

    let isMounted = true

    const loadMap = async () => {
      injectAnimations()
      const maplibregl = (await import('maplibre-gl')).default

      if (!isMounted || !containerRef.current) return

      const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          thunderforest: {
            type: 'raster',
            tiles: [tileUrl],
            tileSize: 256,
            attribution: '© <a href="https://www.thunderforest.com/" target="_blank">Thunderforest</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>',
          },
        },
        layers: [
          {
            id: 'thunderforest-tiles',
            type: 'raster',
            source: 'thunderforest',
            minzoom: 0,
            maxzoom: 22,
          },
        ],
      },
      center,
      zoom,
      attributionControl: false,
    })

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right',
    )

    map.on('load', () => {
      if (!isMounted) return
      mapRef.current = map
      setMapReady(true)
    })

    map.on('error', (e) => {
      console.error('[LiveMap] Map error:', e)
      if (isMounted) setMapError('Map failed to load. Please check your internet connection.')
    })
    }
    
    loadMap()

    return () => {
      isMounted = false
      clearMarkers()
      if (mapRef.current) {
        mapRef.current.remove()
        mapRef.current = null
      }
      setMapReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tileUrl])

  // ── Re-centre when props change ──────────────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return
    mapRef.current.flyTo({ center, zoom, duration: 800 })
  }, [center, zoom, mapReady])

  // ── Render markers whenever incidents change ──────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || !mapReady) return

    clearMarkers()

    if (incidents.length === 0) return

    const validIncidents = incidents.filter(
      (inc) => inc.lat != null && inc.lng != null && !isNaN(inc.lat) && !isNaN(inc.lng),
    )

    validIncidents.forEach((incident) => {
      const el = createMarkerElement(incident)
      const colour = getSeverityColour(incident.severity_tier)

      const loadMarker = async () => {
        const maplibregl = (await import('maplibre-gl')).default
        if (!mapRef.current) return

        const popup = new maplibregl.Popup({
          offset: 14,
          closeButton: true,
          className: 'sos-popup',
          maxWidth: '220px',
        }).setHTML(`
          <div style="font-family: system-ui, sans-serif; padding: 6px 2px;">
            <div style="display:flex; align-items:center; gap:6px; margin-bottom:6px;">
              <span style="width:10px; height:10px; border-radius:50%; background:${colour}; flex-shrink:0;"></span>
              <strong style="font-size:13px; color:#f1f5f9;">${incident.severity_tier?.toUpperCase()}</strong>
            </div>
            <p style="font-size:11px; color:#94a3b8; margin:0 0 3px;">
              ${incident.road_name ?? `${incident.lat.toFixed(4)}, ${incident.lng.toFixed(4)}`}
            </p>
            <p style="font-size:11px; color:#64748b; margin:0; text-transform:capitalize;">
              Status: ${incident.status}
            </p>
            <p style="font-size:10px; color:#475569; margin:4px 0 0; font-family:monospace;">
              ${incident.id}
            </p>
          </div>
        `)

        el.addEventListener('click', () => {
          onIncidentClick?.(incident.id)
        })

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([incident.lng, incident.lat])
          .setPopup(popup)
          .addTo(mapRef.current!)

        markersRef.current.push(marker)
      }
      
      loadMarker()
    })

    // Auto-fit bounds when multiple markers
    if (!singleMarker && validIncidents.length > 1) {
      import('maplibre-gl').then(mod => {
        const maplibregl = mod.default
        if (!mapRef.current) return
        const bounds = new maplibregl.LngLatBounds()
        validIncidents.forEach((inc) => bounds.extend([inc.lng, inc.lat]))
        mapRef.current.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 600 })
      })
    }
  }, [incidents, mapReady, clearMarkers, onIncidentClick, singleMarker])

  // ── Render ───────────────────────────────────────────────────────────────────
  const displayError = mapError ?? mapConfigError
  if (displayError) {
    return (
      <div
        className={`flex items-center justify-center bg-surface-900 border border-surface-800 rounded-xl text-center p-6 ${className}`}
        style={{ height }}
      >
        <div>
          <p className="text-severity-critical text-sm font-semibold mb-1">⚠ Map Error</p>
          <p className="text-surface-400 text-xs max-w-xs">{displayError}</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`relative overflow-hidden rounded-xl ${className}`} style={{ height }}>
      {/* Map container */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Loading skeleton */}
      {!mapReady && (
        <div className="absolute inset-0 bg-surface-900 flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-surface-400 text-xs">Loading map…</p>
          </div>
        </div>
      )}

      {/* Empty state overlay */}
      {mapReady && incidents.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="bg-surface-900/80 backdrop-blur-sm rounded-xl px-4 py-3 text-center">
            <p className="text-surface-400 text-sm">No incidents to display</p>
          </div>
        </div>
      )}

      {/* Popup dark theme override */}
      <style>{`
        .sos-popup .maplibregl-popup-content {
          background: #1a1a2e;
          border: 1px solid #2a2a3e;
          border-radius: 10px;
          padding: 10px 12px;
          box-shadow: 0 8px 24px rgba(0,0,0,0.6);
          color: #e2e8f0;
        }
        .sos-popup .maplibregl-popup-tip {
          border-top-color: #1a1a2e;
        }
        .sos-popup .maplibregl-popup-close-button {
          color: #64748b;
          font-size: 16px;
          line-height: 1;
          padding: 4px 6px;
        }
        .sos-popup .maplibregl-popup-close-button:hover { color: #f1f5f9; }
        .maplibregl-ctrl-top-right { margin: 8px 8px 0 0; }
        .maplibregl-ctrl-group { background: #1a1a2e !important; border: 1px solid #2a2a3e !important; }
        .maplibregl-ctrl button { color: #e2e8f0 !important; }
      `}</style>
    </div>
  )
}
