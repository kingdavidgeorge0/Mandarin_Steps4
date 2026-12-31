# Mandarin Steps: handover report (30 Dec 2026)

## Done
- Conversation player: one exchange at a time, side characters, a cast and background per lesson, Auto, Slow, progress bar, Back/Play/Next, floating bubbles, a voice per character.
- Polished 2D: speaker glow, dimmed listener, gradient walls, contact shadows, character shading and blinking.
- Word-for-word line with a Literal toggle, added alongside the natural English.
- Tap a word: whole-word meaning first, then its characters.

## Suggestions and their status
| Suggestion | From | Status |
|---|---|---|
| Stylised look rather than photorealism | Pasted 3D tip | Adopted (2D) |
| Warm gradient wall, counter, contact shadows | Pasted 3D tip | Done |
| Halo on the speaker, dim the other | Pasted 3D tip | Done |
| Audio waveform behind the speaker | Pasted 3D tip | Not built (halo used instead) |
| Dialogue and controls kept clear of the characters | Pasted 3D tip | Bubbles sit above, controls below |
| Three.js 3D busts with pointer parallax and breathing | Pasted 3D tip | Not used: faces and layout flawed on reading the code, breaks offline, one scene only |
| Keep 2D and polish it | Claude | Chosen |
| Dark theme or "tap what you hear" exercise, as in the second screenshot | Claude | Offered, undecided |
| Keep natural English beside the literal line | Claude | Done |
| Whole word before characters | Claude | Done |
| Chinese speaker to check character meanings | Claude | To do |

## Still open (from the earlier HANDOFF.md)
- Faster voice replies; open-model provider (Qwen3-ASR / TTS).
- Delete the API key that was seen in a screenshot, if not already done.
- Test with a real Gemini key, a real Groq key, GitHub Pages deploy, install and screen-off on the phone.
- Chinese lesson text is AI-written and not native-checked.

## Things to check
- Word-for-word lines are generated from each word's first meaning, so some will read oddly.
- Character meanings (js/chars.js) are AI-written and basic.
- New character voices use the free Gemini limit on first play.
- Without a key, voices depend on the phone; with one Chinese voice, only pitch differs.
- Testing covered lesson 01 in headless Chromium at phone width, not audio or a real phone.

## Main files
js/stage.js (player, casts, art), js/chars.js, js/lessons.js (lesson page), js/audio.js and js/gemini.js (voices), styles.css.

## Update, 31 Dec 2026
- Fixed: characters were painted over the speech bubbles. Bubbles now have their own space above the characters.
- Fixed: player styles leaked into listening, chat bubbles and Mao Mao (shared class and animation names).
- New js/scene.js holds the casts, art and scene. Lessons, chat, role-play, listening, quiz, tones and review use it. Path, Practice list and Profile are menus and have no scene.
- Role-play shows the lesson's two characters, and replies use the partner's voice.
- Tested in headless Chromium at 360x740, 320x640 and 1280x620 with a stubbed phone voice. Not tested: real audio, microphone, real keys, a real phone.
