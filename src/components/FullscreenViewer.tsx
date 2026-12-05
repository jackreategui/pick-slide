import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SlideImage } from '../types';
import { soundEngine } from '../utils/soundEngine';

export interface FullscreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FullscreenViewerProps {
  image: SlideImage;
  sourceRect?: FullscreenRect;
  initialPointer?: { x: number; y: number };
  onClose: () => void;
}

const MAX_TILT_DEG = 18;
const OPEN_DURATION_MS = 380;
const CLOSE_DURATION_MS = 240;

function computeTargetDimensions(imgWidth: number, imgHeight: number) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const maxW = vw * 0.88;
  const maxH = vh * 0.82;
  const aspect = imgWidth > 0 && imgHeight > 0 ? imgWidth / imgHeight : 1;

  const targetH = Math.min(maxH, maxW / aspect);
  const targetW = targetH * aspect;
  return { vw, vh, targetW, targetH };
}

function clampNorm(val: number) {
  return Math.max(-1.15, Math.min(1.15, val));
}

export const FullscreenViewer: React.FC<FullscreenViewerProps> = ({
  image,
  sourceRect,
  initialPointer,
  onClose,
}) => {
  const [fullUrl, setFullUrl] = useState<string>(image.thumbUrl);
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const bgRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);

  const dims = useMemo(() => {
    const maxW = viewport.vw * 0.88;
    const maxH = viewport.vh * 0.82;
    const aspect =
      image.width > 0 && image.height > 0 ? image.width / image.height : 1;
    const targetH = Math.min(maxH, maxW / aspect);
    const targetW = targetH * aspect;
    return { targetW, targetH };
  }, [viewport.vw, viewport.vh, image.width, image.height]);

  // Compute initial FLIP offsets once on mount
  const initialFlip = useMemo(() => {
    const { vw, vh, targetW, targetH } = computeTargetDimensions(
      image.width,
      image.height
    );
    if (!sourceRect) {
      return { dx: 0, dy: 0, startScale: 0.72 };
    }
    const srcCx = sourceRect.left + sourceRect.width / 2;
    const srcCy = sourceRect.top + sourceRect.height / 2;
    const dx = srcCx - vw / 2;
    const dy = srcCy - vh / 2;
    const startScale = Math.max(
      0.22,
      Math.min(0.9, Math.min(sourceRect.width / targetW, sourceRect.height / targetH))
    );
    return { dx, dy, startScale };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Seed initial pointer tilt from the click coordinates so 3D angle blends smoothly during zoom
  const targetTilt = useRef(
    (() => {
      if (!initialPointer) return { nx: 0, ny: 0 };
      const { vw, vh, targetW, targetH } = computeTargetDimensions(
        image.width,
        image.height
      );
      return {
        nx: clampNorm((initialPointer.x - vw / 2) / (targetW / 2)),
        ny: clampNorm((initialPointer.y - vh / 2) / (targetH / 2)),
      };
    })()
  );
  const currentTilt = useRef({ ...targetTilt.current });
  const touchMovedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const animState = useRef<{
    mode: 'opening' | 'open' | 'closing';
    startTime: number;
    progress: number;
    closeFrom: number;
  }>({
    mode: 'opening',
    startTime: performance.now(),
    progress: 0,
    closeFrom: 1,
  });

  // Track viewport resize cleanly
  useEffect(() => {
    const onResize = () =>
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Pre-decode full-resolution original file before swapping src (zero visual jump)
  useEffect(() => {
    let active = true;
    const objectUrl = URL.createObjectURL(image.file);
    const loader = new Image();
    loader.src = objectUrl;

    const commit = () => {
      if (active) setFullUrl(objectUrl);
    };

    if (typeof loader.decode === 'function') {
      loader.decode().then(commit).catch(commit);
    } else {
      loader.onload = commit;
    }

    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [image]);

  const startClosing = () => {
    if (animState.current.mode === 'closing') return;
    soundEngine.playZoom(false);
    animState.current = {
      mode: 'closing',
      startTime: performance.now(),
      progress: animState.current.progress,
      closeFrom: animState.current.progress,
    };
  };

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        startClosing();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Single unified 60fps loop handling zoom-in, 3D tilt, and zoom-out seamlessly
  useEffect(() => {
    let rafId = 0;

    const animate = (now: number) => {
      const state = animState.current;

      if (state.mode === 'opening') {
        const raw = Math.min(1, (now - state.startTime) / OPEN_DURATION_MS);
        state.progress = raw;
        if (raw >= 1) {
          state.mode = 'open';
          state.progress = 1;
        }
      } else if (state.mode === 'closing') {
        const raw = Math.min(1, (now - state.startTime) / CLOSE_DURATION_MS);
        state.progress = state.closeFrom * (1 - raw);
        if (raw >= 1) {
          onCloseRef.current();
          return;
        }
      }

      const ease =
        state.mode === 'closing'
          ? Math.pow(state.progress, 2)
          : 1 - Math.pow(1 - state.progress, 3.4);

      const cur = currentTilt.current;
      const tgt = targetTilt.current;
      cur.nx += (tgt.nx - cur.nx) * 0.14;
      cur.ny += (tgt.ny - cur.ny) * 0.14;

      const tx = initialFlip.dx * (1 - ease);
      const ty = initialFlip.dy * (1 - ease);
      const scale = initialFlip.startScale + (1 - initialFlip.startScale) * ease;

      // Cursor at top-right (nx > 0, ny < 0) -> top-right lifts forward, bottom-left tilts back
      const rotX = cur.ny * MAX_TILT_DEG * ease;
      const rotY = -cur.nx * MAX_TILT_DEG * ease;

      if (bgRef.current) {
        bgRef.current.style.opacity = ease.toFixed(3);
      }

      if (cardRef.current) {
        cardRef.current.style.transform =
          `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0px) ` +
          `perspective(1200px) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(
            3
          )}deg) scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`;
      }

      if (shadowRef.current) {
        const sx = -cur.nx * 36 * ease + tx;
        const sy = -cur.ny * 36 * ease + 18 * ease + ty;
        shadowRef.current.style.opacity = (0.85 * ease).toFixed(3);
        shadowRef.current.style.transform = `translate3d(${sx.toFixed(
          1
        )}px, ${sy.toFixed(1)}px, 0) scale(${(scale * 0.96).toFixed(4)})`;
      }

      if (haloRef.current) {
        haloRef.current.style.opacity = (0.4 * ease).toFixed(3);
        haloRef.current.style.transform = `translate3d(${tx.toFixed(
          1
        )}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      }

      if (glareRef.current) {
        const gx = 50 + cur.nx * 42;
        const gy = 50 + cur.ny * 42;
        const intensity =
          Math.min(0.22, Math.hypot(cur.nx, cur.ny) * 0.16) * ease;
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
  }, [initialFlip]);

  const updatePointer = (clientX: number, clientY: number) => {
    const nx = clampNorm((clientX - viewport.vw / 2) / (dims.targetW / 2));
    const ny = clampNorm((clientY - viewport.vh / 2) / (dims.targetH / 2));
    targetTilt.current = { nx, ny };
  };

  const resetPointer = () => {
    targetTilt.current = { nx: 0, ny: 0 };
  };

  const handleBackdropClick = () => {
    if (touchMovedRef.current) {
      touchMovedRef.current = false;
      return;
    }
    startClosing();
  };

  const initialTransform = `translate3d(${initialFlip.dx.toFixed(
    2
  )}px, ${initialFlip.dy.toFixed(2)}px, 0px) perspective(1200px) scale3d(${initialFlip.startScale.toFixed(
    4
  )}, ${initialFlip.startScale.toFixed(4)}, 1)`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 cursor-pointer select-none"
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
      onClick={handleBackdropClick}
    >
      {/* Smoothly fading dark blurred backdrop */}
      <div
        ref={bgRef}
        className="pointer-events-none fixed inset-0 bg-black/88 backdrop-blur-2xl"
        style={{ opacity: 0, willChange: 'opacity' }}
      />

      <div
        className="relative flex items-center justify-center"
        style={{ width: `${dims.targetW}px`, height: `${dims.targetH}px` }}
      >
        {/* Dynamic 3D rear shadow */}
        <div
          ref={shadowRef}
          className="pointer-events-none absolute inset-2 rounded-3xl bg-black/90 blur-3xl"
          style={{ opacity: 0, willChange: 'transform, opacity' }}
        />

        {/* Ambient color halo */}
        <div
          ref={haloRef}
          className="pointer-events-none absolute -inset-6 rounded-[2rem] blur-3xl"
          style={{
            opacity: 0,
            background:
              'radial-gradient(circle, rgba(129,140,248,0.45), rgba(168,85,247,0.22) 55%, transparent 75%)',
            willChange: 'transform, opacity',
          }}
        />

        {/* 3D Interactive Image Card */}
        <div
          ref={cardRef}
          className="relative h-full w-full overflow-hidden rounded-2xl sm:rounded-3xl bg-zinc-950 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
          style={{
            transform: initialTransform,
            transformStyle: 'preserve-3d',
            willChange: 'transform',
          }}
        >
          <img
            src={fullUrl}
            alt=""
            draggable={false}
            className="block h-full w-full object-cover select-none"
          />

          {/* Subtle specular reflection following pointer */}
          <div ref={glareRef} className="pointer-events-none absolute inset-0" />
        </div>
      </div>
    </div>
  );
};
