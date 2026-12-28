# Cercana videos

Separate videos for agencies (English and Spanish) and caregivers (1920×1080, 30fps, voice-over, music, captions). Agencies and caregivers never share a video. All open on "Meet Cercana."

- `public/brand/cercana-agency.mp4` (about 40s, on the homepage): Meet Cercana → a caregiver calls out → verified caregivers nearby who aren't on your roster yet → offers by text, EN/ES → within minutes, see who's interested → you still hire and schedule → end card.
- `public/brand/cercana-agency-es.mp4` (about 45s, on the homepage): the same video in Spanish.
- `public/brand/cercana-caregiver.mp4` (about 37s): Meet Cercana → one profile, agencies in your area find you, no applying one by one → offers by text with pay and distance → the agency reaches out, you decide → number and documents private → free, always → end card.

Keep the claims in line with the site: Cercana finds and connects. It does not hire, schedule or confirm shifts.

## How they're made
1. **Voice**: `voiceover/scripts.json` (one list of sentences per scene), read by Kokoro (open-source; `af_bella`, American English, and `ef_dora`, Latin American Spanish). "Cercana" is always pronounced ser-KAH-na.
   `python synth_voice.py kokoro-v1.0.onnx voices-v1.0.bin` (needs `kokoro-onnx`, `soundfile`, ffmpeg). Also writes `timing.json`, `timing.js` and the captions (`public/brand/cercana-*.vtt`).
2. **Music + mix**: `python audio.py` (writes `<vid>-mix.wav`, not committed).
3. **Picture**: `video.html?v=agency|agency-es|caregiver` is a frame-accurate timeline (`window.__render(t)`). `node render.mjs agency` renders the video and its poster image.
   No photos of caregivers: people are shown as initials or icons. `shots/c-offer.png` is the caregiver app. The map is Esri World Light Gray Canvas and must keep its attribution.
