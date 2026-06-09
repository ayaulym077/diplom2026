import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import smartService from '@/services/smartService'

let lastPageEvent = ''
let lastPageEventAt = 0
let lastErrorEvent = ''
let lastErrorEventAt = 0

function shouldSkipDuplicate(key: string, lastKey: string, lastAt: number, windowMs: number) {
  const now = Date.now()
  return key === lastKey && now - lastAt < windowMs
}

export default function ClientActivityTracker() {
  const location = useLocation()
  const { isAuthenticated, user } = useAuthStore()

  useEffect(() => {
    if (!isAuthenticated || !user) return

    const pageKey = `${location.pathname}${location.search}${location.hash}`
    if (shouldSkipDuplicate(pageKey, lastPageEvent, lastPageEventAt, 1200)) {
      return
    }

    lastPageEvent = pageKey
    lastPageEventAt = Date.now()

    smartService.recordEvent({
      event_type: 'page_view',
      page_url: location.pathname,
      metadata: {
        search: location.search || undefined,
        hash: location.hash || undefined,
      },
    }).catch(() => {})
  }, [isAuthenticated, location.hash, location.pathname, location.search, user])

  useEffect(() => {
    if (!isAuthenticated || !user) return

    const sendErrorEvent = (eventType: string, message: string, metadata?: Record<string, unknown>) => {
      const key = `${eventType}:${message}`
      if (shouldSkipDuplicate(key, lastErrorEvent, lastErrorEventAt, 2000)) {
        return
      }

      lastErrorEvent = key
      lastErrorEventAt = Date.now()

      smartService.recordEvent({
        event_type: eventType,
        page_url: location.pathname,
        metadata: {
          message,
          ...metadata,
        },
      }).catch(() => {})
    }

    const handleError = (event: ErrorEvent) => {
      sendErrorEvent('frontend_error', event.message || 'Unknown frontend error', {
        source: event.filename || undefined,
        line: event.lineno || undefined,
        column: event.colno || undefined,
      })
    }

    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason
      const message = typeof reason === 'string'
        ? reason
        : reason?.message || 'Unhandled promise rejection'

      sendErrorEvent('frontend_rejection', message)
    }

    window.addEventListener('error', handleError)
    window.addEventListener('unhandledrejection', handleRejection)

    return () => {
      window.removeEventListener('error', handleError)
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [isAuthenticated, location.pathname, user])

  return null
}
