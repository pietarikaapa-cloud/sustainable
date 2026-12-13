#!/usr/bin/env node
// Replace the site's podcast episodes with the newest N from a downloaded copy
// of the Sustainable AI Podcast artifact. Older episodes are deleted.
//
//   node tools/podcast-sync.mjs <downloaded-artifact-dir> [count=5]
//
// <downloaded-artifact-dir> must hold episodes/index.json and, for each of the
// newest episodes, episodes/<date>/episode.json plus its audio (mp4/mp3/m4a).
// Audio is re-encoded to 40 kbit/s mono AAC (episode.m4a). Writes
// site/podcast/episodes/ and, when present, src/podcast/episodes/.
// The podcast page reads index.json at runtime, so no lock rebuild is needed.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const inDir = process.argv[2];
const count = Number(process.argv[3] || 5);
if (!inDir) { console.error('usage: node tools/podcast-sync.mjs <downloaded-artifact-dir> [count]'); process.exit(1); }

const srcIndex = JSON.parse(readFileSync(join(inDir, 'episodes/index.json'), 'utf8'));
const latest = [...srcIndex.episodes].sort((a, b) => b.date.localeCompare(a.date)).slice(0, count);
if (latest.length === 0) { console.error('no episodes in index.json'); process.exit(1); }

const stage = join(root, '.podcast-stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const entries = [];
for (const ep of latest) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ep.date)) throw new Error('bad date ' + ep.date);
  const from = join(inDir, 'episodes', ep.date);
  const to = join(stage, ep.date);
  mkdirSync(to);
  const data = JSON.parse(readFileSync(join(from, 'episode.json'), 'utf8'));
  delete data.download;
  const audioIn = ['episode.mp4', 'episode.mp3', 'episode.m4a', data.audio].filter(Boolean)
    .map(f => join(from, f)).find(existsSync);
  let hasAudio = false;
  if (audioIn) {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', audioIn, '-vn', '-ac', '1', '-ar', '24000',
      '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', join(to, 'episode.m4a')]);
    data.audio = 'episode.m4a';
    hasAudio = true;
  } else {
    delete data.audio;
  }
  writeFileSync(join(to, 'episode.json'), JSON.stringify(data, null, 1));
  entries.push({ date: ep.date, title: ep.title, tagline: ep.tagline, duration_sec: ep.duration_sec,
    path: ep.date + '/', has_audio: hasAudio });
}
writeFileSync(join(stage, 'index.json'), JSON.stringify({ episodes: entries }, null, 1));

for (const base of ['site', 'src']) {
  const out = join(root, base, 'podcast/episodes');
  if (base === 'src' && !existsSync(join(root, 'src'))) continue;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const d of readdirSync(stage)) {
    if (d === 'index.json') { copyFileSync(join(stage, d), join(out, d)); continue; }
    mkdirSync(join(out, d));
    for (const f of readdirSync(join(stage, d))) copyFileSync(join(stage, d, f), join(out, d, f));
  }
}
rmSync(stage, { recursive: true, force: true });
console.log('podcast: kept ' + entries.map(e => e.date).join(', '));
