import React, { useEffect, useRef, useState } from 'react';
import type { SlideImage } from '../types';
import { soundEngine } from '../utils/soundEngine';

interface ImageGridProps {
  images: SlideImage[];
  onStart: () => void;
}

interface GridCardProps {
  image: SlideImage;
  colDelayMs: number;
}

const GridCard: React.FC<GridCardProps> = React.memo(({ image, colDelayMs }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(el);
          }
        }
      },
      { rootMargin: '60px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={visible ? { animationDelay: `${colDelayMs}ms` } : undefined}
      className={`grid-card-perf group relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/80 shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-out hover:scale-[1.02] hover:border-white/25 ${
        visible ? 'grid-card-visible' : 'grid-card-hidden'
      }`}
    >
      <img
        src={image.thumbUrl}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 select-none"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/[0.04] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
    </div>
  );
});

GridCard.displayName = 'GridCard';

export const ImageGrid: React.FC<ImageGridProps> = ({ images, onStart }) => {
  const handleStartClick = () => {
    soundEngine.unlock();
    soundEngine.playStart();
    onStart();
  };

  return (
    <div className="relative min-h-dvh w-full bg-[#09090b] pb-32">
      {/* Subtle atmospheric top glow */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(99, 102, 241, 0.12), transparent 70%)',
        }}
      />

      {/* Responsive 3 -> 4 columns grid, pure images without text */}
      <div className="relative z-10 mx-auto max-w-7xl px-3 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <div className="grid grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
          {images.map((img, idx) => (
            <GridCard
              key={img.id}
              image={img}
              colDelayMs={(idx % 4) * 55}
            />
          ))}
        </div>
      </div>

      {/* Bottom floating Start button */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-6 pt-16 bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-transparent">
        <button
          type="button"
          onClick={handleStartClick}
          className="pointer-events-auto group relative inline-flex items-center justify-center rounded-full bg-white px-10 py-4 text-base sm:text-lg font-semibold tracking-wide text-zinc-950 shadow-[0_0_40px_rgba(255,255,255,0.28)] transition-all duration-300 hover:scale-105 hover:shadow-[0_0_55px_rgba(255,255,255,0.45)] active:scale-95 cursor-pointer"
        >
          Iniciar
        </button>
      </div>
    </div>
  );
};
