/**
 * useGeminiLive — React hook for Gemini Live API
 * Bidirectional audio streaming with function calling.
 */
import { useRef, useState, useCallback, useEffect } from 'react'
import { MicrophoneRecorder, PCMAudioPlayer } from './audioUtils'

// ─────────────────────────── CONFIG ───────────────────────────
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY
const getGeminiLiveWsUrl = (apiKey: string) =>
  `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`

export const GEMINI_LIVE_MODELS = [
  {
    id: 'models/gemini-3.1-flash-live-preview',
    label: 'Gemini 3.1 Live',
    badge: 'New',
  },
  {
    id: 'models/gemini-2.5-flash-native-audio-preview-12-2025',
    label: 'Gemini 2.5 Native',
    badge: 'Classic',
  },
] as const

export type GeminiLiveModelId = typeof GEMINI_LIVE_MODELS[number]['id']
export const DEFAULT_GEMINI_LIVE_MODEL: GeminiLiveModelId = 'models/gemini-3.1-flash-live-preview'

function normalizeGeminiLiveModel(model: string): string {
  return model.startsWith('models/') ? model : `models/${model}`
}

// ─────────────────────────── TYPES ───────────────────────────
export type ConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'ready'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error'

export interface TranscriptEntry {
  role: 'user' | 'assistant'
  text: string
  timestamp: Date
}

export interface ToolCallPayload {
  id: string
  name: string
  args: Record<string, unknown>
}

export interface UseGeminiLiveOptions {
  systemInstruction: string
  model?: GeminiLiveModelId | string
  tools: object[]
  onToolCall: (call: ToolCallPayload) => Promise<string>
  onTranscript?: (entry: TranscriptEntry) => void
  onStateChange?: (state: ConnectionState) => void
}

// ─────────────────────────── HOOK ───────────────────────────
export function useGeminiLive({
  systemInstruction,
  model = DEFAULT_GEMINI_LIVE_MODEL,
  tools,
  onToolCall,
  onTranscript,
  onStateChange,
}: UseGeminiLiveOptions) {
  const wsRef = useRef<WebSocket | null>(null)
  const playerRef = useRef<PCMAudioPlayer | null>(null)
  const recorderRef = useRef<MicrophoneRecorder | null>(null)
  const stateRef = useRef<ConnectionState>('disconnected')
  const handleMessageRef = useRef<((raw: string) => Promise<void>) | null>(null)
  // Buffer text chunks within a single model turn — flushed as one bubble at turnComplete
  const pendingAssistantTextRef = useRef<string>('')
  const pendingUserTextRef = useRef<string>('')
  // When true, discard incoming audio chunks (after user interrupt until next turn)
  const interruptedRef = useRef(false)

  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected')
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [isListening, setIsListening] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const lastErrorRef = useRef<string | null>(null)

  const updateState = useCallback(
    (s: ConnectionState) => {
      stateRef.current = s
      setConnectionState(s)
      onStateChange?.(s)
    },
    [onStateChange]
  )

  const addTranscript = useCallback(
    (entry: TranscriptEntry) => {
      setTranscript((prev) => [...prev, entry])
      onTranscript?.(entry)
    },
    [onTranscript]
  )

  // ── WebSocket message handler ──────────────────────────────
  const handleMessage = useCallback(
    async (raw: string) => {
      let msg: Record<string, unknown>
      try {
        msg = JSON.parse(raw)
      } catch {
        return
      }

      // Server-side error message
      if (msg.error) {
        const err = msg.error as Record<string, unknown>
        const errMsg = (err.message as string) || JSON.stringify(err)
        console.error('[Gemini Live] Server error:', errMsg, '| code:', err.code)
        lastErrorRef.current = `${err.code ? `[${err.code}] ` : ''}${errMsg}`
        setLastError(lastErrorRef.current)
        // Transition to error so the UI shows the error and auto-reconnect triggers
        updateState('error')
        // Close the socket cleanly so wsRef is cleared and reconnect works
        if (wsRef.current) {
          wsRef.current.close(1000, errMsg)
          wsRef.current = null
        }
        return
      }

      // Setup complete → ready to stream
      if (msg.setupComplete !== undefined) {
        updateState('ready')
        return
      }

      // Server content (audio + text)
      if (msg.serverContent) {
        const sc = msg.serverContent as Record<string, unknown>

        // Barge-in: model detected user speech while speaking → stop playback immediately
        if (sc.interrupted) {
          interruptedRef.current = true
          playerRef.current?.stop()
          // Discard any buffered partial assistant text (incomplete speech)
          pendingAssistantTextRef.current = ''
          // Always go to listening state so ARIA listens to the user's new command
          updateState('listening')
          return
        }

        if (sc.modelTurn) {
          const parts = (sc.modelTurn as Record<string, unknown>).parts as Array<
            Record<string, unknown>
          >
          if (!parts) return

          for (const part of parts) {
            // Audio chunk
            if (part.inlineData) {
              const inline = part.inlineData as { mimeType: string; data: string }
              if (inline.mimeType?.includes('audio/pcm') && inline.data) {
                // Skip audio if user interrupted this turn
                if (interruptedRef.current) continue
                updateState('speaking')
                playerRef.current?.enqueue(inline.data)
              }
            }
            // SKIP part.text — in Gemini 2.5 these are internal thinking/reasoning traces,
            // NOT the actual spoken response. Use outputTranscription for real speech text.
          }
        }

        // Input transcript (user speech) — buffer chunks, flush at end of user turn
        if (sc.inputTranscription) {
          const t = sc.inputTranscription as { text?: string }
          const text = (t.text ?? '').trim()
          // Filter noise markers and very short noise-like strings
          if (text && !text.startsWith('<noise>') && !text.startsWith('<нет') && text.length > 1) {
            pendingUserTextRef.current += (pendingUserTextRef.current ? ' ' : '') + text
            if (stateRef.current !== 'speaking') updateState('thinking')
          }
        }

        // Output transcript (ARIA speech text) — buffer chunks, flush at turnComplete
        if (sc.outputTranscription) {
          const t = sc.outputTranscription as { text?: string }
          const text = (t.text ?? '').trim()
          if (text) {
            pendingAssistantTextRef.current += (pendingAssistantTextRef.current ? ' ' : '') + text
          }
        }

        // Turn complete — flush buffers as single bubbles, then reset state
        if (sc.turnComplete) {
          const wasInterrupted = interruptedRef.current
          interruptedRef.current = false
          // Flush pending user text
          if (pendingUserTextRef.current) {
            addTranscript({ role: 'user', text: pendingUserTextRef.current, timestamp: new Date() })
            pendingUserTextRef.current = ''
          }
          // Flush pending assistant text
          if (pendingAssistantTextRef.current) {
            addTranscript({ role: 'assistant', text: pendingAssistantTextRef.current, timestamp: new Date() })
            pendingAssistantTextRef.current = ''
          }

          // If interrupted, transition immediately (audio already stopped)
          if (wasInterrupted) {
            const cur = stateRef.current
            if (cur === 'speaking' || cur === 'thinking' || cur === 'listening') {
              updateState(isListening ? 'listening' : 'ready')
            }
            return
          }

          // Wait for buffered audio to finish playing before transitioning to ready.
          // This prevents the mic from restarting while ARIA's voice is still audible.
          const finalize = () => {
            const cur = stateRef.current
            if (cur === 'speaking' || cur === 'thinking' || cur === 'listening') {
              updateState(isListening ? 'listening' : 'ready')
            }
          }
          if (playerRef.current?.isPlaying) {
            const waitForPlayback = () => {
              if (playerRef.current?.isPlaying) {
                setTimeout(waitForPlayback, 150)
              } else {
                finalize()
              }
            }
            setTimeout(waitForPlayback, 150)
          } else {
            finalize()
          }
        }

        return
      }

      // Tool call requests
      if (msg.toolCall) {
        updateState('thinking')
        const tc = msg.toolCall as { functionCalls: Array<{ id: string; name: string; args: Record<string, unknown> }> }
        const responses = []

        for (const fc of tc.functionCalls ?? []) {
          let result = ''
          try {
            result = await onToolCall({ id: fc.id, name: fc.name, args: fc.args ?? {} })
          } catch (e) {
            result = `Error: ${e}`
          }
          responses.push({
            id: fc.id,
            name: fc.name,
            response: { output: result },
          })
        }

        // Send tool responses back
        wsRef.current?.send(
          JSON.stringify({
            toolResponse: { functionResponses: responses },
          })
        )
        return
      }

      // Input transcript at root level (fallback for some API versions)
      if (msg.inputTranscription) {
        const t = msg.inputTranscription as { text?: string }
        const text = (t.text ?? '').trim()
        if (text && !text.startsWith('<noise>') && !text.startsWith('<нет') && text.length > 1) {
          pendingUserTextRef.current += (pendingUserTextRef.current ? ' ' : '') + text
          updateState('thinking')
        }
      }
    },
    [updateState, addTranscript, onToolCall, isListening]
  )

  // Keep ref always pointing to latest handleMessage (avoid stale closure on ws.onmessage)
  useEffect(() => { handleMessageRef.current = handleMessage }, [handleMessage])

  // ── Connect to Gemini Live ─────────────────────────────────
  const connect = useCallback(async () => {
    // If already connected or connecting, skip
    if (wsRef.current && wsRef.current.readyState <= WebSocket.OPEN) return
    if (!GEMINI_API_KEY) {
      const error = 'VITE_GEMINI_API_KEY is not configured'
      lastErrorRef.current = error
      setLastError(error)
      updateState('error')
      return
    }
    // Clean up any stale WS that might be in CLOSING state
    if (wsRef.current) {
      wsRef.current.onclose = null
      wsRef.current.onerror = null
      wsRef.current.onmessage = null
      try { wsRef.current.close() } catch { /* ignore */ }
      wsRef.current = null
    }
    updateState('connecting')

    // Create audio player — do NOT await resume() here because browsers
    // block AudioContext.resume() until a user gesture, causing connect() to hang.
    // The player will auto-resume when the first audio chunk arrives.
    try {
      playerRef.current = new PCMAudioPlayer(24000)
      playerRef.current.resume().catch(() => {/* will retry when audio arrives */})
    } catch (e) {
      console.warn('[Gemini Live] PCMAudioPlayer init error (non-fatal):', e)
    }

    const ws = new WebSocket(getGeminiLiveWsUrl(GEMINI_API_KEY))
    wsRef.current = ws

    ws.onopen = () => {
      // Guard: if a newer WS was created (StrictMode double-fire), don't send setup on stale WS
      if (wsRef.current !== ws) { ws.close(1000, 'stale'); return }
      ws.send(
        JSON.stringify({
          setup: {
            model: normalizeGeminiLiveModel(model),
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Aoede' },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            tools,
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        })
      )
    }

    // IMPORTANT: in browsers ws.data can be a Blob — must await .text()
    ws.onmessage = async (e) => {
      const raw = e.data instanceof Blob ? await (e.data as Blob).text() : (e.data as string)
      handleMessageRef.current?.(raw)
    }

    ws.onerror = (ev) => {
      // Only handle errors for the current active WebSocket
      if (wsRef.current !== ws) return
      console.error('[Gemini Live] WebSocket error', ev)
      updateState('error')
    }

    ws.onclose = (e) => {
      // Guard: only process close for the CURRENT active WebSocket.
      // Without this, a stale WS's delayed onclose (from StrictMode double-fire
      // or reconnect) would nullify the active WS ref and break the connection.
      if (wsRef.current !== ws) return
      wsRef.current = null
      recorderRef.current?.stop()
      recorderRef.current = null
      setIsListening(false)
      const reason = e.reason || lastErrorRef.current || ''
      console.warn('[Gemini Live] WebSocket closed', e.code, reason)
      if (e.code !== 1000) {
        const errText = reason || `WebSocket closed (code ${e.code})`
        lastErrorRef.current = errText
        setLastError(errText)
        updateState('error')
      } else {
        updateState('disconnected')
      }
    }
  }, [systemInstruction, model, tools, handleMessage, updateState])

  // ── Disconnect ─────────────────────────────────────────────
  const disconnect = useCallback(() => {
    recorderRef.current?.stop()
    recorderRef.current = null
    playerRef.current?.stop()
    playerRef.current = null
    if (wsRef.current) {
      wsRef.current.close(1000, 'User disconnected')
      wsRef.current = null
    }
    setIsListening(false)
    updateState('disconnected')
  }, [updateState])

  // ── Start / stop microphone ────────────────────────────────
  const startListening = useCallback(async () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    if (recorderRef.current?.active) return

    const recorder = new MicrophoneRecorder((base64) => {
      // Don't send mic audio while ARIA is speaking — prevents echo feedback loop.
      // Browser echoCancellation doesn't work with AudioContext playback.
      if (stateRef.current === 'speaking') return
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            realtimeInput: {
              audio: { data: base64, mimeType: 'audio/pcm;rate=16000' },
            },
          })
        )
      }
    })

    try {
      await recorder.start()
      recorderRef.current = recorder
      setIsListening(true)
      updateState('listening')
    } catch (err) {
      console.error('Mic error:', err)
      updateState('error')
    }
  }, [updateState])

  const stopListening = useCallback(() => {
    recorderRef.current?.stop()
    recorderRef.current = null
    setIsListening(false)
    if (stateRef.current === 'listening') {
      updateState(wsRef.current ? 'ready' : 'disconnected')
    }
  }, [updateState])

  /** Send a text message (for testing or text-driven commands) */
  const sendText = useCallback((text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    wsRef.current.send(
      JSON.stringify({
        realtimeInput: { text },
      })
    )
    addTranscript({ role: 'user', text, timestamp: new Date() })
    updateState('thinking')
  }, [addTranscript, updateState])

  /** Interrupt current speech */
  const interrupt = useCallback(() => {
    interruptedRef.current = true
    playerRef.current?.stop()
    if (stateRef.current === 'speaking') {
      updateState(isListening ? 'listening' : 'ready')
    }
  }, [isListening, updateState])

  const clearTranscript = useCallback(() => setTranscript([]), [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    connectionState,
    transcript,
    isListening,
    lastError,
    connect,
    disconnect,
    startListening,
    stopListening,
    sendText,
    interrupt,
    clearTranscript,
    isConnected: connectionState !== 'disconnected' && connectionState !== 'error',
  }
}
