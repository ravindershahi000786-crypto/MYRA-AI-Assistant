# MYRA — Bilingual Voice AI Assistant (Web + Android APK)

MYRA is a personal bilingual (Hindi, Hinglish, and English) AI voice assistant powered by Gemini, featuring natural female speech replies, real-time hands-free live voice conversation, local conversation memory, PWA installability, and a complete Android Studio APK project.

## Quick Start (Web App)

1. Install dependencies (Node.js 20+ recommended):
   ```bash
   npm install
   ```
2. Create a `.env` file from `.env.example` and add your Gemini API key:
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY="your_api_key_here" inside .env
   ```
3. Run the development server on port 3000:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Building the Android APK (for OPPO / Android Phones)

The complete Kotlin + Gradle Android Studio project is included in the `android/` directory:

- **Android Studio:** Open the `android/` folder → **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
- **Free Cloud Build (GitHub Actions):** Push this repository to GitHub and run the **Build MYRA Android APK** workflow under `.github/workflows/build-android-apk.yml`.
- See `android/README.md` for full OPPO ColorOS installation and microphone permission steps.

## Project Structure

- `server.ts` — Express + WebSocket backend handling Gemini chat (`gemini-4-hydrogen`), TTS (`gemini-3.8-flash-lite-tts`), transcription (`gemini-3.5-transcribe` with fallback), Live voice (`gemini-3.8-live`), and ZIP export (`/api/export-zip`).
- `src/` — React + TypeScript + Tailwind CSS frontend with voice chat, acoustic orb visualizer, hands-free Live mode, settings, capabilities guide, and PWA install support.
- `public/` — SVG and PNG app icons for Android and iOS home screen installation.
- `android/` — Complete native Android Studio project ready to compile into an installable `.apk`.
- `.github/workflows/build-android-apk.yml` — Automated cloud APK build workflow.
