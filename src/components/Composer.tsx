import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  FileText,
  Globe,
  Mic,
  MicOff,
  Paperclip,
  PhoneCall,
  Square,
  X,
} from 'lucide-react';
import type { AttachmentPayload, UILanguage } from '../types/chat';
import { fileToAttachmentPayload, formatFileSize } from '../utils/formatters';
import type { UIStrings } from '../utils/i18n';
import {
  getSpeechRecognitionConstructor,
  type SpeechRecognitionInstance,
} from '../utils/speech';

interface ComposerProps {
  value: string;
  onChange: (val: string) => void;
  attachments: AttachmentPayload[];
  onAddAttachments: (items: AttachmentPayload[]) => void;
  onRemoveAttachment: (id: string) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  isStreaming: boolean;
  onSend: () => void;
  onStop: () => void;
  onOpenVoiceCall: () => void;
  language: UILanguage;
  strings: UIStrings;
  onAttachmentError: (msg: string) => void;
}

export function Composer({
  value,
  onChange,
  attachments,
  onAddAttachments,
  onRemoveAttachment,
  webSearch,
  onToggleWebSearch,
  isStreaming,
  onSend,
  onStop,
  onOpenVoiceCall,
  language,
  strings,
  onAttachmentError,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [speechLang, setSpeechLang] = useState<'en-US' | 'hi-IN' | 'en-IN'>(
    language === 'hi' ? 'hi-IN' : language === 'hinglish' ? 'en-IN' : 'en-US'
  );

  useEffect(() => {
    setSpeechLang(language === 'hi' ? 'hi-IN' : language === 'hinglish' ? 'en-IN' : 'en-US');
  }, [language]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remainingSlots = Math.max(0, 4 - attachments.length);
    if (remainingSlots === 0) {
      onAttachmentError('You can attach up to 4 files per message.');
      return;
    }

    const picked = Array.from(fileList).slice(0, remainingSlots);
    const converted: AttachmentPayload[] = [];

    for (const file of picked) {
      try {
        const payload = await fileToAttachmentPayload(file);
        converted.push(payload);
      } catch (err) {
        onAttachmentError(err instanceof Error ? err.message : 'Could not attach file.');
      }
    }

    if (converted.length > 0) {
      onAddAttachments(converted);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      onAttachmentError('Speech-to-text is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = speechLang;
      rec.continuous = true;
      rec.interimResults = false;

      rec.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript;
          }
        }
        const clean = transcript.trim();
        if (clean) {
          onChange(value ? `${value.trimEnd()} ${clean}` : clean);
        }
      };

      rec.onerror = () => {
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      onAttachmentError('Could not start microphone. Please allow microphone access.');
    }
  };

  const canSend = (value.trim().length > 0 || attachments.length > 0) && !isStreaming;

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 pb-safe pt-2">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] shadow-sm transition-colors focus-within:border-blue-500/70 dark:focus-within:border-blue-500/60">
        {/* Attached File Chips */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
              >
                {att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="max-w-[140px] truncate font-medium">{att.name}</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">{formatFileSize(att.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Remove ${att.name}`}
                  className="ml-1 flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Message Textarea */}
        <div className="px-3.5 pt-3 pb-1">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (canSend) onSend();
              }
            }}
            placeholder={strings.inputPlaceholder}
            aria-label={strings.inputPlaceholder}
            rows={1}
            className="lumen-scroll max-h-[180px] w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,text/markdown,text/csv,application/json"
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={strings.attachFile}
              title={strings.attachFile}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={webSearch}
              aria-label={strings.webSearch}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                webSearch
                  ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {webSearch ? strings.webSearchActive : strings.webSearch}
              </span>
            </button>

            <div className="flex items-center">
              <button
                type="button"
                onClick={toggleMic}
                aria-pressed={isListening}
                aria-label={isListening ? strings.stopListening : strings.voiceInput}
                title={isListening ? strings.stopListening : strings.voiceInput}
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                  isListening
                    ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <select
                value={speechLang}
                onChange={(e) => setSpeechLang(e.target.value as 'en-US' | 'hi-IN' | 'en-IN')}
                aria-label="Speech recognition language"
                className="h-8 rounded-lg bg-transparent px-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none"
              >
                <option value="en-US">EN</option>
                <option value="hi-IN">HI</option>
                <option value="en-IN">IN</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenVoiceCall}
              aria-label={strings.voiceCall}
              title={strings.voiceCall}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{strings.voiceCall}</span>
            </button>
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label={strings.stopGenerating}
              title={strings.stopGenerating}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity"
            >
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={!canSend}
              aria-label={strings.send}
              title={strings.send}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
