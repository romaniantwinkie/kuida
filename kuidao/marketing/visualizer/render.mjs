// Renders a Cercana video: node marketing/visualizer/render.mjs agency|caregiver
// Needs Playwright + ffmpeg, and <vid>-mix.wav (voice + music) produced by audio.py.
// CHROME_PATH=/path/to/chrome uses an installed browser instead of Playwright's own.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const vid = process.argv[2] ?? "agency";
const WORKERS = Number(process.env.WORKERS ?? 2);
const dir = path.dirname(fileURLToPath(import.meta.url));
const frames = path.join(dir, `frames-${vid}`);
const out = path.join(dir, `../../public/brand/cercana-${vid}`);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
let next = 0;
await Promise.all(Array.from({ length: WORKERS }, async () => {
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto("file://" + path.join(dir, "video.html") + "?v=" + vid, { waitUntil: "load" });
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  const n = Math.round((await p.evaluate(() => window.__DURATION)) * 30);
  for (let f = next++; f < n; f = next++) {
    await p.evaluate((t) => window.__render(t), f / 30);
    await p.screenshot({ path: path.join(frames, String(f).padStart(4, "0") + ".jpg"), type: "jpeg", quality: 93 });
  }
}));
// Poster for the web player
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto("file://" + path.join(dir, "video.html") + "?poster=1&v=" + vid, { waitUntil: "load" });
await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
await p.screenshot({ path: `${out}.jpg`, type: "jpeg", quality: 85 });
await b.close();
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(frames, "%04d.jpg"), "-i", path.join(dir, `${vid}-mix.wav`),
  "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000",
  "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", `${out}.mp4`]);
rmSync(frames, { recursive: true, force: true });
console.log(`Wrote ${out}.mp4`);
