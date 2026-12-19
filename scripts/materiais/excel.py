"""Materiais dos cursos de Excel: Básico, Intermediário e Avançado. Fórmulas gravadas em inglês, como o formato do
arquivo exige; o Excel em português mostra os nomes traduzidos (SOMASE, SE, PROCX...)."""
import random
from datetime import date, timedelta

from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.formatting.rule import CellIsRule, DataBarRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

from base import (ACCENT, FONT, as_text, body_rows, box, bullets, checklist, code, document, h, instructions, lines_to_fill, list_validation,
                  new_workbook, numbered, p, sheet_header, sheet_title, table)

HL = PatternFill('solid', fgColor='FFE3D9')
MONEY = '"R$" #,##0.00'
DATE = 'DD/MM/YYYY'


def _table(ws, ref, name):
    t = Table(displayName=name, ref=ref)
    t.tableStyleInfo = TableStyleInfo(name='TableStyleMedium2', showRowStripes=True)
    ws.add_table(t)


def basico(out, item):
    slug, course = 'excel-basico', 'Excel Básico'
    d = out / slug
    rnd = random.Random(2026)
    cats = ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Outros']
    pays = ['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Boleto']

    # 1. Controle de despesas (m2–m5)
    wb = new_workbook()
    instructions(wb, 'Controle de despesas pronto', [
        'Aba Lançamentos: uma despesa por linha. Categoria e forma de pagamento têm lista, para evitar erros de digitação.',
        'Aba Resumo: escolha o mês na célula B3 e veja o total por categoria e a comparação com o orçamento.',
        'Os lançamentos de exemplo podem ser apagados (selecione as linhas e use Excluir linhas).',
        'Fórmulas usadas: SOMASES, CONT.SES, SE e SEERRO. Veja como funcionam no guia rápido do curso.'])
    ws = wb.create_sheet('Lançamentos')
    sheet_title(ws, 'Lançamentos')
    cols = ['Data', 'Descrição', 'Categoria', 'Forma de pagamento', 'Valor']
    sheet_header(ws, 4, cols, [12, 34, 16, 18, 14])
    start = date(2026, 11, 1)
    desc = {'Moradia': ['Aluguel', 'Conta de luz', 'Internet'], 'Alimentação': ['Mercado', 'Padaria', 'Restaurante'], 'Transporte': ['Combustível', 'Transporte público'],
            'Saúde': ['Farmácia', 'Consulta'], 'Educação': ['Curso online', 'Livro'], 'Lazer': ['Cinema', 'Streaming'], 'Outros': ['Presente', 'Manutenção']}
    rows = []
    for i in range(40):
        c = rnd.choice(cats)
        rows.append((start + timedelta(days=rnd.randrange(0, 60)), rnd.choice(desc[c]), c, rnd.choice(pays), round(rnd.uniform(15, 420), 2)))
    rows.sort()
    body_rows(ws, 5, rows, [DATE, None, None, None, MONEY])
    for r in range(5, 205):
        ws.cell(row=r, column=1).number_format = DATE; ws.cell(row=r, column=5).number_format = MONEY
    list_validation(ws, 'C5:C204', cats, 'Escolha a categoria')
    list_validation(ws, 'D5:D204', pays, 'Escolha a forma de pagamento')
    ws.freeze_panes = 'A5'
    rs = wb.create_sheet('Resumo')
    sheet_title(rs, 'Resumo do mês')
    rs['A3'] = 'Mês (primeiro dia)'; rs['A3'].font = Font(name=FONT, bold=True)
    rs['B3'] = date(2026, 11, 1); rs['B3'].number_format = 'MM/YYYY'
    sheet_header(rs, 5, ['Categoria', 'Gasto no mês', 'Orçamento', 'Diferença', 'Situação', 'Lançamentos'], [18, 15, 14, 14, 18, 13])
    budget = {'Moradia': 1800, 'Alimentação': 1200, 'Transporte': 500, 'Saúde': 300, 'Educação': 250, 'Lazer': 300, 'Outros': 200}
    for i, c in enumerate(cats, start=6):
        rs.cell(row=i, column=1, value=c)
        a = rs.cell(row=i, column=2, value=f"=SUMIFS('Lançamentos'!$E:$E,'Lançamentos'!$C:$C,A{i},'Lançamentos'!$A:$A,\">=\"&$B$3,'Lançamentos'!$A:$A,\"<\"&EDATE($B$3,1))")
        a.number_format = MONEY; a.fill = HL
        rs.cell(row=i, column=3, value=budget[c]).number_format = MONEY
        b = rs.cell(row=i, column=4, value=f'=C{i}-B{i}'); b.number_format = MONEY; b.fill = HL
        rs.cell(row=i, column=5, value=f'=IF(B{i}>C{i},"Acima do orçamento",IF(B{i}>=C{i}*0.9,"Perto do limite","Dentro"))').fill = HL
        rs.cell(row=i, column=6, value=f"=COUNTIFS('Lançamentos'!$C:$C,A{i},'Lançamentos'!$A:$A,\">=\"&$B$3,'Lançamentos'!$A:$A,\"<\"&EDATE($B$3,1))").fill = HL
    rs['A13'] = 'Total'; rs['A13'].font = Font(name=FONT, bold=True)
    for col in 'BCD':
        rs[f'{col}13'] = f'=SUM({col}6:{col}12)'; rs[f'{col}13'].number_format = MONEY; rs[f'{col}13'].font = Font(name=FONT, bold=True)
    rs.conditional_formatting.add('E6:E12', CellIsRule(operator='equal', formula=['"Acima do orçamento"'], fill=PatternFill('solid', fgColor='FFC7B3')))
    chart = BarChart(); chart.type = 'bar'; chart.title = 'Gasto por categoria no mês'; chart.y_axis.title = 'R$'
    chart.add_data(Reference(rs, min_col=2, min_row=5, max_row=12), titles_from_data=True)
    chart.set_categories(Reference(rs, min_col=1, min_row=6, max_row=12)); chart.height = 8; chart.width = 16; chart.legend = None
    rs.add_chart(chart, 'H5')
    path = d / 'controle-de-despesas-pronto.xlsx'; wb.save(path)
    item(slug, 'm2', 'planilha', 'Controle de despesas pronto',
         'Planilha com lançamentos validados por lista, resumo mensal por categoria com SOMASES, orçamento, situação destacada e gráfico. Apoio às atividades dos módulos 3 a 6.', path)

    # 2. Exercícios de fórmulas (m3)
    wb = new_workbook()
    instructions(wb, 'Exercícios de fórmulas essenciais', [
        'Resolva os exercícios na aba Exercícios, nas células amarelas. Depois compare com a aba Respostas comentadas.',
        'Tente primeiro sem olhar. Errar e corrigir faz parte do aprendizado.'])
    ex = wb.create_sheet('Exercícios')
    sheet_title(ex, 'Exercícios')
    sheet_header(ex, 3, ['Produto', 'Quantidade', 'Preço unitário', 'Categoria'], [22, 12, 15, 16])
    data = [('Caderno', 12, 18.9, 'Papelaria'), ('Caneta', 40, 2.5, 'Papelaria'), ('Mouse', 5, 59.9, 'Informática'),
            ('Teclado', 3, 129.0, 'Informática'), ('Grampeador', 4, 34.5, 'Papelaria'), ('Pen drive', 8, 39.9, 'Informática')]
    body_rows(ex, 4, data, [None, '0', MONEY, None])
    yellow = PatternFill('solid', fgColor='FFF4C2')
    qs = [('1. Valor total de cada produto (quantidade × preço). Escreva em E4 e copie até E9.', 'E4'),
          ('2. Soma de todos os valores totais.', 'B13'), ('3. Média do preço unitário.', 'B14'), ('4. Maior quantidade vendida.', 'B15'),
          ('5. Quantos produtos são da categoria Informática?', 'B16'), ('6. Total vendido em Papelaria (use os valores da coluna E).', 'B17'),
          ('7. Em F4, escreva “Reabastecer” se a quantidade for menor que 5; senão, “OK”. Copie até F9.', 'F4')]
    ex['E3'] = 'Valor total'; ex['F3'] = 'Estoque'
    ex['A11'] = 'Perguntas'; ex['A11'].font = Font(name=FONT, bold=True, color=ACCENT)
    for i, (q, cell) in enumerate(qs, start=12):
        ex.cell(row=i, column=4, value=q).alignment = Alignment(wrap_text=False)
    for c in ['E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'B13', 'B14', 'B15', 'B16', 'B17']:
        ex[c].fill = yellow
    labels = {13: 'Soma total', 14: 'Média do preço', 15: 'Maior quantidade', 16: 'Itens de Informática', 17: 'Total Papelaria'}
    for r, t in labels.items():
        ex.cell(row=r, column=1, value=t).font = Font(name=FONT, bold=True)
    ex.column_dimensions['E'].width = 14; ex.column_dimensions['F'].width = 14
    an = wb.create_sheet('Respostas comentadas')
    sheet_title(an, 'Respostas comentadas', 'As fórmulas aparecem em português no Excel; aqui estão escritas como você digitaria.')
    sheet_header(an, 4, ['Exercício', 'Fórmula', 'Resultado', 'Comentário'], [12, 46, 14, 70])
    answers = [('1', '=B4*C4 (copiar até a linha 9)', '=Exercícios!B4*Exercícios!C4', 'Multiplicação simples. As referências são relativas: ao copiar, a linha muda sozinha.'),
               ('2', '=SOMA(E4:E9)', '=SUMPRODUCT(Exercícios!B4:B9,Exercícios!C4:C9)', 'SOMA adiciona o intervalo. Se a coluna E estiver vazia, o resultado será zero: confira o exercício 1.'),
               ('3', '=MÉDIA(C4:C9)', '=AVERAGE(Exercícios!C4:C9)', 'MÉDIA ignora células vazias, mas conta zeros. Atenção ao que é “sem preço” e “preço zero”.'),
               ('4', '=MÁXIMO(B4:B9)', '=MAX(Exercícios!B4:B9)', 'MÁXIMO devolve o maior número. Para saber qual produto, use PROCX no módulo seguinte.'),
               ('5', '=CONT.SE(D4:D9;"Informática")', '=COUNTIF(Exercícios!D4:D9,"Informática")', 'CONT.SE conta as células que atendem ao critério. O texto do critério vai entre aspas.'),
               ('6', '=SOMASE(D4:D9;"Papelaria";E4:E9)', '=SUMPRODUCT((Exercícios!D4:D9="Papelaria")*Exercícios!B4:B9*Exercícios!C4:C9)', 'SOMASE: intervalo do critério, critério e intervalo a somar, nessa ordem.'),
               ('7', '=SE(B4<5;"Reabastecer";"OK")', '=IF(Exercícios!B4<5,"Reabastecer","OK")', 'SE testa a condição: verdadeiro → primeiro valor, falso → segundo. O resultado de exemplo é da linha 4.')]
    for i, (n, f, res, com) in enumerate(answers, start=5):
        an.cell(row=i, column=1, value=n); as_text(an.cell(row=i, column=2), f)
        c = an.cell(row=i, column=3, value=res); c.fill = HL
        if n in ('1', '2', '6'):
            c.number_format = MONEY
        elif n == '3':
            c.number_format = MONEY
        an.cell(row=i, column=4, value=com).alignment = Alignment(wrap_text=True, vertical='top')
    path = d / 'exercicios-de-formulas-essenciais.xlsx'; wb.save(path)
    item(slug, 'm3', 'exercicios', 'Exercícios de fórmulas essenciais com respostas comentadas',
         'Sete exercícios práticos com dados prontos (multiplicação, SOMA, MÉDIA, MÁXIMO, CONT.SE, SOMASE e SE) e aba de respostas comentadas com o resultado esperado.', path)

    # 3. Guia rápido (m1) — PDF
    doc = document('Guia rápido: atalhos e fórmulas do dia a dia', 'Para imprimir e deixar ao lado do computador', course)
    h(doc, 'Atalhos essenciais (Windows)')
    table(doc, ['Atalho', 'O que faz'], [('Ctrl + C / Ctrl + V', 'Copiar e colar'), ('Ctrl + Z / Ctrl + Y', 'Desfazer e refazer'), ('Ctrl + S', 'Salvar'),
                                         ('Ctrl + setas', 'Ir ao fim dos dados na direção'), ('Ctrl + Shift + setas', 'Selecionar até o fim dos dados'),
                                         ('Ctrl + T', 'Formatar como tabela'), ('Ctrl + ;', 'Inserir a data de hoje'), ('F2', 'Editar a célula'),
                                         ('F4', 'Fixar referência ($A$1) ao editar fórmula'), ('Alt + =', 'Soma automática')], [6, 10])
    p(doc, 'No Mac, use Command (⌘) no lugar de Ctrl na maioria dos atalhos.', italic=True)
    h(doc, 'Fórmulas do dia a dia')
    table(doc, ['Fórmula', 'Para que serve', 'Exemplo'], [('SOMA', 'Somar um intervalo', '=SOMA(E2:E50)'), ('MÉDIA', 'Média dos valores', '=MÉDIA(C2:C50)'),
                                                         ('MÍNIMO / MÁXIMO', 'Menor e maior valor', '=MÁXIMO(B2:B50)'), ('CONT.SE', 'Contar com critério', '=CONT.SE(C2:C50;"Pix")'),
                                                         ('SOMASE', 'Somar com critério', '=SOMASE(C2:C50;"Mercado";E2:E50)'),
                                                         ('SE', 'Escolher entre dois resultados', '=SE(E2>100;"Alto";"Normal")'),
                                                         ('SEERRO', 'Trocar erro por mensagem', '=SEERRO(B2/C2;0)'), ('HOJE', 'Data de hoje', '=HOJE()')], [4, 6, 6.5])
    h(doc, 'Erros comuns')
    table(doc, ['Erro', 'Causa provável', 'Como resolver'], [('#DIV/0!', 'Divisão por zero ou célula vazia', 'Use SEERRO ou confira o divisor'),
                                                            ('#NOME?', 'Nome de função digitado errado', 'Confira a grafia e os acentos'),
                                                            ('#VALOR!', 'Texto onde deveria haver número', 'Confira se o número não está como texto'),
                                                            ('####', 'Coluna estreita', 'Aumente a largura da coluna')], [3, 7, 6.5])
    box(doc, 'Separador:', 'no Excel em português, os argumentos são separados por ponto e vírgula (;). Em inglês, por vírgula.')
    tmp = d / 'guia-rapido-atalhos-e-formulas.docx'; doc.save(tmp)
    item(slug, 'm1', 'guia', 'Guia rápido: atalhos e fórmulas do dia a dia',
         'Guia para imprimir com os atalhos essenciais, as fórmulas mais usadas com exemplos e os erros comuns com a solução.', tmp, pdf=True)

    # 4. Checklist (m4) — PDF
    doc = document('Checklist de planilha bem feita', 'Antes de compartilhar uma planilha', course)
    checklist(doc, ['Cada coluna tem um título claro e um só tipo de informação.', 'Os dados estão formatados como tabela (Ctrl + T).',
                    'Datas e valores estão como número, não como texto.', 'Listas suspensas evitam erros de digitação nas categorias.',
                    'As fórmulas usam intervalos certos e não têm erros (#DIV/0!, #N/D).', 'Totais e resumos ficam separados dos dados brutos.',
                    'Formatação condicional destaca o que precisa de atenção, sem excesso de cores.', 'O gráfico tem título e responde a uma pergunta.',
                    'A aba de instruções explica como usar.', 'Nome do arquivo com assunto e data: controle-despesas-2026-11.xlsx.'])
    tmp = d / 'checklist-de-planilha-bem-feita.docx'; doc.save(tmp)
    item(slug, 'm4', 'checklist', 'Checklist de planilha bem feita',
         'Dez verificações antes de compartilhar uma planilha: estrutura, tipos de dados, validação, fórmulas, resumos, destaque, gráfico, instruções e nome do arquivo.', tmp, pdf=True)

    # 5. Relatório mensal (m4)
    wb = new_workbook()
    instructions(wb, 'Modelo de relatório mensal', ['Preencha a aba Dados com os valores de cada mês. O gráfico e os indicadores se atualizam.',
                                                    'Use este modelo para a atividade “Relatório de despesas para apresentar”.'])
    ws = wb.create_sheet('Dados')
    sheet_title(ws, 'Gastos por mês')
    sheet_header(ws, 4, ['Mês', 'Planejado', 'Realizado', 'Diferença', '% do planejado'], [12, 14, 14, 14, 14])
    months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
    for i, m in enumerate(months, start=5):
        ws.cell(row=i, column=1, value=m)
        ws.cell(row=i, column=2, value=4500).number_format = MONEY
        ws.cell(row=i, column=3, value=round(4500 * rnd.uniform(0.85, 1.15), 2)).number_format = MONEY
        a = ws.cell(row=i, column=4, value=f'=C{i}-B{i}'); a.number_format = MONEY; a.fill = HL
        b = ws.cell(row=i, column=5, value=f'=IF(B{i}=0,"",C{i}/B{i})'); b.number_format = '0%'; b.fill = HL
    ws.conditional_formatting.add('D5:D16', CellIsRule(operator='greaterThan', formula=['0'], fill=PatternFill('solid', fgColor='FFC7B3')))
    ch = LineChart(); ch.title = 'Planejado × realizado'; ch.y_axis.title = 'R$'; ch.height = 8; ch.width = 18
    ch.add_data(Reference(ws, min_col=2, min_row=4, max_col=3, max_row=16), titles_from_data=True)
    ch.set_categories(Reference(ws, min_col=1, min_row=5, max_row=16))
    ws.add_chart(ch, 'G4')
    ws['A19'] = 'Meses acima do planejado'; ws['A19'].font = Font(name=FONT, bold=True); ws['C19'] = '=COUNTIF(D5:D16,">0")'; ws['C19'].fill = HL
    ws['A20'] = 'Total realizado no ano'; ws['A20'].font = Font(name=FONT, bold=True); ws['C20'] = '=SUM(C5:C16)'; ws['C20'].number_format = MONEY; ws['C20'].fill = HL
    path = d / 'modelo-de-relatorio-mensal.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Modelo de relatório mensal com gráfico',
         'Planejado × realizado por mês com diferença, percentual, destaque dos meses acima do planejado e gráfico de linhas pronto para apresentar.', path)


def intermediario(out, item):
    slug, course = 'excel-intermediario', 'Excel Intermediário'
    d = out / slug
    rnd = random.Random(7)
    sellers = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Melo']
    regions = {'Ana Souza': 'Sudeste', 'Bruno Lima': 'Sul', 'Carla Dias': 'Nordeste', 'Diego Melo': 'Sudeste'}
    products = [('P-101', 'Cadeira ergonômica', 899.0), ('P-102', 'Mesa ajustável', 1490.0), ('P-103', 'Monitor 24"', 1099.0), ('P-104', 'Suporte de notebook', 149.0), ('P-105', 'Luminária', 189.0)]

    # 1. Base para limpeza (m1)
    wb = new_workbook()
    instructions(wb, 'Base de vendas para limpeza', [
        'A aba Bruta tem problemas comuns de dados exportados: espaços, maiúsculas misturadas, datas como texto, números com R$ e duplicatas.',
        'Trate a base e compare com a aba Tratada (resultado esperado). A aba Correções explica cada ajuste.',
        'Ferramentas: ARRUMAR, PRI.MAIÚSCULA, VALOR, DATA.VALOR, Remover Duplicatas e Localizar e Substituir.'])
    raw = wb.create_sheet('Bruta')
    sheet_header(raw, 1, ['Data', 'Vendedor', 'Código', 'Quantidade', 'Valor'], [14, 18, 10, 12, 14])
    clean_rows = []
    for i in range(30):
        s = rnd.choice(sellers); code_, name, price = rnd.choice(products); q = rnd.randint(1, 6)
        dt = date(2026, rnd.randint(1, 3), rnd.randint(1, 28))
        clean_rows.append((dt, s, code_, q, round(q * price, 2)))
    clean_rows.sort()
    bad = []
    for j, (dt, s, c, q, v) in enumerate(clean_rows):
        dtxt = dt.strftime('%d/%m/%Y') if j % 3 == 0 else dt
        sname = ('  ' + s.upper() + ' ') if j % 4 == 0 else (s.lower() if j % 5 == 0 else s)
        vtxt = ('R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')) if j % 2 == 0 else v
        bad.append((dtxt, sname, c, q, vtxt))
    bad.insert(10, bad[9]); bad.insert(20, bad[19])
    for r, row in enumerate(bad, start=2):
        for c, v in enumerate(row, start=1):
            cell = raw.cell(row=r, column=c, value=v)
            if c == 1 and not isinstance(v, str):
                cell.number_format = DATE
    tr = wb.create_sheet('Tratada')
    sheet_header(tr, 1, ['Data', 'Vendedor', 'Região', 'Código', 'Produto', 'Quantidade', 'Valor'], [12, 16, 12, 10, 22, 12, 14])
    names = {c: n for c, n, _ in products}
    for r, (dt, s, c, q, v) in enumerate(clean_rows, start=2):
        for col, val, fmt in ((1, dt, DATE), (2, s, None), (3, regions[s], None), (4, c, None), (5, names[c], None), (6, q, '0'), (7, v, MONEY)):
            cell = tr.cell(row=r, column=col, value=val)
            if fmt:
                cell.number_format = fmt
    _table(tr, f'A1:G{len(clean_rows) + 1}', 'Vendas')
    co = wb.create_sheet('Correções')
    sheet_header(co, 1, ['Problema', 'Onde', 'Como corrigir'], [30, 24, 70])
    fixes = [('Espaços antes e depois do nome', 'Vendedor', '=ARRUMAR(B2) retira espaços extras; depois cole como valores.'),
             ('Maiúsculas e minúsculas misturadas', 'Vendedor', '=PRI.MAIÚSCULA(ARRUMAR(B2)) padroniza “Ana Souza”.'),
             ('Datas como texto', 'Data', 'Dados > Texto para Colunas > Data (DMA), ou =DATA.VALOR(A2).'),
             ('Valores com “R$” e ponto de milhar', 'Valor', 'Localizar “R$ ” e substituir por nada; depois =VALOR(E2) ou Texto para Colunas.'),
             ('Linhas duplicadas', 'Linhas 11 e 22', 'Dados > Remover Duplicatas, marcando todas as colunas.'),
             ('Falta região e nome do produto', 'Colunas novas', 'PROCX a partir do vendedor e do código, usando as tabelas de apoio.')]
    body_rows(co, 2, fixes)
    path = d / 'base-de-vendas-para-limpeza.xlsx'; wb.save(path)
    item(slug, 'm1', 'planilha', 'Base de vendas para limpeza, com resultado esperado',
         'Base exportada com problemas reais (espaços, datas como texto, valores com R$, duplicatas), a versão tratada esperada e a explicação de cada correção. Apoio à atividade do módulo 2.', path)

    # 2. Exercícios PROCX/SE/SOMASES (m2)
    wb = new_workbook()
    instructions(wb, 'Exercícios de busca e lógica', ['Resolva nas células amarelas da aba Exercícios e compare com a aba Respostas comentadas.',
                                                       'PROCX exige o Excel 2021 ou Microsoft 365. Em versões anteriores, use PROCV (veja o comentário).'])
    ex = wb.create_sheet('Exercícios')
    ex['A1'] = 'Produtos'; ex['E1'] = 'Vendas'
    for c in ('A1', 'E1'):
        ex[c].font = Font(name=FONT, bold=True, size=13, color=ACCENT)
    dark = PatternFill('solid', fgColor='19191C')
    for col, name in zip('ABC', ('Código', 'Produto', 'Preço')):
        ex[f'{col}2'] = name; ex[f'{col}2'].font = Font(name=FONT, bold=True, color='FFFFFF'); ex[f'{col}2'].fill = dark
    for col, name in zip('EFGHIJ', ('Vendedor', 'Código', 'Quantidade', 'Produto (PROCX)', 'Valor (PROCX × qtd.)', 'Faixa (SE)')):
        ex[f'{col}2'] = name; ex[f'{col}2'].font = Font(name=FONT, bold=True, color='FFFFFF'); ex[f'{col}2'].fill = dark
    for col, w in zip('ABCDEFGHIJ', (10, 22, 12, 3, 16, 10, 12, 22, 20, 14)):
        ex.column_dimensions[col].width = w
    for r, (c, n, pr) in enumerate(products, start=3):
        ex.cell(row=r, column=1, value=c); ex.cell(row=r, column=2, value=n); ex.cell(row=r, column=3, value=pr).number_format = MONEY
    yellow = PatternFill('solid', fgColor='FFF4C2')
    sales = [(rnd.choice(sellers), rnd.choice(products)[0], rnd.randint(1, 6)) for _ in range(10)]
    for r, (s_, c, q) in enumerate(sales, start=3):
        ex.cell(row=r, column=5, value=s_); ex.cell(row=r, column=6, value=c); ex.cell(row=r, column=7, value=q)
        for col in (8, 9, 10):
            ex.cell(row=r, column=col).fill = yellow
    ex['E15'] = 'Perguntas'; ex['E15'].font = Font(name=FONT, bold=True, color=ACCENT)
    qs = ['1. Em H3, traga o nome do produto pelo código (PROCX). Copie até H12.',
          '2. Em I3, calcule o valor: preço buscado pelo código × quantidade. Copie até I12.',
          '3. Em J3, escreva “Grande” se o valor for maior ou igual a R$ 2.000; senão, “Pequena”.',
          '4. Em F18, calcule o total vendido por Ana Souza (SOMASES sobre a coluna I).',
          '5. Em F19, conte as vendas de Bruno Lima com quantidade maior que 2 (CONT.SES).']
    for i, q in enumerate(qs, start=16):
        ex.cell(row=i, column=5, value=q)
    for c in ('F18', 'F19'):
        ex[c].fill = yellow
    ex['E18'] = 'Total Ana'; ex['E19'] = 'Bruno, qtd. > 2'
    an = wb.create_sheet('Respostas comentadas')
    sheet_header(an, 1, ['Exercício', 'Fórmula (como digitar no Excel em português)', 'Resultado na linha 3', 'Comentário'], [10, 58, 20, 70])
    ans = [('1', '=PROCX(F3;$A$3:$A$7;$B$3:$B$7;"Não encontrado")', '=IFERROR(INDEX(Exercícios!$B$3:$B$7,MATCH(Exercícios!F3,Exercícios!$A$3:$A$7,0)),"Não encontrado")',
            'Procura o código na coluna A e devolve o nome da coluna B. O $ fixa a tabela ao copiar. Sem PROCX: =PROCV(F3;$A$3:$C$7;2;FALSO).'),
           ('2', '=PROCX(F3;$A$3:$A$7;$C$3:$C$7)*G3', '=INDEX(Exercícios!$C$3:$C$7,MATCH(Exercícios!F3,Exercícios!$A$3:$A$7,0))*Exercícios!G3',
            'O preço vem da tabela de produtos, não é digitado: se o preço mudar, o valor se atualiza.'),
           ('3', '=SE(I3>=2000;"Grande";"Pequena")', '=IF(INDEX(Exercícios!$C$3:$C$7,MATCH(Exercícios!F3,Exercícios!$A$3:$A$7,0))*Exercícios!G3>=2000,"Grande","Pequena")',
            'O sinal >= inclui o valor exato de R$ 2.000 na faixa “Grande”. Combine com E para duas condições.'),
           ('4', '=SOMASES(I3:I12;E3:E12;"Ana Souza")', '=SUMPRODUCT((Exercícios!E3:E12="Ana Souza")*SUMIF(Exercícios!$A$3:$A$7,Exercícios!F3:F12,Exercícios!$C$3:$C$7)*Exercícios!G3:G12)',
            'SOMASES começa pelo intervalo a somar, ao contrário de SOMASE. Aceita vários pares de critério.'),
           ('5', '=CONT.SES(E3:E12;"Bruno Lima";G3:G12;">2")', '=COUNTIFS(Exercícios!E3:E12,"Bruno Lima",Exercícios!G3:G12,">2")',
            'Critérios com sinais (">2") vão entre aspas. Todas as condições precisam ser verdadeiras na mesma linha.')]
    for r, (n, f, res, com) in enumerate(ans, start=2):
        an.cell(row=r, column=1, value=n); as_text(an.cell(row=r, column=2), f)
        c = an.cell(row=r, column=3, value=res); c.fill = HL
        if n in ('2', '4'):
            c.number_format = MONEY
        an.cell(row=r, column=4, value=com).alignment = Alignment(wrap_text=True, vertical='top')
    path = d / 'exercicios-procx-se-e-somases.xlsx'; wb.save(path)
    item(slug, 'm2', 'exercicios', 'Exercícios de PROCX, SE e SOMASES com respostas comentadas',
         'Cinco exercícios de busca e lógica com base de vendas e tabela de produtos, e respostas comentadas com a fórmula em português, o resultado esperado e a alternativa com PROCV.', path)

    # 3. Relatório de uma página (m4)
    wb = new_workbook()
    instructions(wb, 'Modelo de relatório de uma página', ['Cole a base tratada na aba Base (mesmas colunas). O quadro e os gráficos da aba Relatório se atualizam.',
                                                          'Escolha o mês em C3 da aba Relatório.'])
    base = wb.create_sheet('Base')
    sheet_header(base, 1, ['Data', 'Vendedor', 'Região', 'Código', 'Produto', 'Quantidade', 'Valor'], [12, 16, 12, 10, 22, 12, 14])
    names = {c: n for c, n, _ in products}
    rows = []
    for _ in range(120):
        s = rnd.choice(sellers); c, n, pr = rnd.choice(products); q = rnd.randint(1, 5)
        rows.append((date(2026, rnd.randint(1, 3), rnd.randint(1, 28)), s, regions[s], c, n, q, round(q * pr, 2)))
    rows.sort()
    for r, row in enumerate(rows, start=2):
        for col, v in enumerate(row, start=1):
            cell = base.cell(row=r, column=col, value=v)
            cell.number_format = DATE if col == 1 else MONEY if col == 7 else 'General'
    rp = wb.create_sheet('Relatório')
    sheet_title(rp, 'Relatório de vendas do mês')
    rp['B3'] = 'Mês'; rp['C3'] = date(2026, 3, 1); rp['C3'].number_format = 'MM/YYYY'
    crit = "Base!$A:$A,\">=\"&$C$3,Base!$A:$A,\"<\"&EDATE($C$3,1)"
    kpis = [('Faturamento', f'=SUMIFS(Base!$G:$G,{crit})', MONEY), ('Pedidos', f'=COUNTIFS({crit})', '0'),
            ('Ticket médio', '=IF(C6=0,"",C5/C6)', MONEY), ('Itens vendidos', f'=SUMIFS(Base!$F:$F,{crit})', '0')]
    for i, (k, f, fmt) in enumerate(kpis, start=5):
        rp.cell(row=i, column=2, value=k).font = Font(name=FONT, bold=True)
        c = rp.cell(row=i, column=3, value=f); c.number_format = fmt; c.fill = HL
    sheet_header(rp, 11, ['', 'Vendedor', 'Faturamento'], [4, 18, 16])
    for i, s in enumerate(sellers, start=12):
        rp.cell(row=i, column=2, value=s)
        c = rp.cell(row=i, column=3, value=f'=SUMIFS(Base!$G:$G,Base!$B:$B,B{i},{crit})'); c.number_format = MONEY; c.fill = HL
    sheet_header(rp, 18, ['', 'Produto', 'Faturamento'])
    for i, (c_, n, _) in enumerate(products, start=19):
        rp.cell(row=i, column=2, value=n)
        c = rp.cell(row=i, column=3, value=f'=SUMIFS(Base!$G:$G,Base!$E:$E,B{i},{crit})'); c.number_format = MONEY; c.fill = HL
    rp.conditional_formatting.add('C19:C23', DataBarRule(start_type='min', end_type='max', color=ACCENT))
    b1 = BarChart(); b1.title = 'Faturamento por vendedor'; b1.height = 7; b1.width = 14; b1.legend = None
    b1.add_data(Reference(rp, min_col=3, min_row=11, max_row=15), titles_from_data=True); b1.set_categories(Reference(rp, min_col=2, min_row=12, max_row=15))
    rp.add_chart(b1, 'E3')
    pc = PieChart(); pc.title = 'Participação por produto'; pc.height = 7; pc.width = 14
    pc.add_data(Reference(rp, min_col=3, min_row=18, max_row=23), titles_from_data=True); pc.set_categories(Reference(rp, min_col=2, min_row=19, max_row=23))
    rp.add_chart(pc, 'E18')
    path = d / 'modelo-de-relatorio-de-uma-pagina.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Modelo de relatório de uma página',
         'Relatório mensal com faturamento, pedidos, ticket médio e itens vendidos, quadros por vendedor e produto com SOMASES e dois gráficos, alimentado pela base tratada.', path)

    # 4. Checklist (m5) — PDF
    doc = document('Checklist do relatório gerencial', 'Antes de enviar o relatório para a liderança', course)
    checklist(doc, ['A pergunta de negócio está escrita no topo do relatório.', 'Os números batem com a base (conferi um total à mão).',
                    'O período e a data de atualização estão visíveis.', 'Cada gráfico responde a uma pergunta e tem título que diz a conclusão.',
                    'Não há mais de 3 cores principais, e a cor destaca o que importa.', 'Indicadores têm comparação (mês anterior, meta ou ano anterior).',
                    'Tabelas dinâmicas foram atualizadas depois da última carga de dados.', 'Dados pessoais de clientes não aparecem no relatório.',
                    'O relatório cabe em uma página ou uma tela.', 'Há uma recomendação ou próximo passo no final.'])
    tmp = d / 'checklist-do-relatorio-gerencial.docx'; doc.save(tmp)
    item(slug, 'm5', 'checklist', 'Checklist do relatório gerencial',
         'Dez verificações antes de enviar um relatório: pergunta de negócio, conferência dos números, período, gráficos com conclusão, comparação, atualização e privacidade.', tmp, pdf=True)

    # 5. Prompts de análise (m3)
    doc = document('Prompts para analisar dados com IA', 'Sem expor dados sensíveis: use a estrutura da base, não os dados dos clientes', course)
    box(doc, 'Antes de tudo:', 'não cole dados pessoais de clientes ou informações sigilosas. Descreva as colunas e use amostras com nomes fictícios.')
    prompts = [('Entender a base', 'Tenho uma base de vendas com as colunas [Data, Vendedor, Região, Produto, Quantidade, Valor], de [período]. Que perguntas de negócio ela responde? Liste 8, da mais simples à mais estratégica.'),
               ('Escolher a análise', 'Quero saber [pergunta]. Que tabela dinâmica devo montar (linhas, colunas, valores e filtros) e qual gráfico mostra melhor o resultado?'),
               ('Fórmula sob medida', 'No Excel em português, com os dados em A2:G500 e as colunas [liste], escreva a fórmula para [objetivo]. Explique cada argumento e como conferir.'),
               ('Interpretar um resultado', 'Estes são os totais por região: [cole os totais]. Escreva 3 conclusões objetivas e 2 perguntas que precisam de mais dados antes de decidir.'),
               ('Revisar o relatório', 'Revise o texto do meu relatório para a liderança: conclusão primeiro, números com contexto, até 120 palavras. Texto: [cole].')]
    for name, t in prompts:
        h(doc, name, 2)
        box(doc, 'Prompt:', t)
    path = d / 'prompts-para-analisar-dados-com-ia.docx'; doc.save(path)
    item(slug, 'm3', 'prompts', 'Prompts para analisar dados com IA',
         'Cinco prompts para entender uma base, escolher a tabela dinâmica e o gráfico, pedir fórmulas sob medida, interpretar resultados e revisar o relatório sem expor dados sensíveis.', path)


def avancado(out, item):
    slug, course = 'excel-avancado', 'Excel Avançado'
    d = out / slug
    rnd = random.Random(11)

    # 1. Dashboard (m4)
    wb = new_workbook()
    instructions(wb, 'Modelo de dashboard de vendas', [
        'Aba Dados: 12 meses de vendas por canal. Substitua pelos seus dados mantendo as colunas.',
        'Aba Dashboard: indicadores, comparação com a meta e gráficos. Escolha o mês em C3.',
        'No curso, o mesmo painel é montado com Power Query e Modelo de Dados; este modelo mostra a lógica com fórmulas.'])
    ws = wb.create_sheet('Dados')
    sheet_header(ws, 1, ['Mês', 'Canal', 'Pedidos', 'Faturamento', 'Meta'], [12, 14, 10, 16, 16])
    r = 2
    for m in range(1, 13):
        for canal, base in (('Loja', 220000), ('Site', 160000), ('Parceiros', 90000)):
            ws.cell(row=r, column=1, value=date(2026, m, 1)).number_format = 'MM/YYYY'
            ws.cell(row=r, column=2, value=canal)
            fat = round(base * rnd.uniform(0.85, 1.2), 2)
            ws.cell(row=r, column=3, value=int(fat / rnd.uniform(280, 360)))
            ws.cell(row=r, column=4, value=fat).number_format = MONEY
            ws.cell(row=r, column=5, value=base).number_format = MONEY
            r += 1
    _table(ws, f'A1:E{r - 1}', 'Vendas')
    db = wb.create_sheet('Dashboard')
    sheet_title(db, 'Painel de vendas')
    db['B3'] = 'Mês'; db['C3'] = date(2026, 6, 1); db['C3'].number_format = 'MM/YYYY'
    kp = [('Faturamento do mês', '=SUMIFS(Dados!$D:$D,Dados!$A:$A,$C$3)', MONEY), ('Meta do mês', '=SUMIFS(Dados!$E:$E,Dados!$A:$A,$C$3)', MONEY),
          ('Atingimento da meta', '=IF(C6=0,"",C5/C6)', '0%'), ('Pedidos', '=SUMIFS(Dados!$C:$C,Dados!$A:$A,$C$3)', '#,##0'),
          ('Ticket médio', '=IF(C8=0,"",C5/C8)', MONEY), ('Faturamento do mês anterior', '=SUMIFS(Dados!$D:$D,Dados!$A:$A,EDATE($C$3,-1))', MONEY),
          ('Variação sobre o mês anterior', '=IF(C10=0,"",C5/C10-1)', '+0%;-0%;0%'), ('Acumulado no ano', '=SUMIFS(Dados!$D:$D,Dados!$A:$A,">="&DATE(YEAR($C$3),1,1),Dados!$A:$A,"<="&$C$3)', MONEY)]
    for i, (k, f, fmt) in enumerate(kp, start=5):
        db.cell(row=i, column=2, value=k).font = Font(name=FONT, bold=True)
        c = db.cell(row=i, column=3, value=f); c.number_format = fmt; c.fill = HL
    db.column_dimensions['B'].width = 30; db.column_dimensions['C'].width = 18
    db.conditional_formatting.add('C7', CellIsRule(operator='lessThan', formula=['1'], fill=PatternFill('solid', fgColor='FFC7B3')))
    sheet_header(db, 15, ['', 'Mês', 'Faturamento', 'Meta'])
    for i in range(12):
        rr = 16 + i
        db.cell(row=rr, column=2, value=date(2026, i + 1, 1)).number_format = 'MM/YYYY'
        a = db.cell(row=rr, column=3, value=f'=SUMIFS(Dados!$D:$D,Dados!$A:$A,B{rr})'); a.number_format = MONEY
        b = db.cell(row=rr, column=4, value=f'=SUMIFS(Dados!$E:$E,Dados!$A:$A,B{rr})'); b.number_format = MONEY
    db.column_dimensions['D'].width = 16
    lc = LineChart(); lc.title = 'Faturamento × meta (ano)'; lc.height = 8; lc.width = 18
    lc.add_data(Reference(db, min_col=3, min_row=15, max_col=4, max_row=27), titles_from_data=True); lc.set_categories(Reference(db, min_col=2, min_row=16, max_row=27))
    db.add_chart(lc, 'F3')
    sheet_header(db, 30, ['', 'Canal', 'Faturamento no mês'])
    for i, canal in enumerate(('Loja', 'Site', 'Parceiros'), start=31):
        db.cell(row=i, column=2, value=canal)
        c = db.cell(row=i, column=3, value=f'=SUMIFS(Dados!$D:$D,Dados!$B:$B,B{i},Dados!$A:$A,$C$3)'); c.number_format = MONEY; c.fill = HL
    bc = BarChart(); bc.title = 'Faturamento por canal no mês'; bc.height = 7; bc.width = 14; bc.legend = None
    bc.add_data(Reference(db, min_col=3, min_row=30, max_row=33), titles_from_data=True); bc.set_categories(Reference(db, min_col=2, min_row=31, max_row=33))
    db.add_chart(bc, 'F20')
    path = d / 'modelo-de-dashboard-de-vendas.xlsx'; wb.save(path)
    item(slug, 'm4', 'planilha', 'Modelo de dashboard de vendas',
         'Painel com faturamento, meta, atingimento, pedidos, ticket médio, variação mensal e acumulado, com gráficos de tendência e por canal e seleção do mês. Apoio aos módulos 5 e 6.', path)

    # 2. Documentação do modelo de dados (m2)
    wb = new_workbook()
    instructions(wb, 'Documentação do modelo de dados', [
        'Registre tabelas, colunas, relações e medidas do seu modelo. Quem herdar o painel vai agradecer.',
        'Os exemplos mostram um modelo de vendas em estrela (fato Vendas; dimensões Calendário, Produto e Cliente).'])
    t = wb.create_sheet('Tabelas')
    sheet_header(t, 1, ['Tabela', 'Tipo', 'Origem', 'Atualização', 'Linhas aproximadas', 'Responsável'], [16, 12, 30, 16, 16, 18])
    body_rows(t, 2, [('Vendas', 'Fato', 'Consulta Power Query “Vendas consolidadas”', 'Diária', 120000, 'Analista de BI'),
                     ('Calendário', 'Dimensão', 'Criada no Power Query', 'Anual', 1096, 'Analista de BI'),
                     ('Produto', 'Dimensão', 'Cadastro de produtos (ERP)', 'Semanal', 450, 'Compras'),
                     ('Cliente', 'Dimensão', 'Cadastro de clientes, sem dados pessoais', 'Semanal', 8000, 'Comercial')])
    rl = wb.create_sheet('Relações')
    sheet_header(rl, 1, ['De (tabela[coluna])', 'Para (tabela[coluna])', 'Cardinalidade', 'Direção do filtro'], [28, 28, 16, 18])
    body_rows(rl, 2, [('Vendas[Data]', 'Calendário[Data]', 'Muitos para um', 'Única'), ('Vendas[CódigoProduto]', 'Produto[Código]', 'Muitos para um', 'Única'),
                      ('Vendas[CódigoCliente]', 'Cliente[Código]', 'Muitos para um', 'Única')])
    me = wb.create_sheet('Medidas')
    sheet_header(me, 1, ['Medida', 'Fórmula (DAX)', 'O que calcula', 'Formato'], [22, 60, 40, 12])
    body_rows(me, 2, [('Faturamento', 'Faturamento := SUM(Vendas[Valor])', 'Soma do valor vendido', 'R$'),
                      ('Pedidos', 'Pedidos := DISTINCTCOUNT(Vendas[Pedido])', 'Pedidos distintos', 'Número'),
                      ('Ticket médio', 'Ticket médio := DIVIDE([Faturamento], [Pedidos])', 'Faturamento por pedido (sem erro se zero)', 'R$'),
                      ('Faturamento ano anterior', 'Fat. ano anterior := CALCULATE([Faturamento], SAMEPERIODLASTYEAR(Calendário[Data]))', 'Mesmo período do ano anterior', 'R$'),
                      ('Variação anual', 'Variação anual := DIVIDE([Faturamento] - [Fat. ano anterior], [Fat. ano anterior])', 'Crescimento sobre o ano anterior', '%')])
    path = d / 'documentacao-do-modelo-de-dados.xlsx'; wb.save(path)
    item(slug, 'm2', 'modelo', 'Documentação do modelo de dados',
         'Modelo para documentar tabelas (origem, atualização, responsável), relações (cardinalidade e direção do filtro) e medidas DAX com exemplos de um modelo de vendas em estrela.', path)

    # 3. Macros comentadas (m3)
    doc = document('Macros VBA comentadas para tarefas comuns', 'Copie, entenda e adapte. Teste sempre numa cópia do arquivo', course)
    box(doc, 'Segurança:', 'salve como .xlsm, mantenha uma cópia antes de rodar e só habilite macros de arquivos que você conhece. Macros não podem ser desfeitas com Ctrl + Z.')
    macros = [('Limpar espaços de uma coluna', '''Sub LimparEspacos()
    ' Remove espaços extras da coluna selecionada (equivale a ARRUMAR)
    Dim celula As Range
    For Each celula In Selection.Cells
        If Not IsEmpty(celula.Value) And Not IsNumeric(celula.Value) Then
            celula.Value = Application.WorksheetFunction.Trim(celula.Value)
        End If
    Next celula
End Sub'''),
              ('Atualizar todas as consultas e tabelas dinâmicas', '''Sub AtualizarTudo()
    ' Atualiza Power Query, conexões e tabelas dinâmicas e registra o horário
    ThisWorkbook.RefreshAll
    Application.CalculateUntilAsyncQueriesDone
    ThisWorkbook.Worksheets("Dashboard").Range("C2").Value = "Atualizado em " & Format(Now, "dd/mm/yyyy hh:nn")
End Sub'''),
              ('Exportar o painel em PDF', '''Sub ExportarPainelPDF()
    ' Salva a aba Dashboard em PDF na mesma pasta do arquivo
    Dim caminho As String
    caminho = ThisWorkbook.Path & Application.PathSeparator & "painel-" & Format(Date, "yyyy-mm-dd") & ".pdf"
    ThisWorkbook.Worksheets("Dashboard").ExportAsFixedFormat Type:=xlTypePDF, Filename:=caminho, Quality:=xlQualityStandard
    MsgBox "PDF salvo em: " & caminho
End Sub'''),
              ('Criar uma aba por vendedor', '''Sub AbaPorVendedor()
    ' Copia as linhas de cada vendedor para uma aba própria (coluna B = Vendedor)
    Dim dados As Worksheet, nova As Worksheet, nome As Variant, nomes As Object
    Set dados = ThisWorkbook.Worksheets("Base")
    Set nomes = CreateObject("Scripting.Dictionary")
    Dim i As Long
    For i = 2 To dados.Cells(dados.Rows.Count, 2).End(xlUp).Row
        nomes(dados.Cells(i, 2).Value) = True
    Next i
    For Each nome In nomes.Keys
        Set nova = ThisWorkbook.Worksheets.Add(After:=ThisWorkbook.Sheets(ThisWorkbook.Sheets.Count))
        nova.Name = Left(nome, 31)
        dados.Range("A1").CurrentRegion.AutoFilter Field:=2, Criteria1:=nome
        dados.Range("A1").CurrentRegion.SpecialCells(xlCellTypeVisible).Copy nova.Range("A1")
        dados.AutoFilterMode = False
    Next nome
End Sub''')]
    for name, src in macros:
        h(doc, name, 2)
        code(doc, src)
    h(doc, 'Como adaptar')
    numbered(doc, ['Abra o editor com Alt + F11 e insira um módulo (Inserir > Módulo).', 'Cole a macro e ajuste nomes de abas, colunas e células.',
                   'Rode com F5 numa cópia do arquivo e confira o resultado.', 'Associe a macro a um botão (Desenvolvedor > Inserir > Botão).'])
    path = d / 'macros-vba-comentadas.docx'; doc.save(path)
    item(slug, 'm3', 'guia', 'Macros VBA comentadas para tarefas comuns',
         'Quatro macros comentadas (limpar espaços, atualizar consultas e tabelas dinâmicas, exportar o painel em PDF e criar uma aba por vendedor) com orientações de segurança e adaptação.', path)

    # 4. Exercícios Power Query (m1)
    doc = document('Exercícios de Power Query com respostas comentadas', 'Use os arquivos de vendas de janeiro a março do módulo 2', course)
    exs = ['Combine os três arquivos de vendas mensais numa única consulta que se atualize quando um arquivo novo for colocado na pasta.',
           'Na consulta combinada, crie a coluna Mês a partir da data e mude os tipos de dados corretos de cada coluna.',
           'Retire as linhas com valor zero ou vazio e registre quantas linhas foram retiradas.',
           'Mescle a consulta com a tabela de produtos para trazer a categoria de cada venda.',
           'Agrupe por categoria e mês, somando o faturamento, e carregue o resultado como tabela.']
    for i, e in enumerate(exs, start=1):
        h(doc, f'Exercício {i}', 2)
        p(doc, e)
        lines_to_fill(doc, 3)
    doc.add_page_break()
    h(doc, 'Respostas comentadas')
    ans = [('Dados > Obter Dados > De Arquivo > Da Pasta. Escolha a pasta, clique em Combinar e Transformar e confirme o arquivo de exemplo.',
            'Conectar à pasta (e não a cada arquivo) é o que permite a atualização automática: arquivos novos entram ao clicar em Atualizar.'),
           ('Adicionar Coluna > Data > Mês > Início do Mês (ou Nome do Mês). Depois, defina os tipos: Data, Texto, Número Inteiro e Número Decimal Fixo.',
            'Tipos corretos evitam somas erradas e permitem filtros de data. Defina-os depois de combinar, e não em cada arquivo.'),
           ('Filtre a coluna Valor desmarcando nulo e use “Diferente de 0”. Para contar, compare as linhas antes e depois em Exibir > Perfil da Coluna.',
            'Registrar o que foi retirado ajuda a explicar diferenças entre o relatório e o sistema de origem.'),
           ('Página Inicial > Mesclar Consultas: escolha a tabela de produtos, ligue os códigos, tipo “Externa esquerda”, e expanda só a coluna Categoria.',
            'Externa esquerda mantém todas as vendas mesmo sem produto cadastrado: vendas sem categoria aparecem como nulas e podem ser investigadas.'),
           ('Página Inicial > Agrupar por: Avançado, colunas Categoria e Mês, operação Soma de Valor. Fechar e Carregar Para > Tabela.',
            'Agrupar no Power Query reduz o volume carregado. Para análises flexíveis, prefira carregar no Modelo de Dados e usar medidas.')]
    for i, (a, why) in enumerate(ans, start=1):
        h(doc, f'Exercício {i}', 2)
        box(doc, 'Passos:', a)
        p(doc, why, 'Comentário: ')
    path = d / 'exercicios-de-power-query.docx'; doc.save(path)
    item(slug, 'm1', 'exercicios', 'Exercícios de Power Query com respostas comentadas',
         'Cinco exercícios com os arquivos de vendas do curso (combinar pasta, tipos, filtros, mesclagem e agrupamento), com passos e comentários.', path)

    # 5. Checklist (m5) — PDF
    doc = document('Checklist do painel de ponta a ponta', 'Do dado bruto à apresentação', course)
    h(doc, 'Dados')
    checklist(doc, ['As consultas do Power Query estão nomeadas e documentadas.', 'Os tipos de dados foram definidos no fim das transformações.',
                    'A origem dos dados está numa pasta ou conexão estável.', 'A atualização completa funciona com um clique.'])
    h(doc, 'Modelo')
    checklist(doc, ['Relações em estrela, com dimensões e uma tabela fato.', 'Tabela de calendário marcada como tabela de datas.',
                    'Medidas no lugar de colunas calculadas quando possível.', 'Documentação do modelo atualizada.'])
    h(doc, 'Painel')
    checklist(doc, ['Indicadores principais no topo, com comparação.', 'Segmentações de dados ligadas a todos os gráficos certos.',
                    'Cores e formatos consistentes.', 'Teste com outro mês: os números continuam corretos.', 'Versão em PDF para quem não usa Excel.'])
    tmp = d / 'checklist-do-painel-de-ponta-a-ponta.docx'; doc.save(tmp)
    item(slug, 'm5', 'checklist', 'Checklist do painel de ponta a ponta',
         'Verificações de dados, modelo e painel: consultas documentadas, tipos, atualização com um clique, modelo em estrela, calendário, medidas, comparação e teste com outro mês.', tmp, pdf=True)
