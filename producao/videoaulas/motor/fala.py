#!/usr/bin/env python3
"""Fala das videoaulas em português do Brasil: texto → fonemas (com dicionário de pronúncia) → voz.

A voz é a Kokoro v1.0 (pesos Apache-2.0, uso comercial permitido), executada no próprio computador, sem serviço
externo nem custo. Os fonemas saem do espeak-ng 1.52.0 com a mesma conversão usada no treinamento da voz
(ditongos e africadas em um símbolo). Sobre eles entram três correções, que valem para todas as aulas:

1. Letras e endereços de célula: "coluna E" e "E5" são lidos com o nome da letra ("ê"), e não como a conjunção
   "e" ("i"). O verbo "é" e a conjunção "e" continuam como no texto.
2. Palavras inteiras: o espeak junta a vogal final de uma palavra à vogal seguinte ("Feche a" vira "fech-ia",
   "cinco é" vira "cinqu-é"). Em aula, cada palavra é dita inteira.
3. Dicionário: marca, teclas e termos em inglês usados no Excel (NeXo, Excel, Ctrl, Shift, Home, Page Down...).

A grafia correta fica nas legendas, na transcrição e na tela; o que muda é só a forma de falar.
Para um caso fora das regras, escreva no campo "say" do roteiro a palavra entre barras com os fonemas
(ex.: /ʃˈifʧy/) ou a letra entre colchetes (ex.: [E])."""
import re
from pathlib import Path
import numpy as np

TAXA = 24000

# Nome das letras (fonemas do espeak-ng 1.52.0 para "á", "bê", "cê"...).
LETRAS = {'A': 'ˈa', 'B': 'bˈe', 'C': 'sˈe', 'D': 'dˈe', 'E': 'ˈe', 'F': 'ˈɛfy', 'G': 'ʒˈe', 'H': 'aɡˈa', 'I': 'ˈi', 'J': 'ʒˈɔtæ',
          'K': 'kˈa', 'L': 'ˈɛly', 'M': 'ˈemy', 'N': 'ˈeny', 'O': 'ˈɔ', 'P': 'pˈe', 'Q': 'kˈe', 'R': 'ˈɛxy', 'S': 'ˈɛsy', 'T': 'tˈe',
          'U': 'ˈu', 'V': 'vˈe', 'W': 'dˈabljʊ', 'X': 'ʃˈis', 'Y': 'ˈipsiloŋ', 'Z': 'zˈe'}

# Dicionário de pronúncia: grafia (sem diferenciar maiúsculas) → fonemas.
DICIONARIO = {
    'nexo': 'nˈɛksʊ', 'excel': 'eksˈɛʊ',
    'ctrl': 'koŋtrˈow', 'control': 'koŋtrˈow', 'shift': 'ʃˈifʧy', 'alt': 'ˈWʧy', 'esc': 'ˈɛsky', 'enter': 'ˈAŋter', 'tab': 'tˈaby',
    'home': 'xˈowmy', 'end': 'ˈAŋʤy', 'page down': 'pˈAʤy dˈWŋ', 'page up': 'pˈAʤy ˈɐpy', 'delete': 'dˌelˈɛʧy', 'backspace': 'bˌɛkyspˈAsy',
    'mouse': 'mˈWzy', 'download': 'dWŋlˈowʤy', 'downloads': 'dWŋlˈowʤys', 'online': 'oŋlˈIny', 'e-mail': 'imˈAʊ', 'link': 'lˈiŋky',
    'mac': 'mˈɛky', 'command': 'komˈɐ̃ŋʤy',
    'pdf': 'pˌe dˌe ˈɛfy', 'csv': 'sˌe ˌɛsy vˈe', 'xlsx': 'ʃˌis ˌɛly ˌɛsy ʃˈis', 'microsoft': 'mˌIkrosˈɔfʧy', 'windows': 'wˈiŋdows',
    # Boas-vindas (19/12/2026): leitura do WebBook, sigla do CPF e a rede profissional citada no nome de um curso.
    'webbook': 'wˌɛby bˈuky', 'cpf': 'sˌe pˌe ˈɛfy', 'linkedin': 'lˈiŋkeʤˌiŋ',
    # Conferência da fala das boas-vindas (19/12/2026): "Power Query" era ouvido como "Power Carry" e "PROCX" como "procs".
    'power query': 'pˈawer kwˈiɾi', 'procx': 'pɾˈɔk ʃˈis',
}

UNIDADES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze',
            'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove']
DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa']
CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos']


def _ate_mil(n):
    if n == 100:
        return 'cem'
    partes = []
    if n >= 100:
        partes.append(CENTENAS[n // 100]); n %= 100
    if n >= 20:
        partes.append(DEZENAS[n // 10] + (' e ' + UNIDADES[n % 10] if n % 10 else ''))
    elif n or not partes:
        partes.append(UNIDADES[n])
    return ' e '.join(partes)


def extenso(n):
    """Número inteiro por extenso (0 a 999.999.999), como se fala no Brasil: 1250 → mil duzentos e cinquenta."""
    n = int(n)
    if n < 1000:
        return _ate_mil(n)
    milhoes, resto = divmod(n, 1_000_000)
    milhares, unidades = divmod(resto, 1000)
    grupos = []
    if milhoes:
        grupos.append(('um milhão' if milhoes == 1 else _ate_mil(milhoes) + ' milhões', milhoes))
    if milhares:
        grupos.append(('mil' if milhares == 1 else _ate_mil(milhares) + ' mil', milhares))
    if unidades:
        grupos.append((_ate_mil(unidades), unidades))
    texto = grupos[0][0]
    for i in range(1, len(grupos)):
        ultimo = i == len(grupos) - 1
        valor = grupos[i][1]
        # "e" antes do último grupo quando ele é menor que 100 ou centena exata: mil e quinhentos, mil e cinco, mil duzentos e cinquenta.
        texto += (' e ' if ultimo and (valor < 100 or valor % 100 == 0) else ' ') + grupos[i][0]
    return texto


def moeda(inteiro, centavos):
    reais = int(inteiro.replace('.', ''))
    texto = extenso(reais) + (' real' if reais == 1 else ' reais')
    if centavos and int(centavos):
        texto += ' e ' + extenso(int(centavos)) + (' centavo' if int(centavos) == 1 else ' centavos')
    return texto


CHAVES = sorted(DICIONARIO, key=len, reverse=True)
ESPECIAL = re.compile(
    r'/(?P<bruto>[^/\s][^/]*)/'                                                  # /fonemas/ escritos no roteiro
    r'|\[(?P<letra>[A-Za-z])\]'                                                  # [E] → nome da letra
    r'|R\$\s?(?P<reais>\d{1,3}(?:\.\d{3})+|\d+)(?:,(?P<cent>\d{2}))?'            # R$ 1.250,00
    r'|(?<![\w/])(?P<c1>[A-Z]{1,2})(?P<n1>\d{1,5}):(?P<c2>[A-Z]{1,2})(?P<n2>\d{1,5})(?!\w)'  # A1:A3
    r'|(?<![\w/])(?P<col>[A-Z]{1,2})(?P<lin>\d{1,5})(?!\w)'                      # E5, F20, F2
    r'|(?P<ctx>\b(?:[Cc]olunas?|[Ll]etras?|[Tt]eclas?|[Aa]lternativas?|[Oo]pç(?:ão|ões)|[Ii]te(?:m|ns))\s*:?\s+)(?P<lista>[A-Z](?:(?:\s*,\s*|\s+e\s+|\s+ou\s+|\s+a\s+|\s+até\s+)[A-Z])*)(?![\w-])'
    r'|(?<![\w-])(?P<enum>[A-Z](?:\s*,\s*[A-Z])+(?:\s*,?\s+(?:e|ou)\s+[A-Z])?)(?![\w-])'   # A, B, C (letras em sequência)
    r'|(?<![\w-])(?P<pal>' + '|'.join(re.escape(k) for k in CHAVES) + r')(?![\w-])', re.IGNORECASE)
MAIS = re.compile(r'(?<=\S)\s\+\s(?=\S)')
MILHAR = re.compile(r'(?<![\w$,.])(?<!R\$\s)\d{1,3}(?:\.\d{3})+(?![\d,])')   # 1.250 → mil duzentos e cinquenta (valores em R$ têm regra própria)
CONSOANTE = 'bdfɡklmnŋɲprɾstvxzʃʒʧʤ'
PONTUACAO = ',.:;!?—…'
# Palavras de uma letra (e seus plurais) com a pronúncia que têm dentro da frase.
FRACAS = {'a': 'a', 'o': 'ʊ', 'e': 'i', 'é': 'ɛ', 'à': 'a', 'as': 'as', 'os': 'ʊs', 'às': 'as', 'se': 'sy'}


def _letras(texto):
    return ' '.join(LETRAS[c] for c in texto.upper())


class Fala:
    """Texto em português → fonemas → áudio. `modelo` é a pasta com kokoro-v1.0.onnx e voices-v1.0.bin."""

    def __init__(self, modelo=None, voz='pm_alex', ritmo=0.94):
        import espeakng_loader
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        EspeakWrapper.set_library(espeakng_loader.get_library_path())
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        from phonemizer.backend import EspeakBackend
        self.espeak = EspeakBackend(language='pt-br', preserve_punctuation=True, with_stress=True, tie='^', language_switch='remove-flags')
        self.versao_espeak = '.'.join(str(x) for x in EspeakBackend.version())
        self.voz, self.ritmo, self.kokoro = voz, ritmo, None
        if modelo:
            from kokoro_onnx import Kokoro
            pasta = Path(modelo)
            self.kokoro = Kokoro(str(pasta / 'kokoro-v1.0.onnx'), str(pasta / 'voices-v1.0.bin'))

    # ---------- texto → fonemas ----------
    def _g2p(self, texto):
        ps = self.espeak.phonemize([texto])[0].strip()
        for de, para in (('a^ɪ', 'I'), ('a^ʊ', 'W'), ('d^z', 'ʣ'), ('d^ʒ', 'ʤ'), ('e^ɪ', 'A'), ('o^ʊ', 'O'), ('ə^ʊ', 'Q'), ('s^s', 'S'),
                         ('t^s', 'ʦ'), ('t^ʃ', 'ʧ'), ('ɔ^ɪ', 'Y')):
            ps = ps.replace(de, para)
        return ps.replace('^', '').replace('-', '')

    def partes(self, texto):
        """Divide o texto em trechos comuns ('t') e trechos com pronúncia definida ('f')."""
        texto = MAIS.sub(' mais ', re.sub(r'["“”«»]', '', texto.replace('—', ', ').replace('–', ', ').replace('×', ' vezes ').replace('(', ', ').replace(')', ', ')))
        texto = MILHAR.sub(lambda m: extenso(m.group(0).replace('.', '')), texto)
        saida, pos = [], 0
        for m in ESPECIAL.finditer(texto):
            if m.start() > pos:
                saida.append(('t', texto[pos:m.start()]))
            g = m.groupdict()
            if g['bruto']:
                saida.append(('f', g['bruto'].strip()))
            elif g['letra']:
                saida.append(('f', _letras(g['letra'])))
            elif g['reais']:
                saida.append(('t', moeda(g['reais'], g['cent'])))
            elif g['c1']:
                saida += [('f', _letras(g['c1'])), ('t', g['n1'] + ' até'), ('f', _letras(g['c2'])), ('t', g['n2'])]
            elif g['col']:
                saida += [('f', _letras(g['col'])), ('t', g['lin'])]
            elif g['lista'] or g['enum']:
                if g['lista']:
                    saida.append(('t', g['ctx']))
                for pedaco in re.split(r'([A-Z])', g['lista'] or g['enum']):
                    if re.fullmatch(r'[A-Z]', pedaco):
                        saida.append(('f', LETRAS[pedaco]))
                    elif pedaco.strip():
                        saida.append(('t', pedaco))
            else:
                saida.append(('f', DICIONARIO[g['pal'].lower()]))
            pos = m.end()
        if pos < len(texto):
            saida.append(('t', texto[pos:]))
        return saida

    def _trecho(self, pedaco):
        """Fonemas de um trecho sem pontuação. As palavras de uma letra no fim do trecho ("a", "o", "e", "é", "à") são
        lidas pelo espeak como nome de letra quando ficam isoladas; aqui elas recebem a pronúncia que têm na frase."""
        palavras, fim = pedaco.split(), []
        while palavras and palavras[-1].lower() in FRACAS:
            fim.insert(0, FRACAS[palavras.pop().lower()])
        return ' '.join(([self._g2p(' '.join(palavras))] if palavras else []) + fim)

    def fonemas(self, texto):
        juntas = []
        for tipo, valor in self.partes(texto):
            if tipo == 't' and juntas and juntas[-1][0] == 't':
                juntas[-1] = ('t', juntas[-1][1] + valor)
            else:
                juntas.append((tipo, valor))
        pedacos = []
        for tipo, valor in juntas:
            if tipo == 'f':
                pedacos.append(valor)
                continue
            for pedaco in re.split(r'((?<!\d)[' + re.escape(PONTUACAO) + r']+|[' + re.escape(PONTUACAO) + r']+(?!\d))', valor):
                if not pedaco.strip():
                    continue
                pedacos.append(pedaco.strip() if pedaco[0] in PONTUACAO else self._trecho(pedaco))
        ps = re.sub(r'\s+', ' ', ' '.join(p for p in pedacos if p)).strip()
        ps = re.sub(r'\s+([' + re.escape(PONTUACAO) + r'])', r'\1', ps)
        # Palavras inteiras: a vogal final que o espeak transforma em semivogal antes de outra vogal volta a ser vogal.
        ps = re.sub(r'([' + CONSOANTE + r'])j(?=[\s' + re.escape(PONTUACAO) + r']|$)', r'\1y', ps)
        ps = re.sub(r'([' + CONSOANTE + r'])w(?=[\s' + re.escape(PONTUACAO) + r']|$)', r'\1ʊ', ps)
        ps = re.sub(r'ljj(?=[\s' + re.escape(PONTUACAO) + r']|$)', 'ljy', ps)
        return ps

    # ---------- fonemas → áudio ----------
    def falar(self, texto):
        """Áudio (float32, 24 kHz) de um trecho do roteiro, sem silêncio sobrando nas pontas e sem cortar a palavra."""
        fon = self.fonemas(texto)
        blocos = []
        for bloco in self._blocos(fon):
            audio, _ = self.kokoro.create(bloco, voice=self.voz, speed=self.ritmo, is_phonemes=True, trim=False)
            blocos.append(aparar(np.asarray(audio, dtype=np.float32)))
        pausa = np.zeros(int(TAXA * 0.30), dtype=np.float32)
        audio = blocos[0]
        for b in blocos[1:]:
            audio = np.concatenate([audio, pausa, b])
        return audio, fon

    @staticmethod
    def _blocos(fon, limite=380):
        """Trechos longos são divididos entre frases (a voz aceita até 510 símbolos por vez)."""
        if len(fon) <= limite:
            return [fon]
        blocos, atual = [], ''
        for frase in re.split(r'(?<=[.!?])\s+', fon):
            if atual and len(atual) + 1 + len(frase) > limite:
                blocos.append(atual); atual = frase
            else:
                atual = (atual + ' ' + frase).strip()
        return blocos + [atual] if atual else blocos


def aparar(audio, antes=0.04, depois=0.16):
    """Tira o silêncio das pontas com folga: 40 ms antes do primeiro som e 160 ms depois do último, medidos por
    energia em janelas de 10 ms (limiar de −46 dB em relação ao trecho mais forte). Consoantes finais fracas,
    como o "s" e o "r", ficam inteiras. Entrada e saída suaves (8 ms) evitam estalos."""
    if not len(audio):
        return audio
    janela = TAXA // 100
    n = len(audio) // janela
    if n < 3:
        return audio
    energia = np.sqrt((audio[:n * janela].reshape(n, janela) ** 2).mean(axis=1))
    ativos = np.flatnonzero(energia > energia.max() * 10 ** (-46 / 20))
    if not len(ativos):
        return audio
    a = max(0, ativos[0] * janela - int(antes * TAXA))
    b = min(len(audio), (ativos[-1] + 1) * janela + int(depois * TAXA))
    trecho = audio[a:b].copy()
    rampa = min(int(0.008 * TAXA), len(trecho) // 2)
    if rampa:
        trecho[:rampa] *= np.linspace(0, 1, rampa, dtype=np.float32)
        trecho[-rampa:] *= np.linspace(1, 0, rampa, dtype=np.float32)
    return trecho


if __name__ == '__main__':
    import sys
    fala = Fala()
    for linha in sys.argv[1:]:
        print(linha, '→', fala.fonemas(linha))
