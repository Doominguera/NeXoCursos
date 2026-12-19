"""Ferramentas de montagem dos materiais da biblioteca (prioridade 13).

Gera arquivos Office de verdade (XLSX, DOCX, PPTX) e PDFs a partir de DOCX com o LibreOffice. Identidade NeXo:
destaque #FF5E30 e cartões escuros #19191C nos cabeçalhos; fundo branco para impressão e leitura.
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor, Cm
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from pptx import Presentation
from pptx.dml.color import RGBColor as PRGB
from pptx.enum.shapes import MSO_SHAPE
from pptx.util import Emu, Pt as PPt

ACCENT = 'FF5E30'
DARK = '19191C'
INK = '0E0E10'
SOFT = 'F4F4F5'
MUTED = '6B6B73'
FONT = 'Calibri'
AUTHOR = 'NeXo Cursos'


# ---------- Planilhas ----------
def sheet_header(ws, row, columns, widths=None):
    fill = PatternFill('solid', fgColor=DARK)
    thin = Side(style='thin', color='D4D4D8')
    for i, name in enumerate(columns, start=1):
        c = ws.cell(row=row, column=i, value=name)
        c.font = Font(name=FONT, bold=True, color='FFFFFF')
        c.fill = fill
        c.alignment = Alignment(vertical='center', wrap_text=True)
        c.border = Border(bottom=Side(style='medium', color=ACCENT), left=thin, right=thin)
    ws.row_dimensions[row].height = 30
    for i, w in enumerate(widths or [], start=1):
        ws.column_dimensions[get_column_letter(i)].width = w


def sheet_title(ws, title, subtitle=None):
    ws['A1'] = title
    ws['A1'].font = Font(name=FONT, bold=True, size=16, color=INK)
    if subtitle:
        ws['A2'] = subtitle
        ws['A2'].font = Font(name=FONT, size=10, color=MUTED)
        ws['A2'].alignment = Alignment(wrap_text=False)


def body_rows(ws, start, rows, formats=None):
    thin = Side(style='thin', color='E4E4E7')
    for r, values in enumerate(rows, start=start):
        for c, v in enumerate(values, start=1):
            cell = ws.cell(row=r, column=c, value=v)
            if isinstance(v, str) and v.startswith('='):
                cell.data_type = 's'  # texto que começa com “=” (exemplo de fórmula), não uma fórmula
            cell.font = Font(name=FONT, size=11)
            cell.alignment = Alignment(vertical='top', wrap_text=True)
            cell.border = Border(bottom=thin)
            if formats and c - 1 < len(formats) and formats[c - 1]:
                cell.number_format = formats[c - 1]


def as_text(cell, value):
    """Grava um texto que começa com “=” (fórmula de exemplo) como texto."""
    cell.value = value
    cell.data_type = 's'
    return cell


def list_validation(ws, cells, options, prompt=None):
    dv = DataValidation(type='list', formula1='"' + ','.join(options) + '"', allow_blank=True, showDropDown=False)
    if prompt:
        dv.promptTitle = 'Escolha da lista'
        dv.prompt = prompt
        dv.showInputMessage = True
    dv.error = 'Escolha um valor da lista.'
    dv.errorTitle = 'Valor fora da lista'
    dv.showErrorMessage = True
    ws.add_data_validation(dv)
    dv.add(cells)


def instructions(wb, title, lines):
    ws = wb.create_sheet('Como usar', 0)
    ws['A1'] = title
    ws['A1'].font = Font(name=FONT, bold=True, size=16, color=INK)
    ws['A2'] = 'NeXo Cursos · material da biblioteca do aluno'
    ws['A2'].font = Font(name=FONT, size=10, color=ACCENT, bold=True)
    for i, line in enumerate(lines, start=4):
        ws.cell(row=i, column=1, value=line).font = Font(name=FONT, size=11)
        ws.cell(row=i, column=1).alignment = Alignment(wrap_text=True, vertical='top')
    ws.column_dimensions['A'].width = 110
    ws.sheet_view.showGridLines = False
    return ws


def new_workbook():
    wb = Workbook()
    wb.remove(wb.active)
    wb.properties.creator = AUTHOR
    wb.properties.lastModifiedBy = AUTHOR
    return wb


# ---------- Documentos ----------
def _shade(cell, color):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), color)
    tc_pr.append(shd)


def document(title, subtitle, course):
    doc = Document()
    doc.core_properties.author = AUTHOR
    doc.core_properties.title = title
    st = doc.styles['Normal']
    st.font.name = FONT
    st.font.size = Pt(11)
    st.paragraph_format.space_after = Pt(6)
    st.paragraph_format.line_spacing = 1.15
    for name, size in (('Heading 1', 16), ('Heading 2', 13), ('Heading 3', 11.5)):
        h = doc.styles[name]
        h.font.name = FONT
        h.font.size = Pt(size)
        h.font.bold = True
        h.font.color.rgb = RGBColor.from_string(INK)
    for section in doc.sections:
        section.left_margin = section.right_margin = Cm(2.2)
        section.top_margin = section.bottom_margin = Cm(2)
        footer = section.footer.paragraphs[0]
        footer.text = 'NeXo Cursos · ' + course + ' · material exclusivo para alunos matriculados'
        footer.runs[0].font.size = Pt(8.5)
        footer.runs[0].font.color.rgb = RGBColor.from_string(MUTED)
    brand = doc.add_paragraph()
    run = brand.add_run('NeXo Cursos  ·  ' + course)
    run.font.size = Pt(9)
    run.font.bold = True
    run.font.color.rgb = RGBColor.from_string(ACCENT)
    t = doc.add_paragraph()
    r = t.add_run(title)
    r.font.size = Pt(22)
    r.font.bold = True
    r.font.color.rgb = RGBColor.from_string(INK)
    if subtitle:
        s = doc.add_paragraph()
        rs = s.add_run(subtitle)
        rs.font.size = Pt(11)
        rs.font.color.rgb = RGBColor.from_string(MUTED)
    return doc


def h(doc, text, level=1):
    return doc.add_heading(text, level=level)


def p(doc, text, bold_lead=None, italic=False):
    para = doc.add_paragraph()
    if bold_lead:
        para.add_run(bold_lead).bold = True
    run = para.add_run(text)
    run.italic = italic
    return para


def bullets(doc, items, style='List Bullet'):
    for item in items:
        if isinstance(item, tuple):
            para = doc.add_paragraph(style=style)
            para.add_run(item[0]).bold = True
            para.add_run(item[1])
        else:
            doc.add_paragraph(item, style=style)


def numbered(doc, items):
    bullets(doc, items, style='List Number')


def checklist(doc, items):
    for item in items:
        para = doc.add_paragraph()
        para.paragraph_format.left_indent = Cm(0.4)
        box = para.add_run('☐  ')
        box.font.size = Pt(13)
        box.font.color.rgb = RGBColor.from_string(ACCENT)
        if isinstance(item, tuple):
            para.add_run(item[0]).bold = True
            para.add_run(item[1])
        else:
            para.add_run(item)


def table(doc, columns, rows, widths=None):
    tbl = doc.add_table(rows=1, cols=len(columns))
    tbl.style = 'Table Grid'
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, name in enumerate(columns):
        cell = tbl.rows[0].cells[i]
        cell.text = ''
        run = cell.paragraphs[0].add_run(name)
        run.bold = True
        run.font.color.rgb = RGBColor.from_string('FFFFFF')
        _shade(cell, DARK)
    for values in rows:
        cells = tbl.add_row().cells
        for i, v in enumerate(values):
            cells[i].text = str(v)
    if widths:
        for row in tbl.rows:
            for i, w in enumerate(widths):
                row.cells[i].width = Cm(w)
    doc.add_paragraph()
    return tbl


def box(doc, label, text):
    """Quadro de destaque (uma célula sombreada) para dicas, exemplos e respostas comentadas."""
    tbl = doc.add_table(rows=1, cols=1)
    tbl.style = 'Table Grid'
    cell = tbl.rows[0].cells[0]
    _shade(cell, SOFT)
    cell.text = ''
    para = cell.paragraphs[0]
    lead = para.add_run(label + '  ')
    lead.bold = True
    lead.font.color.rgb = RGBColor.from_string(ACCENT)
    for i, chunk in enumerate(text if isinstance(text, list) else [text]):
        if i == 0:
            para.add_run(chunk)
        else:
            cell.add_paragraph(chunk)
    doc.add_paragraph()


def code(doc, text):
    for line in text.strip('\n').split('\n'):
        para = doc.add_paragraph()
        para.paragraph_format.space_after = Pt(0)
        para.paragraph_format.left_indent = Cm(0.5)
        run = para.add_run(line if line else ' ')
        run.font.name = 'Consolas'
        run.font.size = Pt(9.5)
    doc.add_paragraph()


def lines_to_fill(doc, n=3):
    for _ in range(n):
        para = doc.add_paragraph('_' * 86)
        para.runs[0].font.color.rgb = RGBColor.from_string('B4B4BB')


# ---------- Apresentações ----------
W, H = Emu(12192000), Emu(6858000)  # 16:9


def presentation():
    prs = Presentation()
    prs.slide_width, prs.slide_height = W, H
    prs.core_properties.author = AUTHOR
    return prs


def _bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = PRGB.from_string(color)


def _text(slide, x, y, w, hgt, text, size, color='FFFFFF', bold=False, font=FONT):
    tb = slide.shapes.add_textbox(Emu(x), Emu(y), Emu(w), Emu(hgt))
    tf = tb.text_frame
    tf.word_wrap = True
    lines = text if isinstance(text, list) else [text]
    for i, line in enumerate(lines):
        para = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        run = para.add_run()
        run.text = line
        run.font.size = PPt(size)
        run.font.bold = bold
        run.font.name = font
        run.font.color.rgb = PRGB.from_string(color)
        para.space_after = PPt(8)
    return tb


def slide_title(prs, kicker, title, subtitle):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _bg(s, INK)
    bar = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Emu(700000), Emu(1900000), Emu(900000), Emu(70000))
    bar.fill.solid(); bar.fill.fore_color.rgb = PRGB.from_string(ACCENT); bar.line.fill.background()
    _text(s, 700000, 1300000, 9000000, 500000, kicker.upper(), 14, ACCENT, True)
    _text(s, 700000, 2100000, 10500000, 1800000, title, 40, 'FFFFFF', True)
    _text(s, 700000, 4000000, 10000000, 1200000, subtitle, 18, 'D4D4D8')
    return s


def slide_points(prs, kicker, title, points, note=None):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _bg(s, 'FFFFFF')
    band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, Emu(1250000))
    band.fill.solid(); band.fill.fore_color.rgb = PRGB.from_string(DARK); band.line.fill.background()
    _text(s, 700000, 230000, 9000000, 400000, kicker.upper(), 12, ACCENT, True)
    _text(s, 700000, 560000, 10800000, 600000, title, 26, 'FFFFFF', True)
    _text(s, 700000, 1600000, 10800000, 4200000, ['•  ' + x for x in points], 18, INK)
    if note:
        _text(s, 700000, 6050000, 10800000, 500000, note, 11, MUTED)
    return s


def slide_columns(prs, kicker, title, columns):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    _bg(s, 'FFFFFF')
    band = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, W, Emu(1250000))
    band.fill.solid(); band.fill.fore_color.rgb = PRGB.from_string(DARK); band.line.fill.background()
    _text(s, 700000, 230000, 9000000, 400000, kicker.upper(), 12, ACCENT, True)
    _text(s, 700000, 560000, 10800000, 600000, title, 26, 'FFFFFF', True)
    n = len(columns)
    gap, left = 300000, 700000
    width = (12192000 - 2 * left - gap * (n - 1)) // n
    for i, (head, lines) in enumerate(columns):
        x = left + i * (width + gap)
        card = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Emu(x), Emu(1600000), Emu(width), Emu(4300000))
        card.fill.solid(); card.fill.fore_color.rgb = PRGB.from_string(SOFT); card.line.color.rgb = PRGB.from_string('E4E4E7')
        card.adjustments[0] = 0.06
        _text(s, x + 180000, 1750000, width - 360000, 600000, head, 18, ACCENT, True)
        _text(s, x + 180000, 2400000, width - 360000, 3400000, lines, 14, INK)
    return s


# ---------- PDF ----------
def to_pdf(docx_path: Path, out_dir: Path) -> Path:
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(out_dir), str(docx_path)],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
    pdf = out_dir / (docx_path.stem + '.pdf')
    if not pdf.exists() or pdf.stat().st_size < 1000:
        raise RuntimeError('PDF não gerado: ' + str(docx_path))
    return pdf
