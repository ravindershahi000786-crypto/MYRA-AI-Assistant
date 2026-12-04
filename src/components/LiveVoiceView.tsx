import { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  LanguageMode,
  LiveSessionStatus,
  LiveTranscriptItem,
  VoiceEngine,
} from '../types';
import { AcousticOrb } from './AcousticOrb';

interface LiveVoiceViewProps {
  status: LiveSessionStatus;
  error: string | null;
  muted: boolean;
  inputLevel: number;
  outputLevel: number;
  transcripts: LiveTranscriptItem[];
  language: LanguageMode;
  voice: VoiceEngine;
  isDark: boolean;
  onStart: () => void;
  onStop: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onClearTranscripts: () => void;
  onChangeLanguage: (lang: LanguageMode) => void;
  onChangeVoice: (voice: VoiceEngine) => void;
}

const LANGUAGE_OPTIONS: Array<{ value: LanguageMode; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'hinglish', label: 'Hinglish' },
];

export function LiveVoiceView({
  status,
  error,
  muted,
  inputLevel,
  outputLevel,
  transcripts,
  language,
  voice,
  isDark,
  onStart,
  onStop,
  onToggleMute,
  onInterrupt,
  onClearTranscripts,
  onChangeLanguage,
  onChangeVoice,
}: LiveVoiceViewProps) {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const isActive =
    status === 'connecting' || status === 'listening' || status === 'speaking';

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  const statusHeadline =
    status === 'connecting'
      ? 'Connecting to MYRA Live...'
      : status === 'speaking'
        ? 'MYRA is speaking'
        : status === 'listening'
          ? muted
            ? 'Microphone muted'
            : 'Listening — speak in Hindi or English'
          : status === 'error'
            ? 'Connection paused'
            : 'Hands-free voice conversation';

  const statusSubtitle =
    status === 'speaking'
      ? 'Speak naturally or tap Stop to interrupt anytime.'
      : status === 'listening'
        ? 'Real-time continuous dialogue. Every turn is saved to your active conversation.'
        : status === 'connecting'
          ? 'Opening real-time bilingual audio channel.'
          : 'Speak continuously without pressing send. Works while this browser tab stays open.';

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Workspace Toolbar: Language & Voice Selection */}
      <div className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-[#14181D]/70 px-4 sm:px-6 py-3">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={isActive}
                onClick={() => onChangeLanguage(opt.value)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                  language === opt.value
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
            <button
              type="button"
              disabled={isActive}
              onClick={() => onChangeVoice('gemini-kore')}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                voice !== 'gemini-zephyr'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Kore · Warm
            </button>
            <button
              type="button"
              disabled={isActive}
              onClick={() => onChangeVoice('gemini-zephyr')}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                voice === 'gemini-zephyr'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              Zephyr · Bright
            </button>
          </div>
        </div>
      </div>

      {/* Main Centered Acoustic Stage + Live Transcript */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Focal Anchor: Acoustic Orb & Controls */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center rounded-3xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-6 sm:p-8 text-center">
            <AcousticOrb
              status={status}
              inputLevel={inputLevel}
              outputLevel={outputLevel}
              muted={muted}
              isDark={isDark}
            />

            <h2 className="mt-4 font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance">
              {statusHeadline}
            </h2>
            <p className="mt-2 max-w-sm text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {statusSubtitle}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 w-full rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-left text-sm text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            {/* Primary Thumb-Friendly Action Row */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {!isActive ? (
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 px-7 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                >
                  <Radio className="h-5 w-5" aria-hidden="true" />
                  Start Live Voice
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`inline-flex min-h-[52px] min-w-[52px] items-center justify-center gap-2 rounded-2xl border px-5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      muted
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {muted ? (
                      <>
                        <MicOff className="h-5 w-5" aria-hidden="true" />
                        Unmute
                      </>
                    ) : (
                      <>
                        <Mic className="h-5 w-5" aria-hidden="true" />
                        Mute
                      </>
                    )}
                  </button>

                  {status === 'speaking' && (
                    <button
                      type="button"
                      onClick={onInterrupt}
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-5 py-3 text-sm font-medium text-zinc-800 dark:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                      Stop Speaking
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onStop}
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white px-6 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PhoneOff className="h-5 w-5" aria-hidden="true" />
                    End Session
                  </button>
                </>
              )}
            </div>

            <p className="mt-5 text-xs text-zinc-500 dark:text-zinc-400">
              Natural female voice · Bilingual Hindi &amp; English · Native barge-in support
            </p>
          </div>

          {/* Live Transcript Panel */}
          <div className="lg:col-span-6 flex flex-col rounded-3xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 min-h-[340px] max-h-[520px]">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100 dark:border-zinc-800/80">
              <div>
                <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Live Transcript
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Synced automatically to your conversation memory
                </p>
              </div>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={onClearTranscripts}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear view
                </button>
              )}
            </div>

            <div className="mt-4 flex-1 overflow-y-auto space-y-4 pr-1">
              {transcripts.length === 0 ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center px-4">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    Try saying anything aloud
                  </p>
                  <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400 max-w-xs leading-relaxed">
                    &ldquo;Hey Myra, मुझे कल सुबह के लिए एक simple workout plan बताओ&rdquo; or
                    &ldquo;Help me practice an English interview answer.&rdquo;
                  </p>
                </div>
              ) : (
                transcripts.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col ${
                      item.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <span className="mb-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {item.role === 'user' ? 'You' : 'MYRA'}
                    </span>
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        item.role === 'user'
                          ? 'bg-teal-700 text-white dark:bg-teal-600'
                          : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {item.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={scrollEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
