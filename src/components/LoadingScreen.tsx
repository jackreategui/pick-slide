import React from 'react';

interface LoadingScreenProps {
  percent: number;
  loaded: number;
  total: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  percent,
  loaded,
  total,
}) => {
  return (
    <div className="relative min-h-dvh w-full flex items-center justify-center p-6 bg-[#09090b] overflow-hidden">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(99, 102, 241, 0.16), transparent 60%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md text-center">
        {/* Animated spinner ring */}
        <div className="mx-auto mb-8 relative h-16 w-16">
          <div className="absolute inset-0 rounded-full border-2 border-white/10" />
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-400 border-r-purple-400 animate-spin" />
          <div className="absolute inset-2 rounded-full bg-white/[0.04] backdrop-blur-md flex items-center justify-center">
            <span className="text-xs font-semibold tabular-nums text-white/90">
              {percent}%
            </span>
          </div>
        </div>

        {/* Large percentage */}
        <div className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums text-white">
          {percent}%
        </div>

        {/* Progress bar */}
        <div className="mt-6 h-2.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5 backdrop-blur-sm">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 transition-[width] duration-150 ease-out shadow-[0_0_20px_rgba(129,140,248,0.7)]"
            style={{ width: `${Math.max(2, percent)}%` }}
          />
        </div>

        <p className="mt-4 text-xs font-medium tracking-wider uppercase text-zinc-500 tabular-nums">
          {loaded} / {total}
        </p>
      </div>
    </div>
  );
};
