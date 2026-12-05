import { ArrowUpRight } from 'lucide-react';
import type { SuggestedPromptItem, UIStrings } from '../utils/i18n';
import { ZahirLogo } from './ZahirLogo';

interface WelcomeScreenProps {
  strings: UIStrings;
  onSelectPrompt: (item: SuggestedPromptItem) => void;
}

export function WelcomeScreen({ strings, onSelectPrompt }: WelcomeScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-8 sm:py-12">
      <div className="mb-8 sm:mb-10">
        <div className="mb-4 inline-flex items-center justify-center rounded-2xl">
          <ZahirLogo className="h-12 w-12 shadow-sm" gradientId="welcomeZahirGrad" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
          {strings.welcomeTitle}
        </h1>
        <p className="mt-2 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
          {strings.welcomeSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {strings.suggestedPrompts.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onSelectPrompt(item)}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 text-left transition-colors hover:border-blue-500/50 dark:hover:border-blue-500/40 hover:bg-slate-50/80 dark:hover:bg-[#181F2C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 min-h-[88px]"
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                aria-hidden="true"
              />
            </div>
            <span className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {item.subtitle}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
