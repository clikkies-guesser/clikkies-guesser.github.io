// Genera songs.json con el catálogo de twenty one pilots desde la API de iTunes.
// Uso: node scripts/build-songs.mjs   (Node 18+; sin dependencias)
import { writeFile } from 'node:fs/promises';

const QUERIES = ['twenty one pilots','twenty one pilots breach','twenty one pilots clancy','twenty one pilots scaled and icy','twenty one pilots trench','twenty one pilots blurryface','twenty one pilots vessel','twenty one pilots regional at best','twenty one pilots self titled'];
const BAD = /\b(live|remix|demo|acoustic|instrumental|version|edit|mix|mtv|unplugged|session|reprise|commentary|karaoke|interlude|a cappella|slowed|sped)\b/i;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(.*?\)|\[.*?\]/g,'').replace(/[^a-z0-9]/g,'');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const map = new Map();
for (const q of QUERIES) {
  const url = 'https://itunes.apple.com/search?media=music&entity=song&limit=200&country=se&term=' + encodeURIComponent(q);
  let data = null;
  for (let i = 0; i < 3 && !data; i++) {
    try { const r = await fetch(url); if (r.ok) data = await r.json(); else console.warn(q, r.status); }
    catch (e) { console.warn(q, e.message); }
    if (!data) await sleep(5000);
  }
  for (const t of data?.results || []) {
    if (!t.previewUrl || !/^twenty one pilots$/i.test(t.artistName || '')) continue;
    const name = t.trackName || ''; if (BAD.test(name) || BAD.test(t.collectionName || '')) continue;
    const key = norm(name); if (!key) continue;
    const prev = map.get(key);
    if (!prev || (t.collectionType === 'Album' && / - single$/i.test(prev.album)) || (t.releaseDate < prev.date && !/ - single$/i.test(t.collectionName)))
      map.set(key, { id: t.trackId, name: name.replace(/\s*\(.*?\)\s*$/, ''), album: t.collectionName.replace(/ - (single|ep)$/i, ''), date: t.releaseDate, art: (t.artworkUrl100 || '').replace('100x100', '300x300'), url: t.previewUrl, link: t.trackViewUrl });
  }
  await sleep(3500); // la API de iTunes limita a ~20 peticiones por minuto
}

const songs = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
if (songs.length < 20) { console.error('Muy pocas canciones (' + songs.length + '), no se sobrescribe songs.json'); process.exit(1); }
await writeFile('songs.json', JSON.stringify({ updated: new Date().toISOString().slice(0, 10), songs }, null, 1) + '\n');
console.log('songs.json:', songs.length, 'canciones');
