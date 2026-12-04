import { Check, Smartphone, ShieldAlert, Globe } from 'lucide-react';
import { getSpeechRecognitionConstructor } from '../utils/audio';

interface CapabilitiesViewProps {
  wakeWordEnabled: boolean;
  onGoToLive: () => void;
  onGoToSettings: () => void;
}

export function CapabilitiesView({
  wakeWordEnabled,
  onGoToLive,
  onGoToSettings,
}: CapabilitiesViewProps) {
  const speechRecSupported = Boolean(getSpeechRecognitionConstructor());
  const mediaRecorderSupported =
    typeof window !== 'undefined' && 'MediaRecorder' in window;
  const speechSynthSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const workingFeatures = [
    {
      title: 'Bilingual Hindi, Hinglish & English AI',
      detail:
        'Powered by Gemini 4 Hydrogen on the free tier. Understands Devanagari Hindi, Romanized Hinglish, and English naturally, replying in your chosen or detected language.',
    },
    {
      title: 'Natural Female Voice Replies',
      detail:
        'Uses Gemini 3.8 Flash Lite TTS (Kore & Zephyr female voices) for expressive Hindi and English speech, plus a free instant browser-voice option when you want zero API usage.',
    },
    {
      title: 'Hands-Free Continuous Live Voice',
      detail:
        'Real-time bidirectional voice streaming via Gemini 3.8 Live WebSocket. Talk continuously and interrupt MYRA mid-sentence while this browser tab remains open and unlocked.',
    },
    {
      title: 'Voice Input Across Browsers',
      detail:
        'Uses instant Web Speech Recognition when supported, and falls back to microphone recording + Gemini 3.5 Transcribe so voice input works even on browsers without Web Speech API.',
    },
    {
      title: 'Multi-Turn Conversation Memory',
      detail:
        'MYRA remembers your full conversation thread across both text chat and live voice sessions, saved locally on your device in browser storage at zero cost.',
    },
    {
      title: 'In-App "Hey Myra" Wake Phrase (Foreground Only)',
      detail: speechRecSupported
        ? `Supported in this browser (${wakeWordEnabled ? 'currently enabled' : 'currently off in Settings'}). Works strictly while this tab is open, visible, and microphone permission is granted.`
        : 'Your current browser does not expose the Web Speech Recognition API, so in-app "Hey Myra" wake listening is unavailable here. Use the microphone button or Hands-Free Live mode instead.',
    },
  ];

  const nativeAndroidOnly = [
    {
      title: 'Always-On "Hey Myra" When App Is Closed or Screen Is Locked',
      why: 'Web browsers strictly block microphone capture when a tab is closed, backgrounded, or the phone screen locks to protect privacy and battery.',
      requirement:
        'Requires a native Android app with a Foreground Service (microphone type), RECORD_AUDIO permission, battery optimization exemption, and an on-device low-power wake-word engine such as OpenWakeWord or Picovoice Porcupine.',
    },
    {
      title: 'Controlling Phone Settings & Other Apps (Calls, WhatsApp, Alarms, Torch)',
      why: 'Browsers run inside a sandbox and cannot dial numbers, send WhatsApp messages, toggle Wi-Fi/flashlight, or set native system alarms.',
      requirement:
        'Requires native Android Intents, Android Accessibility Service or VoiceInteractionService, and explicit runtime permissions (CALL_PHONE, SET_ALARM, CONTACTS, etc.).',
    },
    {
      title: 'System Default Assistant Overlay (Long-Press Power / Swipe Corner)',
      why: 'Appearing over other apps or the Android lock screen is restricted to installed OS assistant apps.',
      requirement:
        'Requires registering a native Android VoiceInteractionService and granting MYRA the Android Default Digital Assistant role in system settings.',
    },
    {
      title: 'Bluetooth Headset Hardware Button Trigger',
      why: 'Web pages cannot intercept OS-level Bluetooth headset voice-assistant button presses while minimized.',
      requirement:
        'Requires native Android MediaSession / Bluetooth SCO audio routing and background service binding.',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-10">
        {/* Intro Header */}
        <section className="space-y-2">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            Technical Transparency · Browser vs. Native Android
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 text-balance">
            What works right now in MYRA — and what needs a native Android app
          </h1>
          <p className="max-w-2xl text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
            MYRA is a real working web assistant powered by free-tier Gemini models and browser audio APIs. Below is an honest breakdown of current capabilities and browser security boundaries.
          </p>
        </section>

        {/* Current Browser Diagnostic Strip */}
        <section className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                This Browser&apos;s Detected Audio Support
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
              <span>
                Web Speech (Wake &amp; Dictation):{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {speechRecSupported ? 'Supported' : 'Not supported'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Audio Recording Fallback:{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {mediaRecorderSupported ? 'Supported' : 'Not supported'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Local Browser TTS:{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {speechSynthSupported ? 'Supported' : 'Not supported'}
                </strong>
              </span>
            </div>
          </div>
        </section>

        {/* Section 1: Works Right Now */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                1. Working Right Now in This Web App
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Ready to use immediately on mobile and desktop browsers using free tools.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onGoToLive}
                className="min-h-[40px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-zinc-950 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Hands-Free Live
              </button>
              <button
                type="button"
                onClick={onGoToSettings}
                className="min-h-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voice Settings
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {workingFeatures.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 p-5"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Requires Native Android App */}
        <section className="space-y-4">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-1 h-5 w-5 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                2. Requires a Native Android App, Permissions, or Background Services
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                MYRA will never pretend these work inside a browser tab when closed or locked.
              </p>
            </div>
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 rounded-2xl bg-white dark:bg-[#161B20] border border-zinc-200/80 dark:border-zinc-800/80 overflow-hidden">
            {nativeAndroidOnly.map((item) => (
              <div key={item.title} className="p-5 sm:p-6 space-y-2">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.title}
                  </h3>
                </div>
                <p className="pl-6.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                    Why not in browser:
                  </strong>{' '}
                  {item.why}
                </p>
                <p className="pl-6.5 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                    What is needed:
                  </strong>{' '}
                  {item.requirement}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
