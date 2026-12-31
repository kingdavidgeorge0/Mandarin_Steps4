# Handoff: Mandarin Steps

## User
Beginner in Mandarin, Africa/Lagos. Android phone (about 360px wide) and a PC. Cannot self-host models. No confirmed GitHub account yet.

## Current build: no-server static site (chosen 2026-12-30)
- Vanilla JS, no dependencies, meant for GitHub Pages. Replaces the Node/Termux server.
- js/gemini.js: TTS (gemini-3.1-flash-tts-preview) and chat (gemini-3.1-flash-lite) called from the browser. Key in localStorage `mandarin-key`, never in code or backups. Clips in IndexedDB.
- data.json (15 conversations, 100 phrases, tone drills; Chinese written by AI, not native-checked), vendor/strokes.json.
- Profile: key entry, backup/restore. manifest + sw.js for install and offline.

## Added 2026-12-30
- js/groq.js: optional Groq key; voice turns use whisper-large-v3 + openai/gpt-oss-120b, falling back to Gemini. Not tested with a real key or real browser CORS.
- js/remind.js (Google Calendar daily event), js/widgets.js (in-app home widgets), manifest shortcuts.
- Native home-screen widgets are not possible from this web app.

## Tested
Headless Chromium at 360px with a stand-in for Gemini: lessons, strokes, pitch graph, text and voice chat, screen-off track, offline reload, backup without key.

## Not confirmed
Real Gemini key from the browser, GitHub Pages deploy, install and screen-off on the phone.

## Design preferences
Vermilion/jade/gold on cream, rounded and playful, Fredoka + Inter. No fake pronunciation score.

## Open items
Faster voice replies; open-model provider (Qwen3-ASR / TTS); delete the API key once seen in a screenshot (not confirmed).
