import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/authStore'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/v1'

export function useIncidentStream() {
  const queryClient = useQueryClient()
  const accessToken = useAuthStore((state) => state.accessToken)

  useEffect(() => {
    if (!accessToken) return

    // EventSource needs token in query param because it doesn't support Authorization header
    const eventSource = new EventSource(`${BASE_URL}/incidents/stream?token=${accessToken}`)

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'INCIDENT_NEW' || data.type === 'INCIDENT_UPDATE') {
          // Invalidate caches so the map and list fetch fresh data
          queryClient.invalidateQueries({ queryKey: ['incidents'] })
          queryClient.invalidateQueries({ queryKey: ['activeMapIncidents'] })
        }
      } catch (err) {
        console.error('Error parsing SSE message:', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE Error:', err)
      // EventSource auto-reconnects, but we can log it here.
    }

    return () => {
      eventSource.close()
    }
  }, [accessToken, queryClient])
}
