# -*- coding: utf-8 -*-
"""Genera el DOCX consolidado con los entregables pedidos por el equipo."""
from pathlib import Path
import re

import markdown
from bs4 import BeautifulSoup, NavigableString, Tag
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

DATA = Path(__file__).resolve().parent.parent / "data-room"
OUT = DATA / "Entregables-Informe-Futgool.docx"

DOCS = [
    ("Requerimientos del software", "06-requerimientos/02-requerimientos.md"),
    ("Historias de usuario", "06-requerimientos/03-historias-usuario.md"),
    ("Validación del cliente y cambios ejecutados", "06-requerimientos/04-validacion-cambios.md"),
    ("Manual de usuario", "10-entrega-cierre/manual-usuario.md"),
    ("Documentación técnica del software", "10-entrega-cierre/documentacion-tecnica.md"),
    ("Instrucciones de instalación y ejecución", "10-entrega-cierre/instalacion-ejecucion.md"),
]

GREEN_DARK = RGBColor(0x14, 0x53, 0x2D)
GREEN = RGBColor(0x16, 0x65, 0x34)
GRAY = RGBColor(0x6B, 0x72, 0x80)
DARK = RGBColor(0x1F, 0x29, 0x37)
CODE_RED = RGBColor(0x7C, 0x2D, 0x12)

md = markdown.Markdown(
    extensions=["tables", "fenced_code", "sane_lists"],
    output_format="html5",
)


def set_cell_shading(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def add_border(paragraph, edge="bottom", color="14532D", size=18, space=4):
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = pPr.find(qn("w:pBdr"))
    if pBdr is None:
        pBdr = OxmlElement("w:pBdr")
        pPr.append(pBdr)
    el = OxmlElement(f"w:{edge}")
    el.set(qn("w:val"), "single")
    el.set(qn("w:sz"), str(size))
    el.set(qn("w:space"), str(space))
    el.set(qn("w:color"), color)
    pBdr.append(el)


def shade(paragraph, fill):
    pPr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    pPr.append(shd)


def row_cant_split(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))


def repeat_header(row):
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))


def remove_borders(table):
    tblPr = table._tbl.tblPr
    borders = OxmlElement("w:tblBorders")
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "nil")
        borders.append(el)
    tblPr.append(borders)


def add_field(paragraph, instruction, placeholder="1"):
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f" {instruction} "
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    txt = OxmlElement("w:t")
    txt.text = placeholder
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for el in (begin, instr, sep, txt, end):
        run._r.append(el)


def configure(doc):
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(10.5)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.15
    normal.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY

    specs = {1: (20, GREEN_DARK, 0, 12), 2: (14.5, GREEN, 16, 7), 3: (12.5, DARK, 13, 5)}
    for level, (size, color, before, after) in specs.items():
        style = doc.styles[f"Heading {level}"]
        style.font.name = "Calibri"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = color
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True


def inline(paragraph, node, bold=False, italic=False, code=False):
    if isinstance(node, NavigableString):
        text = str(node)
        if not code:
            text = re.sub(r"\s+", " ", text)
        if not text:
            return
        run = paragraph.add_run(text)
        run.bold = True if bold else None
        run.italic = True if italic else None
        if code:
            run.font.name = "Consolas"
            run.font.size = Pt(8.8)
            run.font.color.rgb = CODE_RED
        return
    if not isinstance(node, Tag):
        return
    name = node.name
    if name in ("strong", "b"):
        for child in node.children:
            inline(paragraph, child, True, italic, code)
    elif name in ("em", "i"):
        for child in node.children:
            inline(paragraph, child, bold, True, code)
    elif name == "code":
        for child in node.children:
            inline(paragraph, child, bold, italic, True)
    elif name == "br":
        paragraph.add_run().add_break()
    elif name == "a":
        for child in node.children:
            inline(paragraph, child, bold, italic, code)
    else:
        for child in node.children:
            inline(paragraph, child, bold, italic, code)


def render_list(el, doc, level=0):
    ordered = el.name == "ol"
    for idx, li in enumerate(el.find_all("li", recursive=False), start=1):
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.left_indent = Cm(0.6 + level * 0.6)
        pf.first_line_indent = Cm(-0.4)
        pf.space_after = Pt(2)
        pf.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = p.add_run(f"{idx}. " if ordered else "• ")
        run.font.color.rgb = GREEN
        for child in li.children:
            if isinstance(child, Tag) and child.name in ("ul", "ol"):
                continue
            inline(p, child)
        for sub in li.find_all(["ul", "ol"], recursive=False):
            render_list(sub, doc, level + 1)


def render_table(el, doc):
    rows = el.find_all("tr")
    if not rows:
        return
    ncols = max(len(r.find_all(["th", "td"])) for r in rows)
    table = doc.add_table(rows=len(rows), cols=ncols)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = True

    tblPr = table._tbl.tblPr
    width = OxmlElement("w:tblW")
    width.set(qn("w:w"), "5000")
    width.set(qn("w:type"), "pct")
    tblPr.append(width)
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "autofit")
    tblPr.append(layout)

    font_size = 7.8 if ncols >= 7 else 8.4
    for ri, tr in enumerate(rows):
        row = table.rows[ri]
        row_cant_split(row)
        if ri == 0:
            repeat_header(row)
        for ci, cell_el in enumerate(tr.find_all(["th", "td"])):
            cell = table.cell(ri, ci)
            cell.text = ""
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.0
            p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
            inline(p, cell_el)
            is_header = cell_el.name == "th" or ri == 0
            for run in p.runs:
                run.font.size = Pt(font_size)
                if is_header:
                    run.bold = True
            if is_header:
                set_cell_shading(cell, "DCFCE7")
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(2)


def render_pre(el, doc):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.0
    p.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
    shade(p, "F6F8F7")
    for edge in ("top", "left", "bottom", "right"):
        add_border(p, edge, "D1D5DB", 4, 3)
    run = p.add_run(el.get_text())
    run.font.name = "Consolas"
    run.font.size = Pt(8)


def render_quote(el, doc):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.5)
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(8)
    shade(p, "F3F8F4")
    add_border(p, "left", "16A34A", 24, 6)
    for child in el.children:
        if isinstance(child, Tag) and child.name in ("p", "div"):
            for sub in child.children:
                inline(p, sub)
        else:
            inline(p, child)


def render(el, doc):
    if isinstance(el, NavigableString):
        text = str(el).strip()
        if text:
            doc.add_paragraph(text)
        return
    if not isinstance(el, Tag):
        return
    name = el.name
    if name in ("h1", "h2", "h3", "h4", "h5", "h6"):
        level = int(name[1])
        p = doc.add_paragraph(style=f"Heading {level}")
        inline(p, el)
        if level == 1:
            add_border(p, "bottom", "14532D", 20, 5)
        return
    if name == "p":
        p = doc.add_paragraph()
        inline(p, el)
        return
    if name in ("ul", "ol"):
        render_list(el, doc)
        return
    if name == "table":
        render_table(el, doc)
        return
    if name == "pre":
        render_pre(el, doc)
        return
    if name == "blockquote":
        render_quote(el, doc)
        return
    if name == "hr":
        p = doc.add_paragraph()
        add_border(p, "bottom", "D1D5DB", 6, 1)
        return
    for child in el.children:
        render(child, doc)


def cover(doc):
    doc.add_paragraph().paragraph_format.space_after = Pt(45)
    brand = doc.add_paragraph()
    r = brand.add_run("CHIEKURO SOFTWARE ENGINEERING")
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = GREEN

    rule = doc.add_paragraph()
    add_border(rule, "bottom", "14532D", 30, 2)
    rule.paragraph_format.space_after = Pt(26)

    title = doc.add_paragraph()
    r = title.add_run("Entregables para el informe")
    r.font.size = Pt(36)
    r.font.bold = True
    r.font.color.rgb = GREEN_DARK
    title.paragraph_format.space_after = Pt(6)

    subtitle = doc.add_paragraph()
    r = subtitle.add_run("Futgool Player App")
    r.font.size = Pt(21)
    r.font.color.rgb = DARK
    subtitle.paragraph_format.space_after = Pt(6)

    claim = doc.add_paragraph()
    r = claim.add_run(
        "Requerimientos · Historias de usuario · Cambios ejecutados · "
        "Manual de usuario · Documentación técnica · Instalación y ejecución"
    )
    r.font.size = Pt(12)
    r.font.color.rgb = GRAY
    claim.paragraph_format.space_after = Pt(30)

    meta = [
        ("Proyecto", "Futgool Player App"),
        ("Asignatura", "Ingeniería de Software (TI3043)"),
        ("Versión", "1.1"),
        ("Fecha", "16 de diciembre de 2026"),
        ("Entorno", "http://13.59.94.133"),
    ]
    table = doc.add_table(rows=len(meta), cols=2)
    remove_borders(table)
    for i, (k, v) in enumerate(meta):
        c0, c1 = table.cell(i, 0), table.cell(i, 1)
        c0.width = Cm(4.2)
        c1.width = Cm(12.4)
        p0 = c0.paragraphs[0]
        r0 = p0.add_run(k)
        r0.font.bold = True
        r0.font.size = Pt(9.5)
        r0.font.color.rgb = GRAY
        p0.paragraph_format.space_after = Pt(3)
        p1 = c1.paragraphs[0]
        r1 = p1.add_run(v)
        r1.font.size = Pt(9.5)
        p1.paragraph_format.space_after = Pt(3)

    notice = doc.add_paragraph()
    notice.paragraph_format.space_before = Pt(30)
    shade(notice, "F3F8F4")
    add_border(notice, "left", "16A34A", 24, 8)
    r = notice.add_run("Contenido listo para el informe. ")
    r.font.bold = True
    r.font.size = Pt(9.5)
    r2 = notice.add_run(
        "Este archivo reúne los seis entregables solicitados por el equipo. "
        "No contiene diagramas ni imágenes generadas por IA. "
        "Los campos [COMPLETAR] señalan datos que debe llenar el equipo."
    )
    r2.font.size = Pt(9.5)


def toc(doc):
    title = doc.add_paragraph()
    title.paragraph_format.page_break_before = True
    r = title.add_run("Contenido")
    r.font.size = Pt(24)
    r.font.bold = True
    r.font.color.rgb = GREEN_DARK
    add_border(title, "bottom", "14532D", 20, 5)
    title.paragraph_format.space_after = Pt(12)

    note = doc.add_paragraph()
    r = note.add_run("Índice automático. Si aparece desactualizado, pulsar F9 sobre el índice.")
    r.font.size = Pt(9)
    r.font.color.rgb = GRAY
    note.paragraph_format.space_after = Pt(12)

    p = doc.add_paragraph()
    add_field(p, 'TOC \\o "1-2" \\h \\z \\u', "Actualice el índice para verlo.")


def resumen(doc):
    h = doc.add_paragraph(style="Heading 1")
    h.paragraph_format.page_break_before = True
    h.add_run("Resumen de entregables y conteo")
    add_border(h, "bottom", "14532D", 20, 5)

    p = doc.add_paragraph()
    p.add_run(
        "Este documento contiene los insumos que el equipo pidió para completar el informe. "
        "Cada sección conserva la numeración y los identificadores usados en el Data Room."
    )

    data = [
        ("Entregable", "Cantidad", "Rango"),
        ("Requerimientos funcionales", "40", "RF-01 a RF-40"),
        ("Reglas de negocio", "18", "RN-01 a RN-18"),
        ("Requerimientos no funcionales", "20", "RNF-01 a RNF-20"),
        ("Historias de usuario", "20", "HU-01 a HU-20"),
        ("Cambios ejecutados", "17", "CH-01 a CH-17"),
        ("Manual de usuario", "1", "Uso por rol, mensajes y FAQ"),
        ("Documentación técnica", "1", "Arquitectura, backend, frontend y despliegue"),
        ("Instalación y ejecución", "1", "Local, build, pruebas y AWS"),
    ]
    table = doc.add_table(rows=len(data), cols=3)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(data):
        for j, value in enumerate(row):
            cell = table.cell(i, j)
            cell.text = ""
            run = cell.paragraphs[0].add_run(value)
            run.font.size = Pt(9)
            if i == 0:
                run.bold = True
                set_cell_shading(cell, "DCFCE7")
    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)

    note = doc.add_paragraph()
    shade(note, "FFF7ED")
    add_border(note, "left", "F59E0B", 24, 8)
    r = note.add_run("Aclaración sobre los “18 no funcionales”. ")
    r.font.bold = True
    r2 = note.add_run(
        "El Data Room tiene 18 reglas de negocio (RN-01 a RN-18) y 20 requerimientos no funcionales "
        "(RNF-01 a RNF-20). Si la tabla del informe pide 18 no funcionales, probablemente se refiere "
        "a las 18 reglas de negocio. No se deben mezclar: las reglas de negocio son restricciones del "
        "dominio y los RNF son atributos de calidad. En este documento están ambos por separado."
    )


def main():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.2)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    configure(doc)

    header = section.header.paragraphs[0]
    header.text = "CHIEKURO  ·  Futgool Player App  ·  Entregables para el informe"
    header.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in header.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = GRAY

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("Página ")
    r.font.size = Pt(8)
    r.font.color.rgb = GRAY
    add_field(footer, "PAGE")
    r = footer.add_run(" de ")
    r.font.size = Pt(8)
    r.font.color.rgb = GRAY
    add_field(footer, "NUMPAGES")
    for run in footer.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = GRAY

    settings = doc.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)

    cover(doc)
    toc(doc)
    resumen(doc)

    for idx, (label, rel) in enumerate(DOCS, start=1):
        kicker = doc.add_paragraph()
        kicker.paragraph_format.page_break_before = True
        kicker.paragraph_format.space_after = Pt(2)
        r = kicker.add_run(f"ENTREGABLE {idx} DE {len(DOCS)}")
        r.font.size = Pt(8.5)
        r.font.bold = True
        r.font.color.rgb = GRAY

        text = (DATA / rel).read_text(encoding="utf-8")
        html = md.convert(text)
        md.reset()
        soup = BeautifulSoup(html, "html.parser")
        for child in soup.children:
            render(child, doc)

    doc.core_properties.title = "Entregables para el informe - Futgool Player App"
    doc.core_properties.author = "CHIEKURO Software Engineering"
    doc.core_properties.subject = "Requerimientos, historias, cambios, manual, documentación técnica e instalación"
    doc.core_properties.comments = "Solo texto y tablas. Sin diagramas ni imágenes."

    doc.save(OUT)
    print(f"DOCX generado: {OUT}")
    print(f"Entregables: {len(DOCS)}")
    print(f"Tamaño: {OUT.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
