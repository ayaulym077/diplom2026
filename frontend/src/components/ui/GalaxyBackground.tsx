import { useEffect, useRef } from 'react'

export default function GalaxyBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    let animationFrameId: number
    
    // Mouse tracking for parallax
    const mouse = { x: 0, y: 0, targetX: 0, targetY: 0 }

    const handleMouseMove = (e: MouseEvent) => {
      // Normalize mouse between -1 and 1
      mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1
      mouse.targetY = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('mousemove', handleMouseMove)

    let dpr = window.devicePixelRatio || 1
    let width = window.innerWidth
    let height = window.innerHeight
    
    // Make the celestial sphere huge so it covers the screen during 360 rotation
    // The radius needs to be the diagonal of the screen to never show corners
    let radius = Math.sqrt(width * width + height * height) / 2

    // Track previous dimensions to detect meaningful resizes (like device rotation)
    let lastWidth = 0
    let lastHeight = 0

    const handleResize = () => {
      const currentWidth = window.innerWidth
      const currentHeight = window.innerHeight
      
      // If lastWidth/lastHeight is 0, this is the initial load.
      const isInitialLoad = lastWidth === 0
      
      // On mobile, scrolling often hides/shows the address bar, changing height slightly
      // by ~50-150px. This fires a resize event. We DO NOT want to rebuild the entire
      // galaxy on every tiny scroll, as that resets the animation.
      // We only rebuild if the width changes (device rotation) or height changes massively.
      const isMobileScroll = !isInitialLoad && currentWidth === lastWidth && Math.abs(currentHeight - lastHeight) < 150
      
      dpr = window.devicePixelRatio || 1
      width = currentWidth
      height = currentHeight
      radius = Math.sqrt(width * width + height * height) / 2
      
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      
      if (!isMobileScroll) {
        initScene() // Rebuild stars and planets only for actual screen size changes
      }
      
      lastWidth = currentWidth
      lastHeight = currentHeight
    }
    window.addEventListener('resize', handleResize)

    // Gaussian random
    const randomGaussian = (mean = 0, stdev = 1) => {
      let u = 1 - Math.random()
      let v = Math.random()
      let z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
      return z * stdev + mean
    }

    class Star {
      x: number
      y: number
      size: number
      opacity: number
      baseOpacity: number
      twinkleSpeed: number
      twinkleOffset: number
      color: string
      isAccent: boolean

      constructor() {
        // Calculate a random distance from the center (0 to roughly radius * 1.5 to cover corners during rotation)
        const dist = Math.random() * radius * 1.8
        const angle = Math.random() * Math.PI * 2
        
        this.x = Math.cos(angle) * dist
        this.y = Math.sin(angle) * dist
        
        // Stars need to support High DPI, so multiply sizes by dpr
        this.isAccent = Math.random() > 0.99
        
        if (this.isAccent) {
          this.size = (Math.random() * 1.2 + 0.8) * dpr
          this.baseOpacity = Math.random() * 0.4 + 0.6
        } else {
          // Much smaller, sharp crisp dots
          this.size = (Math.random() * 0.6 + 0.2) * dpr
          this.baseOpacity = Math.random() * 0.5 + 0.1
        }
        
        this.opacity = this.baseOpacity
        this.twinkleSpeed = Math.random() * 0.003 + 0.001
        this.twinkleOffset = Math.random() * Math.PI * 2
        
        const colors = [
          '#ffffff', // Pure white
          '#e6f2ff', // Pale blue
          '#fff5e6', // Yellowish white
          '#ffe0b2', // Orangeish
        ]
        
        if (this.isAccent) {
          this.color = colors[Math.floor(Math.random() * colors.length)]
        } else {
          this.color = Math.random() > 0.8 ? colors[1] : colors[0]
        }
      }

      update(time: number) {
        if (this.isAccent) {
          this.opacity = this.baseOpacity + Math.sin(time * this.twinkleSpeed * 3 + this.twinkleOffset) * 0.4
        } else {
          this.opacity = this.baseOpacity + Math.sin(time * this.twinkleSpeed + this.twinkleOffset) * 0.15
        }
        if (this.opacity < 0.05) this.opacity = 0.05
        if (this.opacity > 1) this.opacity = 1
      }

      draw() {
        if (!ctx) return
        ctx.beginPath()
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2)
        ctx.fillStyle = this.color
        
        if (this.isAccent) {
          ctx.shadowBlur = 6 * dpr
          ctx.shadowColor = this.color
        } else {
          ctx.shadowBlur = 0
        }
        
        ctx.globalAlpha = this.opacity
        ctx.fill()
        ctx.shadowBlur = 0
      }
    }

    class Planet {
      x: number
      y: number
      size: number
      colorBase: string
      colorShadow: string
      lightAngle: number // Direction of the sun

      constructor(distPercent: number, angle: number, size: number, colorBase: string, colorShadow: string) {
        // Position relative to the center of the rotation (width/2, height/2)
        const dist = radius * distPercent
        
        this.x = Math.cos(angle) * dist
        this.y = Math.sin(angle) * dist
        this.size = size * dpr // Scale for DPI
        this.colorBase = colorBase
        this.colorShadow = colorShadow
        
        // Light always comes roughly from top-right relative to the planet's coordinate space
        this.lightAngle = -Math.PI / 4 
      }

      draw() {
        if (!ctx) return
        
        // Planet body
        ctx.beginPath()
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2)
        
        // 3D Lighting effect using radial gradient
        const cx = this.x + Math.cos(this.lightAngle) * (this.size * 0.4)
        const cy = this.y + Math.sin(this.lightAngle) * (this.size * 0.4)
        
        const grad = ctx.createRadialGradient(cx, cy, 0, this.x, this.y, this.size)
        // Bright side
        grad.addColorStop(0, this.colorBase)
        // Dark side / shadow core
        grad.addColorStop(0.7, this.colorShadow)
        // Pitch black horizon
        grad.addColorStop(1, '#000000')

        ctx.fillStyle = grad
        ctx.globalAlpha = 1
        ctx.fill()

        // Atmosphere glow
        ctx.beginPath()
        const auraSize = this.size * 1.15
        const auraGrad = ctx.createRadialGradient(this.x, this.y, this.size * 0.9, this.x, this.y, auraSize)
        auraGrad.addColorStop(0, `${this.colorBase}66`) // 40% opacity hex
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)')
        
        ctx.fillStyle = auraGrad
        ctx.arc(this.x, this.y, auraSize, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    let stars: Star[] = []
    let planets: Planet[] = []
    let milkyWayClouds: {x: number, y: number, r: number, color: string}[] = []

    const initScene = () => {
      stars = []
      planets = []
      milkyWayClouds = []
      
      // Millions of stars look like white noise if too dense. 3000 is a good photorealistic balance.
      const numStars = Math.floor((width * height) / 400)
      for (let i = 0; i < numStars; i++) {
        stars.push(new Star())
      }

      // Add Milky Way faint purple/blue dust streak
      // This is purely for a subtle dark space aura, NOT the muddy brown one.
      for (let i = 0; i < 40; i++) {
        const t = Math.random() * Math.PI * 2
        const r = Math.random() * radius * 1.5
        // Bias towards a diagonal band
        const isBand = Math.random() > 0.4
        let cloudX, cloudY
        if (isBand) {
          const linePos = (Math.random() - 0.5) * radius * 3
          cloudX = Math.cos(Math.PI / 4) * linePos + randomGaussian(0, radius * 0.3)
          cloudY = Math.sin(Math.PI / 4) * linePos + randomGaussian(0, radius * 0.3)
        } else {
          cloudX = Math.cos(t) * r
          cloudY = Math.sin(t) * r
        }
        
        const cr = (Math.random() * 200 + 100) * dpr
        const colors = [
          'rgba(20, 10, 40, 0.08)',   // Deep dark purple
          'rgba(10, 20, 50, 0.06)',   // Deep dark blue
          'rgba(40, 20, 30, 0.04)',   // Faint crimson
        ]
        milkyWayClouds.push({
          x: cloudX, 
          y: cloudY, 
          r: cr, 
          color: colors[Math.floor(Math.random() * colors.length)]
        })
      }

      // 2 Distant Planets
      // DistPercent: how far from the center (0 to ~1.4)
      // Angle: where on the circle
      // Size: radius
      // Planet 1: Giant glowing cyan/blue gas giant, quite distant
      planets.push(new Planet(
        0.8, // Distance 80% to edge
        Math.PI * 0.8, // Top left quadrant
        35, // Size
        '#00d4ff', // Cyan bright
        '#001144'  // Dark blue shadow
      ))

      // Planet 2: Small reddish barren moon/planet
      planets.push(new Planet(
        0.5, // Closer 
        Math.PI * 1.8, // Bottom right quadrant
        12, // Size
        '#ff7744', // Orange/Red
        '#330000'  // Dark red/black shadow
      ))
    }

    // Initialize dimensions and scene
    handleResize()

    // Base continuous rotation speed (radians per millisecond)
    const ROTATION_SPEED = 0.00005

    const animate = (time: number) => {
      // Smooth mouse
      mouse.x += (mouse.targetX - mouse.x) * 0.05
      mouse.y += (mouse.targetY - mouse.y) * 0.05

      // Pitch black deep space base
      ctx.globalAlpha = 1
      ctx.fillStyle = '#010003'
      ctx.fillRect(0, 0, width * dpr, height * dpr)

      // Calculate absolute center of the screen
      const cx = (width / 2) * dpr
      const cy = (height / 2) * dpr

      ctx.save()
      
      // Move context to center so rotation happens around the exact middle of the screen
      ctx.translate(cx, cy)
      
      // 1. Continuous slow 360 celestial rotation
      // 2. Add subtle parallax rotation influenced by the mouse 
      //    (mouse moving left/right slightly tilts the camera)
      const continuousRotation = time * ROTATION_SPEED
      const parallaxRotation = mouse.x * 0.05
      
      ctx.rotate(continuousRotation + parallaxRotation)
      
      // Add slight parallax translation based on mouse Y to give some 3D pitch depth
      ctx.translate(0, mouse.y * 20 * dpr)

      // Draw faint space dust (subtle, NOT pixelated/muddy)
      ctx.globalCompositeOperation = 'screen'
      for (const cloud of milkyWayClouds) {
        const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r)
        grad.addColorStop(0, cloud.color)
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(cloud.x, cloud.y, cloud.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'

      // Draw Stars
      stars.forEach(star => {
        star.update(time)
        star.draw()
      })

      // Draw Planets
      planets.forEach(planet => {
        planet.draw()
      })

      ctx.restore()

      animationFrameId = requestAnimationFrame(animate)
    }

    animationFrameId = requestAnimationFrame(animate)

    return () => {
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('mousemove', handleMouseMove)
      cancelAnimationFrame(animationFrameId)
    }
  }, [])

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#010003] pointer-events-auto">
      <canvas 
        ref={canvasRef} 
        className="block"
        // Dimensions in styles should be exactly 100% so DPR stretching works correctly
        style={{ width: '100%', height: '100%' }}
      />
      
      {/* Subtle darkening at the bottom for login form UI readability */}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#010003] via-[#010003]/60 to-transparent pointer-events-none" />
    </div>
  )
}
