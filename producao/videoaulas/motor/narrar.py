#!/usr/bin/env python3
"""Narração de uma videoaula: sintetiza cada passo do roteiro com uma voz local (Piper, sem serviço externo nem custo),
mede a duração real de cada trecho e gera a linha do tempo, a trilha de áudio, as legendas WebVTT e a transcrição.

Uso: narrar.py <aula.json> <pasta-da-voz> <pasta-de-saída> [ritmo]
A pasta da voz traz o modelo .onnx e o .onnx.json (ex.: pt_BR-faber-medium, conjunto de dados em domínio público, CC0)."""
import json, re, sys, wave
from pathlib import Path
import numpy as np
from piper import PiperVoice, SynthesisConfig

FPS = 24
lesson_path, voice_dir, out_dir = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
pace = float(sys.argv[4]) if len(sys.argv) > 4 else 1.3
out_dir.mkdir(parents=True, exist_ok=True)
lesson = json.loads(lesson_path.read_text(encoding='utf-8'))
model = next(voice_dir.glob('*.onnx'))
voice = PiperVoice.load(str(model), config_path=str(model) + '.json')
config = SynthesisConfig(length_scale=pace)
rate = voice.config.sample_rate


def speak(text):
    chunks = [chunk.audio_float_array for chunk in voice.synthesize(text, syn_config=config)]
    audio = np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float32)
    # Sem silêncio sobrando no começo e no fim do trecho (as pausas são definidas pela linha do tempo).
    loud = np.flatnonzero(np.abs(audio) > 0.004)
    return audio[max(0, loud[0] - int(rate * 0.02)):loud[-1] + int(rate * 0.06)] if len(loud) else audio


steps, track, cursor = [], [], 0.0
for ci, scene in enumerate(lesson['cenas']):
    for pi, step in enumerate(scene['passos']):
        audio = speak(step['say'])
        t0 = cursor
        a0 = t0 + (0.55 if pi == 0 else 0.12)   # a cena aparece antes da voz; dentro da cena, a imagem muda junto com a fala
        a1 = a0 + len(audio) / rate
        cursor = a1 + float(step.get('pausa', 0.42)) + (0.45 if pi == len(scene['passos']) - 1 else 0.0)
        track.append((a0, audio))
        steps.append({'cena': ci, 'passo': pi, 't0': round(t0, 3), 'a0': round(a0, 3), 'a1': round(a1, 3), 'texto': step.get('text', step['say'])})
total = round(cursor + 1.0, 3)
mix = np.zeros(int(total * rate) + rate, dtype=np.float32)
for a0, audio in track:
    start = int(a0 * rate)
    mix[start:start + len(audio)] += audio
mix = mix[:int(total * rate)]
with wave.open(str(out_dir / 'narracao.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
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
for ci, scene in enumerate(lesson['cenas']):
    first = next(s for s in steps if s['cena'] == ci)
    title = scene.get('secao') or scene.get('titulo') or {'abertura': 'Abertura', 'frase': 'Por que esta aula importa', 'encerramento': 'Encerramento'}.get(scene['tipo'], scene['id'])
    lines += [f"## [{stamp(first['t0'])[3:8]}] {title}", '', ' '.join(s['texto'] for s in steps if s['cena'] == ci), '']
(out_dir / (lesson['id'] + '-transcricao.md')).write_text('\n'.join(lines), encoding='utf-8')
(out_dir / 'tempo.json').write_text(json.dumps({'fps': FPS, 'total': total, 'taxa': rate, 'ritmo': pace, 'passos': steps}, ensure_ascii=False, indent=1), encoding='utf-8')
words = sum(len(s['texto'].split()) for s in steps)
print(f"passos {len(steps)} · palavras {words} · duração {int(total // 60)}:{total % 60:05.2f} · legendas {len(cues)} · voz {model.name} · ritmo {pace}")
