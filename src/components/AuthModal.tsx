import { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { UserProfile } from '../types/chat';
import type { UIStrings } from '../utils/i18n';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
  googleClientId: string | null;
  strings: UIStrings;
}

export function AuthModal({
  isOpen,
  onClose,
  onSuccess,
  googleClientId,
  strings,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || !googleClientId) return;

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-gsi="1"]');
    const renderGoogleButton = () => {
      const win = window as unknown as {
        google?: {
          accounts?: {
            id?: {
              initialize: (opts: { client_id: string; callback: (resp: { credential?: string }) => void }) => void;
              renderButton: (el: HTMLElement, opts: Record<string, string>) => void;
            };
          };
        };
      };

      if (!win.google?.accounts?.id || !googleBtnRef.current) return;
      win.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) return;
          setLoading(true);
          setErrorMsg(null);
          try {
            const res = await fetch('/api/auth/google', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
              },
              body: JSON.stringify({ credential: resp.credential }),
            });
            const data = (await res.json()) as { user?: UserProfile; error?: string };
            if (!res.ok || !data.user) {
              throw new Error(data.error || 'Google Sign-In failed.');
            }
            onSuccess(data.user);
            onClose();
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
          } finally {
            setLoading(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      win.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: '340',
      });
    };

    if (existingScript) {
      renderGoogleButton();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.gsi = '1';
      script.onload = renderGoogleButton;
      document.head.appendChild(script);
    }
  }, [isOpen, googleClientId, onClose, onSuccess]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email, password, name }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Authentication failed.');
      }
      onSuccess(data.user);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? strings.authSignInTitle : strings.authCreateTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {mode === 'login' ? strings.authSignInTitle : strings.authCreateTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.cancel}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block mb-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                {strings.authNameLabel}
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="name"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block mb-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {strings.authEmailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block mb-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              {strings.authPasswordLabel}
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition-colors min-h-[44px]"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{mode === 'login' ? strings.authSubmitSignIn : strings.authSubmitCreate}</span>
          </button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span className="text-xs text-slate-400">or</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        {googleClientId ? (
          <div ref={googleBtnRef} className="flex justify-center" />
        ) : (
          <button
            type="button"
            onClick={() => setErrorMsg(strings.authGoogleNotConfigured)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0E14] px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors min-h-[44px]"
          >
            <span>{strings.authContinueWithGoogle}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setErrorMsg(null);
          }}
          className="mt-4 w-full text-center text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
        >
          {mode === 'login' ? strings.authSwitchToCreate : strings.authSwitchToSignIn}
        </button>
      </div>
    </div>
  );
}
