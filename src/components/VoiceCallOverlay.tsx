import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, MicOff, PhoneOff } from 'lucide-react';
import type { ChatMessage, UILanguage } from '../types/chat';
import type { UIStrings } from '../utils/i18n';
import {
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../utils/speech';
import { ZahirLogo } from './ZahirLogo';

type CallStatus = 'listening' | 'thinking' | 'speaking' | 'muted' | 'ready';

interface VoiceCallOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  language: UILanguage;
  strings: UIStrings;
  history: ChatMessage[];
  onAppendVoiceTurn: (userText: string, assistantText: string) => void;
}

export function VoiceCallOverlay({
  isOpen,
  onClose,
  language,
  strings,
  history,
  onAppendVoiceTurn,
}: VoiceCallOverlayProps) {
  const [status, setStatus] = useState<CallStatus>('ready');
  const [isMuted, setIsMuted] = useState(false);
  const [callLocale, setCallLocale] = useState<'en-US' | 'hi-IN' | 'en-IN'>(
    language === 'hi' ? 'hi-IN' : language === 'hinglish' ? 'en-IN' : 'en-US'
  );
  const [lastUserLine, setLastUserLine] = useState('');
  const [lastAiLine, setLastAiLine] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackInput, setFallbackInput] = useState('');
  const [micUnavailable, setMicUnavailable] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMutedRef = useRef(isMuted);
  const isOpenRef = useRef(isOpen);
  const historyRef = useRef(history);

  isMutedRef.current = isMuted;
  isOpenRef.current = isOpen;
  historyRef.current = history;

  const speechSupported = isSpeechRecognitionSupported() && !micUnavailable;

  const stopAllAudio = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    stopSpeaking();
  }, []);

  const startListeningLoop = useCallback(() => {
    if (!isOpenRef.current || isMutedRef.current) {
      setStatus(isMutedRef.current ? 'muted' : 'ready');
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor || micUnavailable) {
      setStatus('ready');
      return;
    }

    try {
      recognitionRef.current?.abort();
      const rec = new Ctor();
      rec.lang = callLocale;
      rec.continuous = false;
      rec.interimResults = true;

      let finalCaptured = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalCaptured += ` ${text}`;
          } else {
            interim += text;
          }
        }
        const preview = (finalCaptured || interim).trim();
        if (preview) {
          setLastUserLine(preview);
        }
      };

      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          setErrorMsg('Microphone permission was denied.');
          setMicUnavailable(true);
          setStatus('muted');
          setIsMuted(true);
          return;
        }
        if (e.error === 'audio-capture' || e.error === 'network') {
          setMicUnavailable(true);
          setStatus('ready');
          return;
        }
        if (isOpenRef.current && !isMutedRef.current && e.error === 'no-speech') {
          window.setTimeout(() => {
            if (isOpenRef.current && !isMutedRef.current) {
              startListeningLoop();
            }
          }, 350);
        }
      };

      rec.onend = () => {
        const spoken = finalCaptured.trim();
        if (spoken && isOpenRef.current) {
          void handleVoiceTurn(spoken);
        } else if (isOpenRef.current && !isMutedRef.current) {
          window.setTimeout(() => {
            if (isOpenRef.current && !isMutedRef.current) {
              startListeningLoop();
            }
          }, 300);
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setStatus('listening');
      setErrorMsg(null);
    } catch {
      setStatus('ready');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callLocale]);

  const handleVoiceTurn = async (userText: string) => {
    if (!userText.trim() || !isOpenRef.current) return;
    setLastUserLine(userText);
    setStatus('thinking');
    setErrorMsg(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: userText,
          history: historyRef.current.map((m) => ({ role: m.role, content: m.content })),
          attachments: [],
          webSearch: false,
          voiceMode: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Could not reach AI voice endpoint.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullReply = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const chunkBlock of lines) {
          const dataLine = chunkBlock
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6)) as {
            type: string;
            text?: string;
            error?: string;
          };
          if (payload.type === 'chunk' && payload.text) {
            fullReply += payload.text;
            setLastAiLine(fullReply);
          } else if (payload.type === 'error') {
            throw new Error(payload.error || 'Voice response error.');
          }
        }
      }

      if (!isOpenRef.current) return;

      const replyText = fullReply.trim();
      if (replyText) {
        onAppendVoiceTurn(userText, replyText);
        setStatus('speaking');
        speakText(replyText, language, {
          onEnd: () => {
            if (isOpenRef.current && !isMutedRef.current) {
              startListeningLoop();
            } else {
              setStatus(isMutedRef.current ? 'muted' : 'ready');
            }
          },
          onError: () => {
            if (isOpenRef.current && !isMutedRef.current) {
              startListeningLoop();
            } else {
              setStatus('ready');
            }
          },
        });
      } else {
        startListeningLoop();
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Voice call error occurred.');
      setStatus('ready');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setIsMuted(false);
      setErrorMsg(null);
      setLastUserLine('');
      setLastAiLine('');
      if (speechSupported) {
        startListeningLoop();
      } else {
        setStatus('ready');
      }
    } else {
      stopAllAudio();
    }
    return () => {
      stopAllAudio();
    };
  }, [isOpen, speechSupported, startListeningLoop, stopAllAudio]);

  if (!isOpen) return null;

  const statusText =
    status === 'listening'
      ? strings.voiceListening
      : status === 'thinking'
      ? strings.voiceThinking
      : status === 'speaking'
      ? strings.voiceSpeaking
      : status === 'muted'
      ? strings.voiceMuted
      : strings.voiceReady;

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (nextMuted) {
      recognitionRef.current?.abort();
      stopSpeaking();
      setStatus('muted');
    } else {
      startListeningLoop();
    }
  };

  const handleEndCall = () => {
    stopAllAudio();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.voiceCallTitle}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#0B0E14] text-white px-6 py-8"
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-white">
            {strings.voiceCallTitle}
          </h2>
          <p className="text-xs text-slate-400">{statusText}</p>
        </div>

        <select
          value={callLocale}
          onChange={(e) => setCallLocale(e.target.value as 'en-US' | 'hi-IN' | 'en-IN')}
          aria-label="Voice call language"
          className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none"
        >
          <option value="en-US">English (US)</option>
          <option value="en-IN">English / Hinglish (IN)</option>
          <option value="hi-IN">हिंदी (Hindi)</option>
        </select>
      </div>

      {/* Central Animated Reactive Orb */}
      <div className="mx-auto flex max-w-xl flex-col items-center justify-center text-center">
        <div className="relative flex h-56 w-56 items-center justify-center">
          {/* Outer kinetic orbital rings */}
          <div
            aria-hidden="true"
            className={`animate-zahir-orbit absolute h-52 w-52 rounded-full border border-dashed transition-opacity duration-300 ${
              status === 'speaking' || status === 'listening'
                ? 'border-sky-400/40 opacity-100'
                : 'border-slate-700/40 opacity-40'
            }`}
          />
          <div
            aria-hidden="true"
            className={`animate-zahir-orbit-reverse absolute h-44 w-44 rounded-full border transition-opacity duration-300 ${
              status === 'speaking'
                ? 'border-blue-400/50 opacity-100'
                : status === 'listening'
                ? 'border-sky-300/40 opacity-80'
                : 'border-slate-700/30 opacity-30'
            }`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-4 rounded-full blur-2xl transition-opacity duration-300 ${
              status === 'speaking'
                ? 'animate-zahir-orb bg-blue-500/50 opacity-100'
                : status === 'listening'
                ? 'animate-zahir-orb bg-sky-400/40 opacity-90'
                : status === 'thinking'
                ? 'animate-zahir-aura bg-indigo-500/40 opacity-80'
                : 'bg-slate-600/20 opacity-40'
            }`}
          />
          <div
            aria-hidden="true"
            className={`relative flex h-34 w-34 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br shadow-2xl transition-transform duration-300 ${
              status === 'speaking'
                ? 'scale-105 from-blue-500 via-sky-500 to-indigo-600'
                : status === 'listening'
                ? 'scale-100 from-sky-500 via-blue-600 to-indigo-700'
                : status === 'thinking'
                ? 'scale-95 from-indigo-600 via-blue-700 to-slate-800'
                : 'scale-90 from-slate-700 to-slate-800'
            }`}
          >
            <ZahirLogo className="h-16 w-16" monochrome />
          </div>
        </div>

        <div className="mt-8 min-h-[84px] space-y-2">
          {lastUserLine && (
            <p className="text-sm text-slate-400">
              “{lastUserLine}”
            </p>
          )}
          {lastAiLine && (
            <p className="text-base font-medium leading-relaxed text-slate-100 line-clamp-4">
              {lastAiLine}
            </p>
          )}
          {errorMsg && (
            <p className="text-sm text-red-400">{errorMsg}</p>
          )}
        </div>

        {!speechSupported && (
          <div className="mt-4 w-full max-w-md space-y-2">
            <p className="text-xs text-slate-400">{strings.voiceUnsupported}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = fallbackInput.trim();
                if (text) {
                  setFallbackInput('');
                  void handleVoiceTurn(text);
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={fallbackInput}
                onChange={(e) => setFallbackInput(e.target.value)}
                placeholder={strings.voiceTypeFallbackPlaceholder}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label={strings.send}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Bottom Controls: Mute & End Call */}
      <div className="mx-auto flex items-center justify-center gap-6 pb-safe">
        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={isMuted}
          aria-label={isMuted ? strings.unmute : strings.mute}
          className={`flex h-14 w-14 items-center justify-center rounded-full border transition-colors ${
            isMuted
              ? 'border-amber-400/40 bg-amber-500/20 text-amber-300'
              : 'border-slate-700 bg-slate-800/90 text-white hover:bg-slate-700'
          }`}
        >
          {isMuted ? (
            <MicOff className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Mic className="h-6 w-6" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={handleEndCall}
          aria-label={strings.endCall}
          className="flex h-14 px-6 items-center justify-center gap-2.5 rounded-full bg-red-600 text-sm font-semibold text-white hover:bg-red-700 transition-colors"
        >
          <PhoneOff className="h-5 w-5" aria-hidden="true" />
          <span>{strings.endCall}</span>
        </button>
      </div>
    </div>
  );
}
