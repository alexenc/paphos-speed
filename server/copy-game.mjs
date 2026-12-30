// Puts the game from the folder above into src/, where build.mjs reads it. src/ is made anew each time: change the game itself, never src/.
import fs from 'node:fs';
fs.rmSync('src', { recursive: true, force: true }); fs.mkdirSync('src');
for (const f of fs.readdirSync((process.env.GAME || '..'))) if (f === 'index.html' || f === 'touge.html' || /\.(js|css|webp)$/.test(f) || /\.json$/.test(f) && !/^package/.test(f)) fs.copyFileSync((process.env.GAME || '..') + '/' + f, 'src/' + f);
fs.cpSync((process.env.GAME || '..') + '/tex', 'src/tex', { recursive: true });
if (fs.existsSync((process.env.GAME || '..') + '/audio/takes.bin')) { fs.mkdirSync('src/audio'); fs.copyFileSync((process.env.GAME || '..') + '/audio/takes.bin', 'src/audio/takes.bin'); }     // the recorded sounds, if they are here
