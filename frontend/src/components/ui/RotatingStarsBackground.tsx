import { useEffect, useRef } from 'react';
import { useUIStore } from '@/store/uiStore';

export default function RotatingStarsBackground() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const { darkMode } = useUIStore(); // Hooking into uiStore to listen to dark mode changes

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = window.innerWidth;
        let height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;

        const handleResize = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = width;
            canvas.height = height;
        };
        window.addEventListener('resize', handleResize);

        // --- Static Stars (rotating from bottom right) ---
        // The max distance must be from bottom-right to top-left (the whole diagonal of the screen)
        const maxDistance = Math.hypot(width, height) * 1.2;
        const starsCount = 500;
        const stars: { x: number; y: number; r: number; a: number }[] = [];

        for (let i = 0; i < starsCount; i++) {
            // distribute them randomly in a circle around the new origin
            const distance = Math.pow(Math.random(), 0.5) * maxDistance; // root to spread evenly across area
            const angle = Math.random() * Math.PI * 2;
            stars.push({
                x: Math.cos(angle) * distance,
                y: Math.sin(angle) * distance,
                r: Math.random() * 1.5 + 0.5, // size slightly larger
                a: angle
            });
        }

        // --- Shooting Stars ---
        const shootingStars: { x: number; y: number; length: number; speed: number; opacity: number; angle: number; thickness: number }[] = [];

        const createShootingStar = () => {
            // Drop from top edge mostly
            const angle = Math.PI / 4 + (Math.random() * 0.1); // ~45 degrees, less random direction scatter
            shootingStars.push({
                x: Math.random() * (width * 0.8), // Start mostly from the top/left area
                y: -100,
                length: Math.random() * 200 + 100, // much longer tails
                speed: Math.random() * 20 + 20, // slightly faster
                opacity: 1,
                angle: angle,
                thickness: Math.random() * 1.5 + 1.5 // Thicker head
            });
        };

        let rotationAngle = 0;
        let animationFrameId: number;

        const render = () => {
            ctx.clearRect(0, 0, width, height);

            ctx.save();
            // Set origin to BOTTOM RIGHT corner instead of center
            ctx.translate(width, height);

            rotationAngle += 0.00008; // Much Slower rotation
            ctx.rotate(rotationAngle);

            // Define star colors based on theme
            // Dark mode = bright white
            // Light mode = black
            const starColor = darkMode
                ? 'rgba(255, 255, 255, 0.8)'
                : 'rgba(0, 0, 0, 0.4)'; // text-black

            ctx.fillStyle = starColor;
            stars.forEach(star => {
                // Subtle twinkling
                const twinkle = Math.abs(Math.sin(rotationAngle * 10 + star.x));
                ctx.globalAlpha = 0.4 + twinkle * 0.6;

                ctx.beginPath();
                ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
                ctx.fill();
            });

            ctx.restore();

            // Draw shooting stars
            for (let i = shootingStars.length - 1; i >= 0; i--) {
                const ss = shootingStars[i];

                ctx.save();
                ctx.translate(ss.x, ss.y);
                ctx.rotate(ss.angle);

                const gradient = ctx.createLinearGradient(0, 0, -ss.length, 0);
                if (darkMode) {
                    gradient.addColorStop(0, `rgba(255, 255, 255, ${ss.opacity})`); // pure bright white head
                    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                } else {
                    gradient.addColorStop(0, `rgba(0, 0, 0, ${ss.opacity})`); // black head
                    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
                }

                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                // Thicker head
                ctx.lineTo(-ss.length, ss.thickness);
                ctx.lineTo(-ss.length, -ss.thickness);
                ctx.closePath();
                ctx.fill();

                ctx.restore();

                ss.x += Math.cos(ss.angle) * ss.speed;
                ss.y += Math.sin(ss.angle) * ss.speed;
                ss.opacity -= 0.005; // Fade out slower

                if (ss.opacity <= 0 || ss.x > width + 300 || ss.y > height + 300) {
                    shootingStars.splice(i, 1);
                }
            }

            // Randomly spawn shooting stars VERY rarely
            if (Math.random() < 0.001) {
                createShootingStar();
            }

            animationFrameId = requestAnimationFrame(render);
        };

        render();

        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationFrameId);
        };
    }, [darkMode]); // re-run effect if dark mode toggles to update base colors immediately

    return (
        <div className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none bg-white dark:bg-gradient-to-br dark:from-[#000000] dark:via-[#050505] dark:to-[#000000] transition-colors duration-500">
            <canvas
                ref={canvasRef}
                className="block w-full h-full opacity-60 dark:opacity-100 mix-blend-multiply dark:mix-blend-normal"
            />
        </div>
    );
}
