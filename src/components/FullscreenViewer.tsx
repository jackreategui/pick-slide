import React, { useEffect, useRef, useState } from 'react';
import type { SlideImage } from '../types';
import { soundEngine } from '../utils/soundEngine';

interface FullscreenViewerProps {
  image: SlideImage;
  onClose: () => void;
}

const MAX_TILT_DEG = 18;

export const FullscreenViewer: React.FC<FullscreenViewerProps> = ({
  image,
  onClose,
}) => {
  const [fullUrl, setFullUrl] = useState<string>(image.thumbUrl);
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  const targetTilt = useRef({ nx: 0, ny: 0 });
  const currentTilt = useRef({ nx: 0, ny: 0 });
  const touchMovedRef = useRef(false);

  // Lazily load full-resolution original file for crisp fullscreen viewing
  useEffect(() => {
    const objectUrl = URL.createObjectURL(image.file);
    setFullUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [image]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.playZoom(false);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Smooth 60fps 3D tilt interpolation loop
  useEffect(() => {
    let rafId = 0;

    const animate = () => {
      const cur = currentTilt.current;
      const tgt = targetTilt.current;

      cur.nx += (tgt.nx - cur.nx) * 0.14;
      cur.ny += (tgt.ny - cur.ny) * 0.14;

      // Cursor at top-right (nx > 0, ny < 0) ->
      // rotateX = ny * MAX_TILT_DEG (negative -> top comes forward, bottom goes back)
      // rotateY = -nx * MAX_TILT_DEG (negative -> right comes forward, left goes back)
      // Thus bottom-left corner goes backward in 3D space!
      const rotX = cur.ny * MAX_TILT_DEG;
      const rotY = -cur.nx * MAX_TILT_DEG;

      if (cardRef.current) {
        cardRef.current.style.transform = `perspective(1200px) rotateX(${rotX.toFixed(
          3
        )}deg) rotateY(${rotY.toFixed(3)}deg) scale3d(1.02, 1.02, 1.02)`;
      }

      if (shadowRef.current) {
        const sx = -cur.nx * 36;
        const sy = -cur.ny * 36 + 18;
        shadowRef.current.style.transform = `translate3d(${sx.toFixed(
          1
        )}px, ${sy.toFixed(1)}px, 0) scale(0.96)`;
      }

      if (glareRef.current) {
        const gx = 50 + cur.nx * 42;
        const gy = 50 + cur.ny * 42;
        const intensity = Math.min(0.22, Math.hypot(cur.nx, cur.ny) * 0.16);
        glareRef.current.style.background = `radial-gradient(circle at ${gx.toFixed(
          1
        )}% ${gy.toFixed(1)}%, rgba(255,255,255,${intensity.toFixed(
          3
        )}), transparent 60%)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const updatePointer = (clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nx = Math.max(-1.15, Math.min(1.15, (clientX - cx) / (rect.width / 2)));
    const ny = Math.max(-1.15, Math.min(1.15, (clientY - cy) / (rect.height / 2)));
    targetTilt.current = { nx, ny };
  };

  const resetPointer = () => {
    targetTilt.current = { nx: 0, ny: 0 };
  };

  const handleClose = () => {
    if (touchMovedRef.current) {
      touchMovedRef.current = false;
      return;
    }
    soundEngine.playZoom(false);
    onClose();
  };

  return (
    <div
      className="animate-modal-bg fixed inset-0 z-50 flex items-center justify-center bg-black/88 backdrop-blur-2xl p-4 sm:p-8 cursor-pointer select-none"
      onMouseMove={(e) => updatePointer(e.clientX, e.clientY)}
      onMouseLeave={resetPointer}
      onTouchStart={() => {
        touchMovedRef.current = false;
      }}
      onTouchMove={(e) => {
        touchMovedRef.current = true;
        if (e.touches[0]) {
          updatePointer(e.touches[0].clientX, e.touches[0].clientY);
        }
      }}
      onTouchEnd={resetPointer}
      onClick={handleClose}
    >
      <div className="animate-modal-card relative flex items-center justify-center max-w-[90vw] max-h-[86vh]">
        {/* Dynamic 3D rear shadow */}
        <div
          ref={shadowRef}
          className="pointer-events-none absolute inset-2 rounded-3xl bg-black/90 blur-3xl opacity-85"
          style={{ willChange: 'transform' }}
        />

        {/* Ambient color halo */}
        <div
          className="pointer-events-none absolute -inset-6 rounded-[2rem] opacity-40 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(129,140,248,0.45), rgba(168,85,247,0.22) 55%, transparent 75%)',
          }}
        />

        {/* 3D Interactive Image Card */}
        <div
          ref={cardRef}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-white/20 bg-zinc-950 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
          style={{
            transformStyle: 'preserve-3d',
            willChange: 'transform',
          }}
        >
          <img
            src={fullUrl}
            alt=""
            draggable={false}
            className="block max-w-[88vw] max-h-[82vh] w-auto h-auto object-contain select-none"
          />

          {/* Subtle specular reflection following pointer */}
          <div
            ref={glareRef}
            className="pointer-events-none absolute inset-0"
          />
        </div>
      </div>
    </div>
  );
};
