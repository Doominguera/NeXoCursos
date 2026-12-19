#!/usr/bin/env python3
"""Conferência objetiva da locução: cada trecho narrado é transcrito por reconhecimento de fala (Whisper, local) e
comparado com o texto do roteiro. Serve para achar palavra truncada, trocada ou ininteligível antes de publicar.
Não substitui a escuta: timbre, ritmo e naturalidade continuam dependendo de revisão humana.

Uso: conferir.py <pasta-do-whisper> <pasta-da-aula-narrada> (lê tempo.json e narracao.wav; grava conferencia.json)."""
import json, re, sys, unicodedata
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from fala import extenso, moeda


def normalizar(texto):
    """Mesma forma para o roteiro e para a transcrição: sem pontuação, números por extenso, teclas e sinais por nome."""
    t = unicodedata.normalize('NFC', texto).lower()
    t = re.sub(r'r\$\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?', lambda m: ' ' + moeda(m.group(1), m.group(2)) + ' ', t)
    t = t.replace('ctrl', 'control').replace('×', ' vezes ').replace('*', ' vezes ').replace('=', ' igual ').replace('+', ' mais ').replace('%', ' por cento ')
    t = re.sub(r'\b([a-z]{1,2})(\d{1,5})\b', r'\1 \2', t)                       # e5 → e 5
    t = re.sub(r'\b(\d{1,3}(?:\.\d{3})+)(?:,00)?\b', lambda m: ' ' + extenso(m.group(1).replace('.', '')) + ' ', t)
    t = re.sub(r'\b\d+\b', lambda m: ' ' + extenso(m.group(0)) + ' ', t)
    t = re.sub(r"[^\w\sáàâãéêíóôõúüç]", ' ', t)
    t = t.replace('nexo', 'néxo')
    return t.split()


def distancia(ref, hip):
    d = np.zeros((len(ref) + 1, len(hip) + 1), dtype=int)
    d[:, 0] = np.arange(len(ref) + 1); d[0, :] = np.arange(len(hip) + 1)
    for i in range(1, len(ref) + 1):
        for j in range(1, len(hip) + 1):
            d[i, j] = min(d[i - 1, j] + 1, d[i, j - 1] + 1, d[i - 1, j - 1] + (ref[i - 1] != hip[j - 1]))
    return int(d[len(ref), len(hip)])


def comparar(esperado, ouvido):
    ref, hip = normalizar(esperado), normalizar(ouvido)
    # O reconhecedor às vezes repete o começo da frase no fim do trecho; a repetição não faz parte da fala.
    for k in range(len(hip) - len(ref), 0, -1):
        fim, comeco = hip[len(hip) - k:], hip[:k]
        if fim[:-1] == comeco[:-1] and comeco[-1].startswith(fim[-1]):
            hip = hip[:len(hip) - k]; break
    return distancia(ref, hip), len(ref), ' '.join(hip)


class Ouvinte:
    def __init__(self, pasta):
        import sherpa_onnx
        base = Path(pasta)
        arquivo = lambda nome: str(next(base.glob('*' + nome)))
        self.rec = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=arquivo('encoder.int8.onnx'), decoder=arquivo('decoder.int8.onnx'),
                                                              tokens=arquivo('tokens.txt'), language='pt', task='transcribe', num_threads=2)

    def ouvir(self, audio, taxa):
        from scipy.signal import resample_poly
        audio = np.asarray(audio, dtype=np.float32)
        if taxa != 16000:
            audio = resample_poly(audio, 16000, taxa).astype(np.float32)
        s = self.rec.create_stream()
        try:
            s.set_option('max_tokens_per_second', '14')   # fala rápida não é cortada pelo limite padrão do decodificador
        except Exception:
            pass
        s.accept_waveform(16000, audio); self.rec.decode_stream(s)
        return s.result.text.strip()


if __name__ == '__main__':
    import soundfile as sf
    ouvinte, pasta = Ouvinte(sys.argv[1]), Path(sys.argv[2])
    tempo = json.loads((pasta / 'tempo.json').read_text(encoding='utf-8'))
    audio, taxa = sf.read(pasta / 'narracao.wav', dtype='float32')
    linhas, erros, total = [], 0, 0
    for p in tempo['passos']:
        ouvido = ouvinte.ouvir(audio[int(max(0, p['a0'] - 0.15) * taxa):int((p['a1'] + 0.25) * taxa)], taxa)
        e, n, hip = comparar(p['texto'], ouvido)
        erros += e; total += n
        if e:
            linhas.append({'inicio': p['a0'], 'diferencas': e, 'palavras': n, 'roteiro': p['texto'], 'ouvido': ouvido})
    saida = {'palavras': total, 'diferencas': erros, 'taxa': round(100 * erros / max(1, total), 2), 'trechos': len(tempo['passos']), 'trechos_com_diferenca': linhas}
    (pasta / 'conferencia.json').write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f"palavras {total} · diferenças {erros} ({saida['taxa']}%) · trechos com diferença {len(linhas)} de {len(tempo['passos'])}")
    for l in linhas:
        print(f"[{int(l['inicio'] // 60)}:{l['inicio'] % 60:05.2f}] {l['diferencas']}/{l['palavras']}\n  roteiro: {l['roteiro']}\n  ouvido : {l['ouvido']}")
