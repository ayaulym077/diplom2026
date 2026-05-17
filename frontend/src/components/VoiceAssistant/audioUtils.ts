/**
 * Audio utilities for Gemini Live API
 * - PCM capture at 16kHz (input to Gemini)
 * - PCM playback at 24kHz (output from Gemini)
 */

/** Convert Float32 samples [-1, 1] → Int16 PCM bytes */
export function float32ToInt16(float32Array: Float32Array): Int16Array {
  const int16 = new Int16Array(float32Array.length)
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]))
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff
  }
  return int16
}

/** Convert Int16 PCM samples → Float32 [-1, 1] */
export function int16ToFloat32(int16Array: Int16Array): Float32Array {
  const float32 = new Float32Array(int16Array.length)
  for (let i = 0; i < int16Array.length; i++) {
    float32[i] = int16Array[i] / (int16Array[i] < 0 ? 0x8000 : 0x7fff)
  }
  return float32
}

/** Encode ArrayBuffer / typed array to base64 string */
export function encodeBase64(buffer: ArrayBuffer | SharedArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

/** Decode base64 string to ArrayBuffer */
export function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

/** Create an AudioContext at the desired sample rate (falls back to native) */
export function createAudioContext(sampleRate: number): AudioContext {
  return new AudioContext({ sampleRate })
}

/**
 * Downsamples a Float32Array from one rate to another.
 * Used when the browser AudioContext can't honour 16kHz for capture.
 */
export function downsample(
  source: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) return source
  const ratio = fromRate / toRate
  const outLength = Math.round(source.length / ratio)
  const out = new Float32Array(outLength)
  for (let i = 0; i < outLength; i++) {
    out[i] = source[Math.round(i * ratio)]
  }
  return out
}

/**
 * Queued PCM audio player — feeds AudioContext with back-to-back PCM chunks
 * so playback is smooth without gaps.
 */
export class PCMAudioPlayer {
  private ctx: AudioContext
  private nextPlayTime = 0
  private readonly sampleRate: number
  private sources: AudioBufferSourceNode[] = []

  constructor(sampleRate = 24000) {
    this.sampleRate = sampleRate
    this.ctx = new AudioContext({ sampleRate })
  }

  /** Resume context (required after user gesture) */
  async resume() {
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume()
    }
  }

  /** Enqueue raw base64-encoded PCM chunk (Int16, little-endian) */
  enqueue(base64Data: string) {
    // Resume AudioContext on first audio chunk (required after browser user-gesture policy)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }

    const arrayBuffer = decodeBase64(base64Data)
    const int16 = new Int16Array(arrayBuffer)
    const float32 = int16ToFloat32(int16)

    const audioBuffer = this.ctx.createBuffer(1, float32.length, this.sampleRate)
    audioBuffer.getChannelData(0).set(float32)

    const source = this.ctx.createBufferSource()
    source.buffer = audioBuffer
    source.connect(this.ctx.destination)

    const now = this.ctx.currentTime
    const startAt = Math.max(now, this.nextPlayTime)
    source.start(startAt)
    this.nextPlayTime = startAt + audioBuffer.duration

    // Track source for clean stop
    this.sources.push(source)
    source.onended = () => {
      this.sources = this.sources.filter(s => s !== source)
    }
  }

  /** Stop all playing and scheduled audio immediately */
  stop() {
    for (const src of this.sources) {
      try { src.stop() } catch { /* already stopped */ }
    }
    this.sources = []
    this.nextPlayTime = 0
  }

  get isPlaying() {
    return this.sources.length > 0
  }

  get context() {
    return this.ctx
  }
}

/**
 * Microphone recorder using AudioWorklet (modern, non-deprecated).
 * Captures at 16kHz PCM16 and streams base64 chunks via callback.
 */

// AudioWorklet code — runs in separate thread, sends Int16 chunks
const WORKLET_CODE = `
class PCMCapture extends AudioWorkletProcessor {
  constructor() { super(); this._buf = []; this._size = 2048; }
  process(inputs) {
    const ch = inputs[0]?.[0]; if (!ch) return true;
    for (let i = 0; i < ch.length; i++) this._buf.push(ch[i]);
    while (this._buf.length >= this._size) {
      const chunk = this._buf.splice(0, this._size);
      const i16 = new Int16Array(this._size);
      for (let i = 0; i < this._size; i++)
        i16[i] = Math.max(-32768, Math.min(32767, Math.round(chunk[i] * 32767)));
      this.port.postMessage(i16.buffer, [i16.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-capture', PCMCapture);
`

export class MicrophoneRecorder {
  private stream: MediaStream | null = null
  private audioCtx: AudioContext | null = null
  private worklet: AudioWorkletNode | null = null
  private blobUrl: string | null = null
  private onData: (base64: string) => void

  constructor(onData: (base64: string) => void) {
    this.onData = onData
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: 16000,
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
      video: false,
    })

    // Create AudioContext — do NOT await resume() as it may hang without a user gesture.
    // The context will auto-resume after any user interaction (click/tap), which
    // has already happened when startListening() is triggered by a button press.
    this.audioCtx = new AudioContext({ sampleRate: 16000 })
    this.audioCtx.resume().catch(() => {})  // fire-and-forget

    // Load worklet from Blob URL (no separate file needed)
    const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' })
    this.blobUrl = URL.createObjectURL(blob)
    await this.audioCtx.audioWorklet.addModule(this.blobUrl)

    const src = this.audioCtx.createMediaStreamSource(this.stream)
    this.worklet = new AudioWorkletNode(this.audioCtx, 'pcm-capture')

    // Worklet sends Int16 ArrayBuffer chunks → convert to base64
    this.worklet.port.onmessage = (ev: MessageEvent<ArrayBuffer>) => {
      this.onData(encodeBase64(ev.data))
    }

    src.connect(this.worklet)
    // NOTE: do NOT connect worklet to destination — avoids mic feedback
  }

  stop() {
    this.worklet?.disconnect()
    this.worklet?.port.close()
    this.audioCtx?.close()
    this.stream?.getTracks().forEach((t) => t.stop())
    if (this.blobUrl) URL.revokeObjectURL(this.blobUrl)
    this.stream = null
    this.audioCtx = null
    this.worklet = null
    this.blobUrl = null
  }

  get active() {
    return !!this.stream
  }
}
