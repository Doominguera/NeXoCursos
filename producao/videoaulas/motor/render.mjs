// Renderização de uma videoaula: desenha os quadros de cada passo no navegador (1920×1080), codifica um arquivo por
// cena, junta as cenas sem recodificar e acrescenta a narração. No fim, confere o arquivo com ffprobe.
// Uso: node render.mjs <aula.json> <pasta-de-trabalho (com tempo.json e narracao.wav)> <saída.mp4>
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const [lessonPath, work, output] = process.argv.slice(2).map(p => resolve(p));
const lesson = JSON.parse(readFileSync(lessonPath, 'utf8')), time = JSON.parse(readFileSync(join(work, 'tempo.json'), 'utf8'));
const FPS = time.fps, TRANSITION = 12, steps = time.passos;
const frameAt = t => Math.round(t * FPS), totalFrames = frameAt(time.total);
const ff = args => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const frames = join(work, 'quadros'), scenes = join(work, 'cenas');
rmSync(frames, { recursive: true, force: true }); rmSync(scenes, { recursive: true, force: true });
mkdirSync(frames, { recursive: true }); mkdirSync(scenes, { recursive: true });

const started = Date.now();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(here, 'cena.html')).href);
await page.evaluate(data => window.setup(data), lesson);
let shots = 0;
const lists = lesson.cenas.map(() => []), expected = lesson.cenas.map(() => 0);
for (let i = 0; i < steps.length; i++) {
  const s = steps[i], n = (i + 1 < steps.length ? frameAt(steps[i + 1].t0) : totalFrames) - frameAt(s.t0), spec = lesson.cenas[s.cena].passos[s.passo];
  const moving = Math.min(spec.quadros || TRANSITION, n);
  // Quadros desenhados: todos os da transição e, nos passos com contagem ("pare e pense"), um a cada 3 até o fim do passo.
  const drawn = Array.from({ length: moving }, (_, f) => f);
  if (spec.pense) for (let f = moving + 2; f < n; f += 3) drawn.push(f);
  for (let d = 0; d < drawn.length; d++) {
    const f = drawn[d], hold = (d + 1 < drawn.length ? drawn[d + 1] : n) - f;
    await page.evaluate(([c, p, t, progress, tau]) => window.draw(c, p, t, progress, tau), [s.cena, s.passo, Math.min(1, (f + 1) / moving), s.t0 / time.total, (f + 1) / n]);
    const file = join(frames, `c${String(s.cena).padStart(2, '0')}-p${String(s.passo).padStart(2, '0')}-${String(f).padStart(4, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 93 });
    shots += 1;
    // Cada quadro da transição dura 1/24 s; o último fica parado até o passo seguinte.
    lists[s.cena].push([file, hold / FPS]);
  }
  expected[s.cena] += n;
}
await browser.close();
const drawn = Date.now();

const parts = [];
lesson.cenas.forEach((scene, c) => {
  const list = join(scenes, `c${String(c).padStart(2, '0')}.txt`), tmp = join(scenes, `c${String(c).padStart(2, '0')}.tmp.mp4`), file = join(scenes, `c${String(c).padStart(2, '0')}.mp4`);
  const last = lists[c].at(-1);
  writeFileSync(list, 'ffconcat version 1.0\n' + lists[c].map(([f, d]) => `file '${f}'\nduration ${d.toFixed(6)}`).join('\n') + `\nfile '${last[0]}'\n`);
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-vf', `fps=${FPS},format=yuv420p`, '-frames:v', String(expected[c]), '-c:v', 'libx264', '-profile:v', 'high', '-crf', '23', '-preset', 'slow', '-tune', 'animation', '-g', String(FPS * 4), '-pix_fmt', 'yuv420p', '-r', String(FPS), tmp]);
  const got = Number(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', tmp]).toString().trim());
  if (got !== expected[c]) throw Error(`Cena ${scene.id}: ${got} quadros, esperados ${expected[c]}`);
  renameSync(tmp, file);
  parts.push(file);
});
const joined = join(work, 'video-sem-som.mp4'), listAll = join(scenes, 'todas.txt');
writeFileSync(listAll, parts.map(f => `file '${f}'`).join('\n') + '\n');
ff(['-f', 'concat', '-safe', '0', '-i', listAll, '-c', 'copy', joined]);
// Narração: volume padronizado em duas passagens (medição e ajuste linear, sem "bombear" o volume entre as frases),
// 48 kHz, AAC; o vídeo não é recodificado.
const tmpOut = output.replace(/\.mp4$/, '.tmp.mp4'), voice = join(work, 'narracao.wav'), TARGET = 'I=-16:TP=-1.5:LRA=11';
const measured = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', voice, '-af', `loudnorm=${TARGET}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const m = JSON.parse(measured.slice(measured.lastIndexOf('{'), measured.lastIndexOf('}') + 1));
const loud = `loudnorm=${TARGET}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
ff(['-i', joined, '-i', voice, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', `${loud},aresample=48000`, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', tmpOut]);
renameSync(tmpOut, output);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', output]).toString());
const v = probe.streams.find(s => s.codec_type === 'video'), a = probe.streams.find(s => s.codec_type === 'audio'), seconds = Number(probe.format.duration);
const report = { arquivo: output, duracao_s: seconds, duracao: `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, '0')}`, video: { codec: v.codec_name, perfil: v.profile, largura: v.width, altura: v.height, fps: v.r_frame_rate, quadros: Number(v.nb_frames), pix_fmt: v.pix_fmt },
  audio: { codec: a.codec_name, taxa_hz: Number(a.sample_rate), canais: a.channels }, tamanho_mb: Number((statSync(output).size / 1048576).toFixed(2)), quadros_desenhados: shots,
  tempo_desenho_s: Math.round((drawn - started) / 1000), tempo_codificacao_s: Math.round((Date.now() - drawn) / 1000),
  dentro_da_faixa_7_a_16_min: seconds >= 420 && seconds <= 960, formato_ok: v.codec_name === 'h264' && v.width === 1920 && v.height === 1080 && v.r_frame_rate === '24/1' && a.codec_name === 'aac' && Number(a.sample_rate) === 48000 };
writeFileSync(join(work, 'validacao.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
