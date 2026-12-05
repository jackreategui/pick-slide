import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import type { SlideImage } from '../types';
import { soundEngine } from '../utils/soundEngine';
import { FullscreenViewer, type FullscreenRect } from './FullscreenViewer';

interface CarouselStageProps {
  images: SlideImage[];
}

/**
 * Physical roulette easing table:
 * Smooth acceleration (0 -> 8%) followed by long suspenseful quintic-like deceleration (8% -> 100%).
 * Returns normalized progress [0..1] and instantaneous normalized velocity [0..1].
 */
function buildEaseTable(samples = 1000) {
  const velocities = new Float64Array(samples + 1);
  const positions = new Float64Array(samples + 1);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    if (t < 0.08) {
      velocities[i] = Math.sin((t / 0.08) * (Math.PI / 2));
    } else {
      const u = (t - 0.08) / 0.92;
      velocities[i] = Math.pow(1 - u, 3.2);
    }
  }

  let accum = 0;
  for (let i = 1; i <= samples; i++) {
    accum += (velocities[i - 1] + velocities[i]) * 0.5;
    positions[i] = accum;
  }

  const total = positions[samples] || 1;
  for (let i = 0; i <= samples; i++) {
    positions[i] /= total;
  }

  return (t: number): { progress: number; speed: number } => {
    const clamped = Math.max(0, Math.min(1, t));
    const exact = clamped * samples;
    const idx = Math.min(samples - 1, Math.floor(exact));
    const frac = exact - idx;
    const progress = positions[idx] + (positions[idx + 1] - positions[idx]) * frac;
    const speed = velocities[idx] + (velocities[idx + 1] - velocities[idx]) * frac;
    return { progress, speed };
  };
}

const sampleRouletteEase = buildEaseTable(1000);

function fireWinnerConfetti() {
  const defaults = {
    spread: 70,
    ticks: 180,
    gravity: 0.95,
    decay: 0.92,
    startVelocity: 36,
    zIndex: 45,
    colors: ['#818cf8', '#c084fc', '#f472b6', '#fbbf24', '#34d399', '#ffffff'],
  };

  confetti({
    ...defaults,
    particleCount: 55,
    angle: 60,
    origin: { x: 0.28, y: 0.58 },
  });

  confetti({
    ...defaults,
    particleCount: 55,
    angle: 120,
    origin: { x: 0.72, y: 0.58 },
  });

  window.setTimeout(() => {
    confetti({
      ...defaults,
      particleCount: 45,
      spread: 100,
      startVelocity: 42,
      origin: { x: 0.5, y: 0.48 },
    });
  }, 160);
}

export const CarouselStage: React.FC<CarouselStageProps> = ({ images }) => {
  const [scrollOffset, setScrollOffset] = useState(0);
  const [isSpinning, setIsSpinning] = useState(true);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [winnerBgUrl, setWinnerBgUrl] = useState<string | null>(null);
  const [isCenterHovered, setIsCenterHovered] = useState(false);
  const [fullscreenSession, setFullscreenSession] = useState<{
    image: SlideImage;
    sourceRect: FullscreenRect;
    initialPointer: { x: number; y: number };
  } | null>(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  const offsetRef = useRef(0);
  const rafRef = useRef<number>(0);
  const shiftRuleRef = useRef({
    splitSlot: -Infinity,
    prevShift: 0,
    nextShift: 0,
  });

  // Track viewport size for responsive card sizing
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const layout = useMemo(() => {
    if (viewportWidth < 640) {
      return { cardW: 152, cardH: 198, step: 180, visibleRadius: 3 };
    }
    if (viewportWidth < 1024) {
      return { cardW: 195, cardH: 254, step: 232, visibleRadius: 4 };
    }
    return { cardW: 232, cardH: 302, step: 274, visibleRadius: 4 };
  }, [viewportWidth]);

  const len = images.length;

  const getImageIndexForSlot = useCallback(
    (slot: number) => {
      if (len === 0) return 0;
      const rule = shiftRuleRef.current;
      const shift = slot <= rule.splitSlot ? rule.prevShift : rule.nextShift;
      return (((slot + shift) % len) + len) % len;
    },
    [len]
  );

  const startSpin = useCallback(() => {
    if (len === 0) return;

    cancelAnimationFrame(rafRef.current);
    soundEngine.unlock();
    setIsCenterHovered(false);
    setFullscreenSession(null);
    setWinnerIndex(null);
    setIsSpinning(true);

    const startOffset = offsetRef.current;
    const baseSlot = Math.round(startOffset);

    // Pick any image uniformly at random (all images always stay eligible)
    const chosenIndex = Math.floor(Math.random() * len);
    const currentShift = shiftRuleRef.current.nextShift;

    let targetOffset: number;
    if (len <= 80) {
      // Exact sequential wrap: align targetOffset so (targetOffset + currentShift) % len === chosenIndex
      const minSlot = baseSlot + 28;
      const minImgIdx = (((minSlot + currentShift) % len) + len) % len;
      const extraSteps = (((chosenIndex - minImgIdx) % len) + len) % len;
      targetOffset = minSlot + extraSteps;
      shiftRuleRef.current = {
        splitSlot: -Infinity,
        prevShift: currentShift,
        nextShift: currentShift,
      };
    } else {
      // For huge collections (>80), keep spin length ~34-44 cards while still giving every image 1/len odds
      const travelCards = 34 + Math.floor(Math.random() * 10);
      targetOffset = baseSlot + travelCards;
      const nextShift = (((chosenIndex - targetOffset) % len) + len) % len;
      shiftRuleRef.current = {
        splitSlot: baseSlot + 5,
        prevShift: currentShift,
        nextShift,
      };
    }

    const totalDelta = targetOffset - startOffset;
    const durationMs = 4400 + Math.max(0, totalDelta - 32) * 20;
    const startTime = performance.now();
    let lastCrossedSlot = Math.round(startOffset);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const { progress, speed } = sampleRouletteEase(t);

      const nextOffset = startOffset + totalDelta * progress;
      offsetRef.current = nextOffset;
      setScrollOffset(nextOffset);

      const crossedSlot = Math.round(nextOffset);
      if (crossedSlot !== lastCrossedSlot) {
        lastCrossedSlot = crossedSlot;
        soundEngine.playTick(speed);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        offsetRef.current = targetOffset;
        setScrollOffset(targetOffset);
        setIsSpinning(false);
        setWinnerIndex(getImageIndexForSlot(targetOffset));
        soundEngine.playWin();
        fireWinnerConfetti();
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [len, getImageIndexForSlot]);

  // Immediately spin when entering the carousel stage from the grid
  // (Safe under React StrictMode double-invocation: cleanup cancels pass 1, pass 2 starts cleanly)
  useEffect(() => {
    if (len > 0) {
      startSpin();
    }
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [len, startSpin]);

  // Compute the ~7-9 visible card slots around scrollOffset
  const centerSlot = Math.round(scrollOffset);
  const visibleSlots: number[] = [];
  for (
    let s = centerSlot - layout.visibleRadius;
    s <= centerSlot + layout.visibleRadius;
    s++
  ) {
    visibleSlots.push(s);
  }

  const handleTriggerSpin = () => {
    soundEngine.unlock();
    soundEngine.playStart();
    startSpin();
  };

  const winnerImage =
    !isSpinning && winnerIndex !== null ? images[winnerIndex] : null;

  // Load full-resolution original file for the background so it never looks pixelated
  useEffect(() => {
    if (!winnerImage) {
      setWinnerBgUrl(null);
      return;
    }

    let active = true;
    const objectUrl = URL.createObjectURL(winnerImage.file);
    const loader = new Image();
    loader.src = objectUrl;

    const commit = () => {
      if (active) setWinnerBgUrl(objectUrl);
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
  }, [winnerImage]);

  return (
    <div className="relative min-h-dvh w-full flex flex-col items-center justify-center overflow-hidden bg-[#09090b] select-none">
      {/* Chosen image full-res background without blur */}
      <div
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden transition-opacity duration-700 ease-out ${
          winnerBgUrl ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {winnerBgUrl && (
          <>
            <img
              src={winnerBgUrl}
              alt=""
              draggable={false}
              className="h-full w-full object-cover opacity-55 select-none"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#09090b]/25 via-transparent to-[#09090b]/40" />
          </>
        )}
      </div>

      {/* Atmospheric background glow */}
      <div
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 50% at 50% 50%, rgba(99, 102, 241, 0.14), rgba(168, 85, 247, 0.05) 45%, transparent 78%)',
        }}
      />

      {/* Horizontal 3D Panoramic Line Stage (Oli Studio / Visual Diary inspired) */}
      <div
        className="relative z-10 flex w-full items-center justify-center"
        style={{
          height: `${layout.cardH + 140}px`,
          perspective: '1400px',
        }}
      >
        {visibleSlots.map((slot) => {
          const imgIndex = getImageIndexForSlot(slot);
          const image = images[imgIndex];
          const dx = slot - scrollOffset;
          const absDx = Math.abs(dx);

          // Horizontal spacing with subtle fisheye compression toward outer edges
          const xPx =
            dx * layout.step * (1 - 0.055 * Math.min(absDx, 4));

          // Gentle concave 3D fisheye angle along the horizontal line
          const rotateY = Math.max(-20, Math.min(20, -dx * 5.5));

          const isWinnerCard =
            !isSpinning && winnerIndex !== null && absDx < 0.01;

          // Subtle fisheye scale: center stands forward, side cards taper smoothly smaller toward edges
          let scale: number;
          if (isWinnerCard) {
            scale = isCenterHovered ? 1.24 : 1.16;
          } else if (!isSpinning) {
            scale = Math.max(0.56, 1.04 - Math.pow(absDx, 0.94) * 0.125);
          } else {
            scale = Math.max(0.58, 1.05 - Math.pow(absDx, 0.92) * 0.12);
          }

          const opacity = Math.max(0, 1 - Math.max(0, absDx - 2.9) * 0.55);
          const zIndex = isWinnerCard ? 30 : Math.round(20 - absDx * 4);

          return (
            <div
              key={slot}
              onMouseEnter={() => {
                if (isWinnerCard) setIsCenterHovered(true);
              }}
              onMouseLeave={() => {
                if (isWinnerCard) setIsCenterHovered(false);
              }}
              onClick={(e) => {
                if (isWinnerCard) {
                  soundEngine.unlock();
                  soundEngine.playZoom(true);
                  const rect = e.currentTarget.getBoundingClientRect();
                  setFullscreenSession({
                    image,
                    sourceRect: {
                      left: rect.left,
                      top: rect.top,
                      width: rect.width,
                      height: rect.height,
                    },
                    initialPointer: { x: e.clientX, y: e.clientY },
                  });
                }
              }}
              style={{
                width: `${layout.cardW}px`,
                height: `${layout.cardH}px`,
                zIndex,
                opacity,
                transform: `translate3d(${xPx.toFixed(2)}px, 0px, 0px) rotateY(${rotateY.toFixed(
                  2
                )}deg) scale(${scale.toFixed(4)})`,
                transition: isSpinning
                  ? 'none'
                  : 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
                willChange: 'transform, opacity',
              }}
              className={`absolute flex items-center justify-center ${
                isWinnerCard ? 'cursor-pointer' : 'pointer-events-none'
              }`}
            >
              {/* Rear shadow & glow behind winning card on hover */}
              {isWinnerCard && (
                <>
                  <div
                    className={`pointer-events-none absolute -inset-3 rounded-3xl bg-black/90 blur-2xl transition-all duration-300 ${
                      isCenterHovered
                        ? 'opacity-95 scale-110 translate-y-4'
                        : 'opacity-50 scale-95 translate-y-2'
                    }`}
                  />
                  <div
                    className={`pointer-events-none absolute -inset-5 rounded-3xl blur-3xl transition-all duration-300 ${
                      isCenterHovered
                        ? 'opacity-80 scale-105'
                        : 'animate-winner-glow opacity-45'
                    }`}
                    style={{
                      background:
                        'radial-gradient(circle, rgba(129,140,248,0.55), rgba(192,132,252,0.28) 55%, transparent 75%)',
                    }}
                  />
                </>
              )}

              {/* Card Image Container (no text, no white border on chosen card) */}
              <div
                className={`relative h-full w-full overflow-hidden rounded-2xl sm:rounded-3xl bg-zinc-900 transition-all duration-300 ${
                  isWinnerCard
                    ? isCenterHovered
                      ? 'shadow-[0_28px_70px_rgba(0,0,0,0.92)]'
                      : 'shadow-[0_20px_55px_rgba(0,0,0,0.78)]'
                    : 'border border-white/10 shadow-[0_14px_40px_rgba(0,0,0,0.6)]'
                }`}
              >
                <img
                  src={image.thumbUrl}
                  alt=""
                  draggable={false}
                  decoding="async"
                  className="h-full w-full object-cover select-none"
                />
                {/* Subtle glass sheen */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/[0.08]" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom button: completely hidden while spinning, visible only when stopped (and not in fullscreen) */}
      {!isSpinning && !fullscreenSession && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center pb-8 pt-6 pointer-events-none">
          <button
            type="button"
            onClick={handleTriggerSpin}
            className="pointer-events-auto inline-flex items-center justify-center rounded-full bg-white px-10 py-4 text-base sm:text-lg font-semibold tracking-wide text-zinc-950 shadow-[0_0_40px_rgba(255,255,255,0.28)] transition-all duration-300 hover:scale-105 hover:shadow-[0_0_55px_rgba(255,255,255,0.45)] active:scale-95 cursor-pointer"
          >
            Girar
          </button>
        </div>
      )}

      {/* Fullscreen interactive 3D card modal */}
      {fullscreenSession && (
        <FullscreenViewer
          image={fullscreenSession.image}
          sourceRect={fullscreenSession.sourceRect}
          initialPointer={fullscreenSession.initialPointer}
          onClose={() => setFullscreenSession(null)}
        />
      )}
    </div>
  );
};
