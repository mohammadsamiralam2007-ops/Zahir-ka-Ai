import { useEffect, useState } from 'react';
import { ZahirLogo } from './ZahirLogo';

interface SplashScreenProps {
  onComplete: () => void;
  appName: string;
}

export function SplashScreen({ onComplete, appName }: SplashScreenProps) {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      onComplete();
      return;
    }

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1550);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      data-testid="splash-screen"
      aria-label={`Loading ${appName}`}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F9FA] dark:bg-[#0B0E14] transition-opacity duration-400 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative flex items-center justify-center">
        {/* Expanding kinetic shockwave ring */}
        <div
          aria-hidden="true"
          className="animate-zahir-burst absolute h-24 w-24 rounded-3xl border-2 border-blue-500/60 dark:border-sky-400/60"
        />

        {/* Soft GPU-composited radial aura surge */}
        <div
          aria-hidden="true"
          className="animate-zahir-aura absolute h-48 w-48 rounded-full bg-gradient-to-tr from-blue-600/30 via-sky-400/25 to-indigo-600/30 blur-2xl"
        />

        {/* Orbiting accent frame */}
        <div
          aria-hidden="true"
          className="animate-zahir-orbit absolute h-28 w-28 rounded-[28px] border border-blue-500/25 dark:border-sky-400/25"
        />

        {/* Bold Z Emblem Slam-In */}
        <div className="animate-zahir-slam relative flex h-22 w-22 items-center justify-center">
          <ZahirLogo className="h-20 w-20 drop-shadow-lg" gradientId="splashZahirGrad" />
        </div>
      </div>

      <div className="animate-zahir-wordmark mt-6 text-center">
        <p className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {appName}
        </p>
      </div>
    </div>
  );
}
