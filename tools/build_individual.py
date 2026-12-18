# -*- coding: utf-8 -*-
"""Genera los entregables individuales: manual, documentacion tecnica e instalacion."""
from pathlib import Path

from bs4 import BeautifulSoup
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

import build_entregables as B

DATA = Path(__file__).resolve().parent.parent / "data-room"
GRAY = B.GRAY

ITEMS = [
    (
        "Manual-Usuario-Futgool.docx",
        "Manual de usuario",
        "Futgool Player App",
        "Uso por rol, tareas, mensajes, preguntas frecuentes y soporte",
        "10-entrega-cierre/manual-usuario.md",
        "MANUAL DE USUARIO",
    ),
    (
        "Documentacion-Tecnica-Futgool.docx",
        "Documentación técnica",
        "Futgool Player App",
        "Arquitectura, backend, frontend, despliegue, operación y decisiones",
        "10-entrega-cierre/documentacion-tecnica.md",
        "DOCUMENTACIÓN TÉCNICA",
    ),
    (
        "Instalacion-Ejecucion-Futgool.docx",
        "Instalación y ejecución",
        "Futgool Player App",
        "Entorno local, build de producción, pruebas y despliegue en AWS",
        "10-entrega-cierre/instalacion-ejecucion.md",
        "INSTALACIÓN Y EJECUCIÓN",
    ),
]


def add_meta_table(doc, rows):
    table = doc.add_table(rows=len(rows), cols=2)
    B.remove_borders(table)
    for i, (key, value) in enumerate(rows):
        c0, c1 = table.cell(i, 0), table.cell(i, 1)
        c0.width = Cm(4.2)
        c1.width = Cm(12.4)
        p0 = c0.paragraphs[0]
        r0 = p0.add_run(key)
        r0.font.bold = True
        r0.font.size = Pt(9.5)
        r0.font.color.rgb = GRAY
        p0.paragraph_format.space_after = Pt(3)
        p1 = c1.paragraphs[0]
        r1 = p1.add_run(value)
        r1.font.size = Pt(9.5)
        p1.paragraph_format.space_after = Pt(3)


def cover(doc, title, subtitle, claim):
    doc.add_paragraph().paragraph_format.space_after = Pt(55)

    brand = doc.add_paragraph()
    r = brand.add_run("CHIEKURO SOFTWARE ENGINEERING")
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = B.GREEN

    rule = doc.add_paragraph()
    B.add_border(rule, "bottom", "14532D", 30, 2)
    rule.paragraph_format.space_after = Pt(26)

    t = doc.add_paragraph()
    r = t.add_run(title)
    r.font.size = Pt(34)
    r.font.bold = True
    r.font.color.rgb = B.GREEN_DARK
    t.paragraph_format.space_after = Pt(6)

    s = doc.add_paragraph()
    r = s.add_run(subtitle)
    r.font.size = Pt(20)
    r.font.color.rgb = B.DARK
    s.paragraph_format.space_after = Pt(6)

    c = doc.add_paragraph()
    r = c.add_run(claim)
    r.font.size = Pt(12)
    r.font.color.rgb = GRAY
    c.paragraph_format.space_after = Pt(30)

    add_meta_table(
        doc,
        [
            ("Proyecto", "Futgool Player App"),
            ("Asignatura", "Ingeniería de Software (TI3043)"),
            ("Versión", "1.1"),
            ("Fecha", "16 de diciembre de 2026"),
            ("Entorno", "http://13.59.94.133"),
        ],
    )

    notice = doc.add_paragraph()
    notice.paragraph_format.space_before = Pt(30)
    B.shade(notice, "F3F8F4")
    B.add_border(notice, "left", "16A34A", 24, 8)
    r = notice.add_run("Documento de apoyo. ")
    r.font.bold = True
    r.font.size = Pt(9.5)
    r2 = notice.add_run(
        "Contiene solo texto y tablas, sin diagramas ni imágenes generadas por IA. "
        "Los campos [COMPLETAR] deben ser llenados por el equipo con datos reales."
    )
    r2.font.size = Pt(9.5)


def build(filename, title, subtitle, claim, rel, kicker_text):
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.2)
    section.left_margin = Cm(2.0)
    section.right_margin = Cm(2.0)
    B.configure(doc)

    header = section.header.paragraphs[0]
    header.text = f"CHIEKURO  ·  Futgool Player App  ·  {title}"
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
    B.add_field(footer, "PAGE")
    r = footer.add_run(" de ")
    r.font.size = Pt(8)
    r.font.color.rgb = GRAY
    B.add_field(footer, "NUMPAGES")
    for run in footer.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = GRAY

    settings = doc.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)

    cover(doc, title, subtitle, claim)
    B.toc(doc)

    kicker = doc.add_paragraph()
    kicker.paragraph_format.page_break_before = True
    kicker.paragraph_format.space_after = Pt(2)
    r = kicker.add_run(kicker_text)
    r.font.size = Pt(8.5)
    r.font.bold = True
    r.font.color.rgb = GRAY

    text = (DATA / rel).read_text(encoding="utf-8")
    html = B.md.convert(text)
    B.md.reset()
    soup = BeautifulSoup(html, "html.parser")
    for child in soup.children:
        B.render(child, doc)

    doc.core_properties.title = f"{title} - Futgool Player App"
    doc.core_properties.author = "CHIEKURO Software Engineering"
    doc.core_properties.subject = claim
    doc.core_properties.comments = "Solo texto y tablas. Sin diagramas ni imágenes."

    out = DATA / filename
    doc.save(out)
    print(f"Generado: {out} ({out.stat().st_size / 1024:.1f} KB)")


def main():
    for args in ITEMS:
        build(*args)


if __name__ == "__main__":
    main()
