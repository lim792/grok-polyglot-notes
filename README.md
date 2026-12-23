# Grok Polyglot Notes

Speak in one language, be heard in another. Grok Polyglot Notes is a public, static web app: record a voice note in any language, read a transcript, summary, and action items, then hear the note in a listener’s language and voice.

Live site (placeholder until GitHub Pages is enabled from `main`): [https://lim792.github.io/grok-polyglot-notes/](https://lim792.github.io/grok-polyglot-notes/)

The app is plain HTML, CSS, and JavaScript. There is no build step and no backend. It is meant to run on GitHub Pages from the `main` branch root.

## What it does

- Records a note with the microphone (MediaRecorder, with a timer) or accepts an audio upload (WAV, MP3, WebM, OGG, M4A).
- Transcribes the audio with Grok Speech to Text and shows the detected language.
- Asks a Grok chat model for a short summary, action items, and a translation into the listener language.
- Reads the note back with Grok Text to Speech. You pick a supported listener language and a voice, then play or download the audio.
- Keeps a history of notes in this browser’s `localStorage`.
- Works immediately in **demo mode**, with no API key. Sample notes in Japanese, Spanish, Hindi, French, and Arabic include bundled transcripts, summaries, action items, and playback. Demo playback is labelled as demo and uses the browser’s speech synthesis, plus the bundled sample recordings for download.

## How Grok is used

| Piece | Role |
| --- | --- |
| Grok Speech to Text (`grok-voice-transcribe-2.0`) | REST file transcription at `POST https://api.x.ai/v1/stt`. Automatic language detection. Accepts WAV, MP3, WebM, OGG, and M4A. |
| Grok chat model (`grok-4.7`) | `POST https://api.x.ai/v1/chat/completions` for the summary, action items, and translation into the listener language. |
| Grok Text to Speech | `POST https://api.x.ai/v1/tts` with `text`, `voice_id` (`eve`, `ara`, `rex`, `sal`, `leo`), and `language` (BCP-47 or `auto`). |
| Grok Build | This app itself was designed and built with Grok Build. |

Official references: [Speech to Text](https://docs.x.ai/developers/models/speech-to-text), [STT REST](https://docs.grok.com/developers/rest-api-reference/inference/speech-to-text), [Text to Speech](https://docs.x.ai/developers/model-capabilities/audio/voice/), [models](https://docs.x.ai/developers/models).

## Architecture

```mermaid
flowchart LR
  User[User] --> UI[Static page on GitHub Pages]
  UI --> Demo[Demo samples in the browser]
  UI --> Rec[MediaRecorder or audio upload]
  Rec --> STT[Grok STT /v1/stt]
  STT --> Chat[Grok chat /v1/chat/completions]
  Chat --> TTS[Grok TTS /v1/tts]
  TTS --> Play[Play or download audio]
  Demo --> PlayDemo[Browser speech and sample audio]
  UI --> Store[localStorage: history and optional API key]
  STT --> API[api.x.ai]
  Chat --> API
  TTS --> API
```

The browser talks to `api.x.ai` directly when you add a key. There is no project server.

## Run locally

```bash
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080). A local server is required for microphone access in most browsers; opening `index.html` as a file may block recording.

## How to add your own key

1. Create a key in the [xAI console](https://console.x.ai).
2. Open **API key** in the app and paste it.
3. The key is stored only in this browser’s `localStorage`.
4. Use **Clear key** to remove it. Demo mode returns at once.

The key never leaves your browser except in requests to `api.x.ai`. Do not commit a key to this repository.

If a browser call fails because of CORS or a blocked network request, the app shows a clear message. This repository does not include a proxy server. Demo mode still works without a key.

## Supported languages

**Speech to Text** detects 38+ languages automatically, including Arabic, Chinese, English, French, German, Hindi, Japanese, Korean, Portuguese, Spanish, and others listed in the [STT guide](https://docs.x.ai/developers/model-capabilities/audio/speech-to-text).

**Text to Speech** listener languages in this app:

| Language | Code |
| --- | --- |
| English | `en` |
| Arabic (Egypt) | `ar-EG` |
| Arabic (Saudi Arabia) | `ar-SA` |
| Arabic (United Arab Emirates) | `ar-AE` |
| Bengali | `bn` |
| Chinese (Simplified) | `zh` |
| French | `fr` |
| German | `de` |
| Hindi | `hi` |
| Indonesian | `id` |
| Italian | `it` |
| Japanese | `ja` |
| Korean | `ko` |
| Portuguese (Brazil) | `pt-BR` |
| Portuguese (Portugal) | `pt-PT` |
| Russian | `ru` |
| Spanish (Mexico) | `es-MX` |
| Spanish (Spain) | `es-ES` |
| Turkish | `tr` |
| Vietnamese | `vi` |

Voices: `eve`, `ara`, `rex`, `sal`, `leo`.

## Privacy notes

- Demo mode needs no key and sends no audio to Grok.
- With a key, audio and text go from your browser to `api.x.ai` for transcription, summarising, translation, and speech.
- The API key and note history stay in `localStorage` on that device.
- Clearing the key or the history removes those items from this browser.
- Microphone access is requested only when you press Record.

## Roadmap

- Optional original-audio playback beside the translated reading.
- Export a note as a text file as well as audio.
- Richer history search.
- More listener languages if Grok Text to Speech adds them.

## Licence

MIT. See [LICENSE](LICENSE). Copyright lim792.
