#!/usr/bin/env python3
"""Produção em lote de videoaulas: narração (Kokoro), desenho e codificação (render.mjs) e conferência da fala
(Whisper), aula por aula, com retomada: aula com vídeo e validação já gravados é pulada.

Uso: lote.py <pasta-da-voz> <pasta-do-whisper> <pasta-de-trabalho> <pasta-dos-videos> <aula.json> [<aula.json> ...]
Para cada aula grava, na pasta de trabalho, tempo.json, narracao.wav, legendas.vtt, transcricao.json, validacao.json
e conferencia.json; o MP4 final vai para a pasta dos vídeos (fora do repositório: o conteúdo é pago e o repositório é
público). O andamento sai no terminal, uma linha por etapa, com o tempo de máquina."""
import json
import subprocess
import sys
import time
from pathlib import Path

here = Path(__file__).resolve().parent


def etapa(nome, comando, log):
    inicio = time.time()
    with open(log, 'a', encoding='utf-8') as saida:
        r = subprocess.run(comando, stdout=saida, stderr=subprocess.STDOUT)
    if r.returncode != 0:
        raise RuntimeError(f'{nome} falhou (código {r.returncode}); detalhes em {log}')
    return round(time.time() - inicio)


def main(voz, whisper, trabalho, videos, *aulas):
    trabalho, videos = Path(trabalho), Path(videos)
    videos.mkdir(parents=True, exist_ok=True)
    for caminho in aulas:
        aula = json.loads(Path(caminho).read_text(encoding='utf-8'))
        pasta = trabalho / aula['id']
        pasta.mkdir(parents=True, exist_ok=True)
        mp4, log = videos / (aula['id'] + '.mp4'), pasta / 'lote.log'
        if mp4.exists() and (pasta / 'validacao.json').exists() and (pasta / 'conferencia.json').exists():
            print(aula['id'], 'já produzida', flush=True)
            continue
        t = {}
        t['narracao'] = etapa('Narração', [sys.executable, str(here / 'narrar.py'), caminho, voz, str(pasta), '0.94', 'pm_alex'], log)
        t['video'] = etapa('Vídeo', ['node', str(here / 'render.mjs'), caminho, str(pasta), str(mp4)], log)
        t['conferencia'] = etapa('Conferência da fala', [sys.executable, str(here / 'conferir.py'), whisper, str(pasta)], log)
        v = json.loads((pasta / 'validacao.json').read_text(encoding='utf-8'))
        c = json.loads((pasta / 'conferencia.json').read_text(encoding='utf-8'))
        print(json.dumps({'aula': aula['id'], 'duracao': v['duracao'], 'faixa_5_a_10': v.get('dentro_da_faixa_5_a_10_min'), 'formato_ok': v['formato_ok'],
                          'tamanho_mb': v['tamanho_mb'], 'diferencas': c.get('diferencas', c.get('total_diferencas')), 'palavras': c.get('palavras'),
                          'tempo_s': t}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main(*sys.argv[1:])
