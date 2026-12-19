#!/usr/bin/env python3
"""Arquivos de prática de uma videoaula, gerados a partir do roteiro (campos "pasta" e "atividade"):
o XLSX com as mesmas planilhas, células e fórmulas mostradas no vídeo, a cópia resolvida (com a planilha Respostas),
um CSV complementar da primeira planilha, a atividade e o gabarito comentado.

Uso: pratica.py <aula.json> <pasta-de-saída>
As fórmulas são gravadas e recalculadas pelo LibreOffice (quando instalado), para o arquivo abrir já com os valores
em qualquer leitor de planilhas; no Excel em português, os nomes das funções aparecem como SOMA, MÁXIMO e CONT.VALORES."""
import csv, datetime, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

lesson_path, out = Path(sys.argv[1]), Path(sys.argv[2])
lesson = json.loads(lesson_path.read_text(encoding='utf-8'))
book, activity = lesson['pasta'], lesson['atividade']
out.mkdir(parents=True, exist_ok=True)
EN = {'SOMA': 'SUM', 'MÁXIMO': 'MAX', 'CONT.VALORES': 'COUNTA'}   # no arquivo, as funções ficam com o nome interno
MONEY, DATE = '"R$" #,##0.00', 'dd/mm/yyyy'
HEAD = dict(font=Font(bold=True, color='0F5B52'), fill=PatternFill('solid', start_color='E4F5F1'), alignment=Alignment(vertical='center'))
THIN = Side(style='thin', color='D5E2EA')


def internal(formula):
    return re.sub('|'.join(re.escape(k) for k in EN), lambda m: EN[m.group(0)], formula)


def header(ws, widths):
    for cell in ws[1]:
        cell.font, cell.fill, cell.alignment = HEAD['font'], HEAD['fill'], HEAD['alignment']
        cell.border = Border(bottom=THIN)
    for i, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = width
    ws.row_dimensions[1].height = 20
    ws.freeze_panes = None


def build(solved):
    wb = Workbook()
    ws = wb.active; ws.title = 'Vendas'
    for r, line in enumerate(book['planilhas']['Vendas'], 1):
        for c, value in enumerate(line, 1):
            if r > 1 and c == 4:
                value = f'=B{r}*C{r}'
            elif r > 1 and c == 6:
                value = datetime.datetime.strptime(value, '%d/%m/%Y').date()
            cell = ws.cell(row=r, column=c, value=value)
            if r > 1 and c in (3, 4):
                cell.number_format = MONEY
            if r > 1 and c == 6:
                cell.number_format = DATE
    header(ws, [26, 13, 13, 15, 13, 13])
    ws = wb.create_sheet('Clientes')
    for line in book['planilhas']['Clientes']:
        ws.append(line)
    header(ws, [24, 14, 15, 11, 12])
    ws = wb.create_sheet('Resumo')
    for r, line in enumerate(book['planilhas']['Resumo'], 1):
        ws.cell(row=r, column=1, value=line[0])
        key = 'B' + str(r)
        if r == 1:
            ws.cell(row=1, column=2, value=line[1])
        elif key in book['formulas']['Resumo']:
            formula, kind = book['formulas']['Resumo'][key]
            cell = ws.cell(row=r, column=2, value=internal(formula))
            cell.number_format = MONEY if kind == 'm' else '0'
    header(ws, [24, 16])
    if solved:
        ws = wb.create_sheet('Respostas')
        ws.append(['Tarefa', 'O que fazer', 'Resposta', 'Por quê'])
        for i, task in enumerate(activity['tarefas'], 1):
            ws.append([i, task['faca'], task['resposta'], task['porque']])
        header(ws, [8, 58, 58, 58])
        for row in ws.iter_rows(min_row=2):
            for cell in row:
                cell.alignment = Alignment(wrap_text=True, vertical='top')
    wb.properties.title = 'Controle de vendas' + (' (cópia resolvida)' if solved else '')
    wb.properties.creator = 'NeXo Cursos'
    return wb


def recalculate(path):
    """Grava os valores calculados no arquivo (o openpyxl guarda só as fórmulas)."""
    office = shutil.which('soffice') or shutil.which('libreoffice')
    if not office:
        return False
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([office, '--headless', '--norestore', '-env:UserInstallation=file://' + tmp + '/perfil', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', tmp, str(path)],
                       check=True, capture_output=True, timeout=180)
        shutil.copyfile(Path(tmp) / path.name, path)
    return True


base = activity['arquivo'].removesuffix('.xlsx')
files = {}
for solved in (False, True):
    path = out / (base + ('-resolvido' if solved else '') + '.xlsx')
    build(solved).save(path)
    files[path.name] = recalculate(path)

# Conferência: as três planilhas, as fórmulas e os valores calculados batem com o roteiro.
check = load_workbook(out / (base + '.xlsx'))
assert check.sheetnames == ['Vendas', 'Clientes', 'Resumo'], check.sheetnames
solved_book = load_workbook(out / (base + '-resolvido.xlsx'))
assert solved_book.sheetnames == ['Vendas', 'Clientes', 'Resumo', 'Respostas'], solved_book.sheetnames
sales = book['planilhas']['Vendas'][1:]
assert all(check['Vendas'][f'D{r}'].value == f'=B{r}*C{r}' for r in range(2, len(sales) + 2))
expected = {'B2': sum(l[1] * l[2] for l in sales), 'B3': sum(l[1] for l in sales), 'B4': max(l[1] * l[2] for l in sales), 'B5': len(sales), 'B6': len(book['planilhas']['Clientes']) - 1}
report = {'arquivos': {}, 'valores_esperados': expected}
if all(files.values()):
    values = load_workbook(out / (base + '.xlsx'), data_only=True)
    got = {key: values['Resumo'][key].value for key in expected}
    assert all(abs(got[k] - expected[k]) < 1e-6 for k in expected), (got, expected)
    assert all(abs(values['Vendas'][f'D{r}'].value - sales[r - 2][1] * sales[r - 2][2]) < 1e-6 for r in range(2, len(sales) + 2))
    report['valores_no_arquivo'] = got

# CSV complementar (ponto e vírgula e vírgula decimal, como o Excel em português abre).
with open(out / (base + '.csv'), 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f, delimiter=';')
    w.writerow(book['planilhas']['Vendas'][0])
    for line in sales:
        w.writerow([line[0], line[1], str(line[2]).replace('.', ','), str(round(line[1] * line[2], 2)).replace('.', ','), line[4], line[5]])

lines = [f"# Atividade · {lesson['cursoTitulo']} · Aula {lesson['numero']}: {lesson['titulo']}", '', f"**{activity['titulo']}** · tempo sugerido: {activity['tempo']}", '',
         activity['orientacao'], '', f"Arquivo: `{activity['arquivo']}` (planilhas Vendas, Clientes e Resumo).", '']
lines += [f"{i}. {t['faca']}" for i, t in enumerate(activity['tarefas'], 1)]
lines += ['', 'Confira as respostas na cópia resolvida (planilha Respostas) ou no gabarito comentado.', '', f"Referência: {lesson['referencia']}", '']
(out / 'atividade.md').write_text('\n'.join(lines), encoding='utf-8')
lines = [f"# Gabarito comentado · {lesson['cursoTitulo']} · Aula {lesson['numero']}: {lesson['titulo']}", '']
for i, t in enumerate(activity['tarefas'], 1):
    lines += [f"## Tarefa {i}", '', t['faca'], '', f"**Resposta:** {t['resposta']}", '', f"**Por quê:** {t['porque']}", '']
(out / 'gabarito.md').write_text('\n'.join(lines), encoding='utf-8')
for name in sorted(p.name for p in out.iterdir() if p.name.startswith(base)):
    report['arquivos'][name] = (out / name).stat().st_size
report['recalculado'] = all(files.values())
print(json.dumps(report, ensure_ascii=False, indent=1))
