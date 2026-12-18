#!/usr/bin/env python3
"""Narração de uma videoaula: sintetiza cada passo do roteiro com a voz local (Kokoro v1.0, sem serviço externo nem
custo), mede a duração real de cada trecho e gera a linha do tempo, a trilha de áudio, as legendas WebVTT e a transcrição.

Uso: narrar.py <aula.json> <pasta-da-voz> <pasta-de-saída> [ritmo] [voz]
A pasta da voz traz kokoro-v1.0.onnx e voices-v1.0.bin. A pronúncia (letras, teclas, marca, palavras inteiras) fica em fala.py;
o campo "say" de um passo só é necessário quando a fala difere da grafia (fórmulas, por exemplo)."""
import json, re, sys, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from fala import Fala, TAXA

FPS = 24
lesson_path, voice_dir, out_dir = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 0.94
voice = sys.argv[5] if len(sys.argv) > 5 else 'pm_alex'
out_dir.mkdir(parents=True, exist_ok=True)
lesson = json.loads(lesson_path.read_text(encoding='utf-8'))
fala = Fala(voice_dir, voz=voice, ritmo=pace)

steps, track, cursor = [], [], 0.0
for ci, scene in enumerate(lesson['cenas']):
    for pi, step in enumerate(scene['passos']):
        say = step.get('say') or step['text']
        audio, phonemes = fala.falar(say)
        t0 = cursor
        a0 = t0 + (0.55 if pi == 0 else 0.12)   # a cena aparece antes da voz; dentro da cena, a imagem muda junto com a fala
        a1 = a0 + len(audio) / TAXA
        cursor = a1 + float(step.get('pausa', 0.42)) + (0.45 if pi == len(scene['passos']) - 1 else 0.0)
        track.append((a0, audio))
        steps.append({'cena': ci, 'passo': pi, 't0': round(t0, 3), 'a0': round(a0, 3), 'a1': round(a1, 3), 'texto': step.get('text') or step['say'],
                      'fala': say, 'fonemas': phonemes})
total = round(cursor + 1.0, 3)
mix = np.zeros(int(total * TAXA) + TAXA, dtype=np.float32)
for a0, audio in track:
    start = int(a0 * TAXA)
    mix[start:start + len(audio)] += audio
mix = mix[:int(total * TAXA)]
# Folga de pico: a voz chega a 1,0 em alguns trechos; o volume final é ajustado na montagem do vídeo.
mix *= 0.89 / max(1e-6, float(np.abs(mix).max()))
with wave.open(str(out_dir / 'narracao.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(TAXA)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())


def stamp(t):
    h, rest = divmod(t, 3600); m, s = divmod(rest, 60)
    return f'{int(h):02d}:{int(m):02d}:{s:06.3f}'


def wrap(text, width=42):
    words, lines, line = text.split(), [], ''
    for word in words:
        if line and len(line) + 1 + len(word) > width:
            lines.append(line); line = word
        else:
            line = (line + ' ' + word).strip()
    return lines + [line] if line else lines


# Legendas: frases curtas (até duas linhas de 42 caracteres), com o tempo de cada trecho proporcional ao texto.
cues = []
for step in steps:
    parts = []
    for sentence in re.split(r'(?<=[.!?])\s+', step['texto']):
        lines = wrap(sentence)
        for k in range(0, len(lines), 2):
            parts.append('\n'.join(lines[k:k + 2]))
    size = sum(len(p) for p in parts) or 1
    at = step['a0']
    for part in parts:
        end = at + (step['a1'] - step['a0']) * len(part) / size
        cues.append((at, end, part)); at = end
vtt = 'WEBVTT\n\n' + '\n'.join(f'{i + 1}\n{stamp(a)} --> {stamp(b)}\n{text}\n' for i, (a, b, text) in enumerate(cues))
(out_dir / (lesson['id'] + '.vtt')).write_text(vtt, encoding='utf-8')

lines = [f"# {lesson['cursoTitulo']} · {lesson['moduloTitulo']} · Aula {lesson['numero']}: {lesson['titulo']}", '', f"Objetivo: {lesson['objetivo']}", '']
transcript = []
for ci, scene in enumerate(lesson['cenas']):
    mine = [s for s in steps if s['cena'] == ci]
    title = scene.get('secao') or scene.get('titulo') or {'abertura': 'Abertura', 'frase': 'Por que esta aula importa', 'encerramento': 'Encerramento'}.get(scene['tipo'], scene['id'])
    lines += [f"## [{stamp(mine[0]['t0'])[3:8]}] {title}", '', ' '.join(s['texto'] for s in mine), '']
    transcript += [{'at': int(s['a0']), 'text': s['texto']} for s in mine]
(out_dir / (lesson['id'] + '-transcricao.md')).write_text('\n'.join(lines), encoding='utf-8')
(out_dir / 'transcricao.json').write_text(json.dumps(transcript, ensure_ascii=False, indent=1), encoding='utf-8')
(out_dir / 'tempo.json').write_text(json.dumps({'fps': FPS, 'total': total, 'taxa': TAXA, 'ritmo': pace,
    'voz': {'motor': 'Kokoro v1.0 (ONNX)', 'voz': voice, 'fonemas': 'espeak-ng ' + fala.versao_espeak + ' + dicionário de pronúncia (fala.py)'},
    'passos': steps}, ensure_ascii=False, indent=1), encoding='utf-8')
words = sum(len(s['texto'].split()) for s in steps)
print(f"passos {len(steps)} · palavras {words} · duração {int(total // 60)}:{total % 60:05.2f} · legendas {len(cues)} · voz {voice} · ritmo {pace}")
