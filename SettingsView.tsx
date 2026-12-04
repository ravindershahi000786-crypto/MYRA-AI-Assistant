import { useState } from 'react';
import { Volume2, Square, Trash2, Sun, Moon, Smartphone } from 'lucide-react';
import type { LanguageMode, MyraSettings, VoiceEngine } from '../types';
import { getSpeechRecognitionConstructor } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';
import { ProjectZipButton } from './ProjectZipButton';

interface SettingsViewProps {
  settings: MyraSettings;
  conversationCount: number;
  wakeWordActive: boolean;
  wakeWordError: string | null;
  isPreviewingVoice: boolean;
  onUpdateSettings: (patch: Partial<MyraSettings>) => void;
  onPreviewVoice: () => void;
  onStopPreview: () => void;
  onClearAllConversations: () => void;
}

const LANGUAGES: Array<{ value: LanguageMode; label: string; hint: string }> = [
  {
    value: 'auto',
    label: 'Auto-detect (Hindi + English)',
    hint: 'Replies in whichever language you speak or type.',
  },
  {
    value: 'en',
    label: 'English',
    hint: 'Always respond in clear natural English.',
  },
  {
    value: 'hi',
    label: 'हिन्दी (Hindi)',
    hint: 'Always respond in natural conversational Hindi (Devanagari).',
  },
  {
    value: 'hinglish',
    label: 'Hinglish',
    hint: 'Conversational Hindi written in the English alphabet.',
  },
];

const VOICES: Array<{ value: VoiceEngine; label: string; hint: string }> = [
  {
    value: 'gemini-kore',
    label: 'MYRA Warm · Kore (Gemini Voice)',
    hint: 'Natural, poised female voice for Hindi and English via Gemini 3.8 TTS & Live.',
  },
  {
    value: 'gemini-zephyr',
    label: 'MYRA Bright · Zephyr (Gemini Voice)',
    hint: 'Friendly, bright female voice for Hindi and English via Gemini 3.8 TTS & Live.',
  },
  {
    value: 'browser',
    label: 'Device Browser Voice (Zero API Quota)',
    hint: 'Uses your device’s built-in female Hindi/English speech synthesizer instantaneously.',
  },
];

export function SettingsView({
  settings,
  conversationCount,
  wakeWordActive,
  wakeWordError,
  isPreviewingVoice,
  onUpdateSettings,
  onPreviewVoice,
  onStopPreview,
  onClearAllConversations,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const wakeSupported = Boolean(getSpeechRecognitionConstructor());

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Voice &amp; Preferences
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Customize how MYRA listens, speaks, and remembers your conversations.
          </p>
        </div>

        {/* Language */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Spoken &amp; Written Language
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Applies to both text chat and hands-free live voice sessions.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {LANGUAGES.map((lang) => {
              const selected = settings.language === lang.value;
              return (
                <button
                  key={lang.value}
                  type="button"
                  onClick={() => onUpdateSettings({ language: lang.value })}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-teal-700 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {lang.label}
                  </span>
                  <span className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {lang.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Female Voice */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Natural Female Voice
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Choose MYRA&apos;s spoken voice persona.
              </p>
            </div>
            <button
              type="button"
              onClick={isPreviewingVoice ? onStopPreview : onPreviewVoice}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isPreviewingVoice ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop Sample
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                  Preview Voice
                </>
              )}
            </button>
          </div>

          <div className="space-y-2.5">
            {VOICES.map((v) => {
              const selected = settings.voice === v.value;
              return (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => onUpdateSettings({ voice: v.value })}
                  className={`flex w-full flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-teal-700 dark:border-teal-400 bg-teal-50/70 dark:bg-teal-950/30'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {v.label}
                  </span>
                  <span className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {v.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Hands-Free & Wake Phrase Toggles */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/80 dark:divide-zinc-800/80 overflow-hidden">
          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Auto-Speak Chat Replies
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Automatically read MYRA&apos;s replies aloud after voice questions (and optionally text messages).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoSpeakReplies}
              onClick={() =>
                onUpdateSettings({ autoSpeakReplies: !settings.autoSpeakReplies })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                settings.autoSpeakReplies
                  ? 'bg-teal-700 dark:bg-teal-500'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.autoSpeakReplies ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Continuous Voice Loop in Chat
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                In standard chat mode, automatically re-open the microphone right after MYRA finishes speaking.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.continuousVoiceChat}
              onClick={() =>
                onUpdateSettings({
                  continuousVoiceChat: !settings.continuousVoiceChat,
                })
              }
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                settings.continuousVoiceChat
                  ? 'bg-teal-700 dark:bg-teal-500'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.continuousVoiceChat ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="flex items-start justify-between gap-4 p-5">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                In-App &ldquo;Hey Myra&rdquo; Wake Phrase
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {wakeSupported
                  ? 'Listens locally for "Hey Myra" or "हे मायरा" only while this browser tab is open and active. Does not run when the tab is closed or phone is locked.'
                  : 'Your browser does not support Web Speech Recognition, so in-app wake-phrase listening is disabled.'}
              </p>
              {settings.wakeWordEnabled && wakeSupported && (
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {wakeWordActive
                    ? 'Active in foreground · Say "Hey Myra"'
                    : 'Paused while MYRA is busy or tab is hidden'}
                </p>
              )}
              {wakeWordError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {wakeWordError}
                </p>
              )}
            </div>
            <button
              type="button"
              role="switch"
              disabled={!wakeSupported}
              aria-checked={settings.wakeWordEnabled && wakeSupported}
              onClick={() =>
                onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })
              }
              className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                settings.wakeWordEnabled && wakeSupported
                  ? 'bg-teal-700 dark:bg-teal-500'
                  : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                  settings.wakeWordEnabled && wakeSupported
                    ? 'translate-x-6'
                    : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* Appearance & Local Memory */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 divide-y divide-zinc-200/80 dark:divide-zinc-800/80 overflow-hidden">
          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Appearance
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Switch between light daylight mode and dark mode.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-zinc-800 text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Dark
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Conversation Memory
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                {conversationCount} saved conversation{conversationCount === 1 ? '' : 's'} stored locally on this device.
              </p>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear History
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllConversations();
                    setConfirmClear(false);
                  }}
                  className="min-h-[40px] rounded-xl bg-red-600 hover:bg-red-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Delete
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Android App & Installation */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Smartphone
                className="mt-0.5 h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Android App &amp; Project Export
                </h2>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Install MYRA on your phone, or download the complete project ZIP (web app + Android Studio APK project in <code className="font-mono">android/</code>).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton />
              <ProjectZipButton />
            </div>
          </div>

          {typeof window !== 'undefined' &&
            Boolean(
              (
                window as unknown as {
                  MyraNative?: { isNativeApp?: () => boolean };
                }
              ).MyraNative?.isNativeApp?.()
            ) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() =>
                    (
                      window as unknown as {
                        MyraNative?: { openAppSettings?: () => void };
                      }
                    ).MyraNative?.openAppSettings?.()
                  }
                  className="min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Android Permissions
                </button>
                <button
                  type="button"
                  onClick={() =>
                    (
                      window as unknown as {
                        MyraNative?: { openServerUrlSettings?: () => void };
                      }
                    ).MyraNative?.openServerUrlSettings?.()
                  }
                  className="min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Change Server URL
                </button>
              </div>
            )}
        </section>
      </div>
    </div>
  );
}
