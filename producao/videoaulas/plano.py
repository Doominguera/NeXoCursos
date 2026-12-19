"""Plano das videoaulas pela regra de 19/12/2026: aulas de 5 a 10 minutos e 33% da carga horária de cada curso em
vídeo (o restante fica para atividades, questionários, leitura do WebBook, projeto e avaliação final).

Uso: python3 producao/videoaulas/plano.py <cursos.json> <pasta-de-saida>
cursos.json vem do conteúdo publicado (services/education/content), com módulos, horas e aulas de texto.
Gera plano-de-horas.csv (curso × módulo) e relacao-das-aulas.csv (curso × módulo × aula de texto), em UTF-8 com
marca de ordem de bytes e ponto e vírgula, para abrir direto no Excel. As contagens de aulas prontas vêm de
PRONTAS (só vídeo medido no arquivo final, narrado e validado entra na conta).
"""
import csv
import json
import sys
from pathlib import Path

PARTE_EM_VIDEO = 0.33
MINUTOS_MEDIOS = 7.5          # aula de 5 a 10 minutos
MIN, MAX = 5, 10
# Vídeos medidos no arquivo final (ffprobe), narrados e conferidos: {(curso, aula_de_texto): [segundos, ...]}.
PRONTAS = {('assistente-de-trabalho', 'm0-l1'): [337.4], ('assistente-de-trabalho', 'm0-l2'): [312.8], ('automacoes-sem-codigo', 'm0-l1'): [330.3], ('automacoes-sem-codigo', 'm0-l2'): [311.1], ('curriculo-linkedin-entrevistas-ia', 'm0-l1'): [332.7], ('curriculo-linkedin-entrevistas-ia', 'm0-l2'): [312.5], ('de-clt-a-prestador-de-servicos', 'm0-l1'): [335.9], ('de-clt-a-prestador-de-servicos', 'm0-l2'): [315.9], ('excel-avancado', 'm0-l1'): [333.1], ('excel-avancado', 'm0-l2'): [308], ('excel-basico', 'm0-l1'): [330.1], ('excel-basico', 'm0-l2'): [308.6], ('excel-basico', 'm1-l1'): [503.3], ('excel-intermediario', 'm0-l1'): [334.6], ('excel-intermediario', 'm0-l2'): [310.4], ('ia-do-zero-na-pratica', 'm0-l1'): [334.5], ('ia-do-zero-na-pratica', 'm0-l2'): [310.9], ('promocao-e-comunicacao-executiva', 'm0-l1'): [335.8], ('promocao-e-comunicacao-executiva', 'm0-l2'): [314.5], ('rota-de-transicao-de-carreira', 'm0-l1'): [330.4], ('rota-de-transicao-de-carreira', 'm0-l2'): [311]}


def dividir(total, partes):
    """Distribui um inteiro em partes o mais iguais possível (as primeiras recebem o resto)."""
    base, resto = divmod(total, partes)
    return [base + (1 if i < resto else 0) for i in range(partes)]


def plano(curso):
    total_min = round(curso['hours'] * 60 * PARTE_EM_VIDEO)
    boas_vindas = curso['modules'][0]
    # Boas-vindas: um vídeo por aula de texto (como o curso funciona; objetivo e plano), com a duração da própria aula.
    min_boas_vindas = sum(l['minutes'] for l in boas_vindas['lessons'])
    resto = total_min - min_boas_vindas
    horas_conteudo = sum(m['hours'] for m in curso['modules'][1:])
    linhas = [{'modulo': boas_vindas, 'minutos': min_boas_vindas, 'videos': len(boas_vindas['lessons']),
               'por_aula': [1] * len(boas_vindas['lessons'])}]
    acumulado = 0
    for i, m in enumerate(curso['modules'][1:]):
        minutos = round(resto * m['hours'] / horas_conteudo) if i < len(curso['modules']) - 2 else resto - acumulado
        acumulado += minutos
        videos = max(1, round(minutos / MINUTOS_MEDIOS))
        while minutos / videos > MAX:
            videos += 1
        while videos > 1 and minutos / videos < MIN:
            videos -= 1
        linhas.append({'modulo': m, 'minutos': minutos, 'videos': videos, 'por_aula': dividir(videos, len(m['lessons']))})
    return total_min, linhas


def main(origem, destino):
    cursos = json.loads(Path(origem).read_text(encoding='utf8'))
    destino = Path(destino)
    horas_csv, aulas_csv = [], []
    resumo = []
    for c in cursos:
        total_min, linhas = plano(c)
        assert sum(l['minutos'] for l in linhas) == total_min, c['slug']
        videos_curso = 0
        for l in linhas:
            m = l['modulo']
            prontas = [s for aula in m['lessons'] for s in PRONTAS.get((c['slug'], aula['id']), [])]
            media = l['minutos'] / l['videos']
            assert MIN <= media <= MAX or m['id'] == 'm0', (c['slug'], m['id'], media)
            videos_curso += l['videos']
            horas_csv.append([c['slug'], c['level'], m['id'], m['title'], len(m['lessons']), m['hours'],
                              f"{l['minutos'] / 60:.2f}".replace('.', ','), l['videos'], f'{media:.1f}'.replace('.', ','),
                              f"{m['hours'] - l['minutos'] / 60:.2f}".replace('.', ','), len(prontas), len(prontas), 0, 0,
                              f'{sum(prontas):.1f}'.replace('.', ',')])
            for aula, n in zip(m['lessons'], l['por_aula']):
                feitas = PRONTAS.get((c['slug'], aula['id']), [])
                aulas_csv.append([c['slug'], m['id'], aula['id'], aula['title'], aula['minutes'], n, len(feitas), len(feitas),
                                  len(feitas), len(feitas), len(feitas), 'aprovada (19/12/2026)' if feitas else '—', 0])
        resumo.append((c['slug'], c['level'], c['hours'], total_min, videos_curso))
    cab_horas = ['curso', 'nivel', 'modulo', 'titulo_do_modulo', 'aulas_de_texto', 'horas_do_modulo', 'horas_de_video_previstas',
                 'videoaulas_previstas', 'minutos_por_videoaula', 'horas_de_atividades_avaliacoes_e_leitura', 'videoaulas_produzidas',
                 'videoaulas_validadas', 'videoaulas_publicadas', 'videoaulas_verificadas_no_ar', 'segundos_de_video_validados']
    cab_aulas = ['curso', 'modulo', 'aula_de_texto', 'titulo', 'minutos_da_aula', 'videoaulas_previstas', 'roteiros_prontos',
                 'videos_produzidos', 'legendas', 'transcricoes', 'revisados_tecnicamente', 'voz_aprovada_pelo_titular', 'publicados']
    for nome, cab, linhas in (('plano-de-horas.csv', cab_horas, horas_csv), ('relacao-das-aulas.csv', cab_aulas, aulas_csv)):
        with open(destino / nome, 'w', encoding='utf-8-sig', newline='') as f:
            w = csv.writer(f, delimiter=';', lineterminator='\n')
            w.writerow(cab)
            w.writerows(linhas)
    for slug, nivel, horas, minutos, videos in resumo:
        print(f'{slug};{nivel};{horas} h;{minutos / 60:.2f} h de vídeo;{videos} videoaulas')
    print('Total:', sum(r[4] for r in resumo), 'videoaulas,', f"{sum(r[3] for r in resumo) / 60:.1f}", 'horas de vídeo')


if __name__ == '__main__':
    main(*sys.argv[1:3])
