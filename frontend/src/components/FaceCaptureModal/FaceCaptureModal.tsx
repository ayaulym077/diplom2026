import { useRef, useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Webcam from 'react-webcam'
import {
  CameraIcon,
  ArrowPathIcon,
  CheckIcon,
  XMarkIcon,
  FaceSmileIcon,
} from '@heroicons/react/24/outline'

interface FaceCaptureModalProps {
  isOpen: boolean
  onClose: () => void
  onCapture: (imageBase64: string) => void
  isLoading?: boolean
}

type CaptureStep = 'preview' | 'captured' | 'error'

export default function FaceCaptureModal({
  isOpen,
  onClose,
  onCapture,
  isLoading = false,
}: FaceCaptureModalProps) {
  const webcamRef = useRef<Webcam>(null)
  const [step, setStep] = useState<CaptureStep>('preview')
  const [capturedImage, setCapturedImage] = useState<string | null>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [cameraError, setCameraError] = useState(false)
  const [scanLine, setScanLine] = useState(0)

  // Animating scan line up/down
  useEffect(() => {
    if (!isOpen || step !== 'preview') return
    const interval = setInterval(() => {
      setScanLine((prev) => (prev >= 100 ? 0 : prev + 1))
    }, 20)
    return () => clearInterval(interval)
  }, [isOpen, step])

  // Reset on open
  useEffect(() => {
    if (isOpen) {
      setStep('preview')
      setCapturedImage(null)
      setCountdown(null)
      setCameraError(false)
    }
  }, [isOpen])

  const startCountdown = useCallback(() => {
    setCountdown(3)
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer)
          return null
        }
        return prev - 1
      })
    }, 1000)

    // Capture after 3 seconds
    setTimeout(() => {
      if (webcamRef.current) {
        const image = webcamRef.current.getScreenshot({ width: 640, height: 480 })
        if (image) {
          setCapturedImage(image)
          setStep('captured')
        } else {
          setStep('error')
        }
      }
      clearInterval(timer)
      setCountdown(null)
    }, 3000)
  }, [])

  const handleRetake = () => {
    setStep('preview')
    setCapturedImage(null)
    setCountdown(null)
  }

  const handleConfirm = () => {
    if (capturedImage) {
      // Pass full data URL — backend service strips the prefix
      onCapture(capturedImage)
    }
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <motion.div
        key="face-capture-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          key="face-capture-modal"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 400 }}
          className="w-full max-w-md bg-gradient-to-br from-slate-900/95 to-indigo-950/95 backdrop-blur-2xl border border-white/10 rounded-3xl overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center">
                <CameraIcon className="w-4 h-4 text-indigo-400" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-sm">Биометрическое сканирование</h3>
                <p className="text-white/40 text-xs">Face ID Authentication</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-all"
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Camera Area */}
          <div className="relative p-6">
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/50 border border-white/10">
              {step === 'preview' && !cameraError && (
                <>
                  <Webcam
                    ref={webcamRef}
                    audio={false}
                    screenshotFormat="image/jpeg"
                    screenshotQuality={0.92}
                    videoConstraints={{
                      width: { ideal: 640 },
                      height: { ideal: 480 },
                      facingMode: 'user',
                    }}
                    onUserMediaError={() => setCameraError(true)}
                    className="w-full h-full object-cover"
                    mirrored
                  />

                  {/* Face guide overlay */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    {/* Corner brackets */}
                    <div className="relative w-48 h-56">
                      {/* Top-left */}
                      <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-indigo-400 rounded-tl-lg" />
                      {/* Top-right */}
                      <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-indigo-400 rounded-tr-lg" />
                      {/* Bottom-left */}
                      <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-indigo-400 rounded-bl-lg" />
                      {/* Bottom-right */}
                      <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-indigo-400 rounded-br-lg" />

                      {/* Scanning line */}
                      <div
                        className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-indigo-400 to-transparent opacity-80 transition-none"
                        style={{ top: `${scanLine}%` }}
                      />
                    </div>
                  </div>

                  {/* Countdown overlay */}
                  <AnimatePresence>
                    {countdown !== null && (
                      <motion.div
                        initial={{ scale: 2, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        className="absolute inset-0 flex items-center justify-center bg-black/30"
                      >
                        <motion.span
                          key={countdown}
                          initial={{ scale: 1.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.5, opacity: 0 }}
                          className="text-8xl font-bold text-white drop-shadow-2xl"
                        >
                          {countdown}
                        </motion.span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {step === 'captured' && capturedImage && (
                <div className="relative w-full h-full">
                  <img
                    src={capturedImage}
                    alt="Captured"
                    className="w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }}
                  />
                  {/* Success overlay */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 flex items-center justify-center bg-emerald-500/20"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', delay: 0.2 }}
                      className="w-16 h-16 rounded-full bg-emerald-500/80 flex items-center justify-center"
                    >
                      <CheckIcon className="w-8 h-8 text-white" />
                    </motion.div>
                  </motion.div>
                </div>
              )}

              {(step === 'error' || cameraError) && (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white/50">
                  <CameraIcon className="w-12 h-12" />
                  <p className="text-sm">Камера недоступна</p>
                  <p className="text-xs text-white/30">Разрешите доступ к камере</p>
                </div>
              )}
            </div>

            {/* Status text */}
            <div className="mt-4 text-center">
              {step === 'preview' && countdown === null && (
                <p className="text-white/60 text-sm">
                  <FaceSmileIcon className="w-4 h-4 inline mr-1 mb-0.5" />
                  Расположите лицо в рамке и нажмите кнопку
                </p>
              )}
              {step === 'preview' && countdown !== null && (
                <p className="text-indigo-300 text-sm animate-pulse">Не двигайтесь...</p>
              )}
              {step === 'captured' && (
                <p className="text-emerald-400 text-sm font-medium">Фото готово — подтвердите или переснимите</p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="px-6 pb-6 flex gap-3">
            {step === 'preview' && (
              <button
                onClick={startCountdown}
                disabled={countdown !== null || cameraError}
                className="flex-1 h-12 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-900/50"
              >
                <CameraIcon className="w-5 h-5" />
                {countdown !== null ? `Съёмка через ${countdown}...` : 'Сделать снимок'}
              </button>
            )}

            {step === 'captured' && (
              <>
                <button
                  onClick={handleRetake}
                  className="h-12 px-5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white font-medium text-sm transition-all flex items-center gap-2"
                >
                  <ArrowPathIcon className="w-4 h-4" />
                  Переснять
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={isLoading}
                  className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/50"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Распознавание...
                    </>
                  ) : (
                    <>
                      <CheckIcon className="w-5 h-5" />
                      Войти по Face ID
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
