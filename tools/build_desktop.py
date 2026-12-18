# -*- coding: utf-8 -*-
"""Genera en el Escritorio un DOCX con la documentacion tecnica y la instalacion."""
from pathlib import Path

from bs4 import BeautifulSoup
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt

import build_entregables as B

DATA = Path(__file__).resolve().parent.parent / "data-room"
DESKTOP = Path.home() / "OneDrive" / "Escritorio"
OUT = DESKTOP / "Documentacion-Tecnica-e-Instalacion-Futgool.docx"

DOCS = [
    ("Documentación técnica del software", "10-entrega-cierre/documentacion-tecnica.md"),
    ("Instrucciones de instalación y ejecución", "10-entrega-cierre/instalacion-ejecucion.md"),
]


def cover(doc):
    doc.add_paragraph().paragraph_format.space_after = Pt(50)

    brand = doc.add_paragraph()
    r = brand.add_run("CHIEKURO SOFTWARE ENGINEERING")
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = B.GREEN

    rule = doc.add_paragraph()
    B.add_border(rule, "bottom", "14532D", 30, 2)
    rule.paragraph_format.space_after = Pt(26)

    t = doc.add_paragraph()
    r = t.add_run("Documentación técnica\ne instalación")
    r.font.size = Pt(34)
    r.font.bold = True
    r.font.color.rgb = B.GREEN_DARK
    t.paragraph_format.space_after = Pt(6)

    s = doc.add_paragraph()
    r = s.add_run("Futgool Player App")
    r.font.size = Pt(20)
    r.font.color.rgb = B.DARK
    s.paragraph_format.space_after = Pt(6)

    c = doc.add_paragraph()
    r = c.add_run("Arquitectura, backend, frontend, despliegue, pruebas, operación y puesta en marcha")
    r.font.size = Pt(12)
    r.font.color.rgb = B.GRAY
    c.paragraph_format.space_after = Pt(30)

    meta = [
        ("Proyecto", "Futgool Player App"),
        ("Asignatura", "Ingeniería de Software (TI3043)"),
        ("Versión", "1.1"),
        ("Fecha", "16 de diciembre de 2026"),
        ("Entorno", "http://13.59.94.133"),
    ]
    table = doc.add_table(rows=len(meta), cols=2)
    B.remove_borders(table)
    for i, (k, v) in enumerate(meta):
        c0, c1 = table.cell(i, 0), table.cell(i, 1)
        c0.width = Cm(4.2)
        c1.width = Cm(12.4)
        p0 = c0.paragraphs[0]
        r0 = p0.add_run(k)
        r0.font.bold = True
        r0.font.size = Pt(9.5)
        r0.font.color.rgb = B.GRAY
        p0.paragraph_format.space_after = Pt(3)
        p1 = c1.paragraphs[0]
        r1 = p1.add_run(v)
        r1.font.size = Pt(9.5)
        p1.paragraph_format.space_after = Pt(3)

    notice = doc.add_paragraph()
    notice.paragraph_format.space_before = Pt(30)
    B.shade(notice, "F3F8F4")
    B.add_border(notice, "left", "16A34A", 24, 8)
    r = notice.add_run("Solo texto y tablas. ")
    r.font.bold = True
    r.font.size = Pt(9.5)
    r2 = notice.add_run(
        "No contiene diagramas ni imágenes generadas por IA. "
        "Los campos [COMPLETAR] deben ser llenados por el equipo con datos reales."
    )
    r2.font.size = Pt(9.5)


def main():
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
    header.text = "CHIEKURO  ·  Futgool Player App  ·  Documentación técnica e instalación"
    header.alignment = WD_ALIGN_PARAGRAPH.CENTER
    for run in header.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = B.GRAY

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = footer.add_run("Página ")
    r.font.size = Pt(8)
    r.font.color.rgb = B.GRAY
    B.add_field(footer, "PAGE")
    r = footer.add_run(" de ")
    r.font.size = Pt(8)
    r.font.color.rgb = B.GRAY
    B.add_field(footer, "NUMPAGES")
    for run in footer.runs:
        run.font.name = "Calibri"
        run.font.size = Pt(8)
        run.font.color.rgb = B.GRAY

    settings = doc.settings.element
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    settings.append(update)

    cover(doc)
    B.toc(doc)

    for idx, (label, rel) in enumerate(DOCS, start=1):
        kicker = doc.add_paragraph()
        kicker.paragraph_format.page_break_before = True
        kicker.paragraph_format.space_after = Pt(2)
        r = kicker.add_run(f"DOCUMENTO {idx} DE {len(DOCS)}")
        r.font.size = Pt(8.5)
        r.font.bold = True
        r.font.color.rgb = B.GRAY

        text = (DATA / rel).read_text(encoding="utf-8")
        html = B.md.convert(text)
        B.md.reset()
        soup = BeautifulSoup(html, "html.parser")
        for child in soup.children:
            B.render(child, doc)

    doc.core_properties.title = "Documentación técnica e instalación - Futgool Player App"
    doc.core_properties.author = "CHIEKURO Software Engineering"
    doc.core_properties.subject = "Arquitectura, despliegue e instalación"
    doc.core_properties.comments = "Solo texto y tablas. Sin diagramas ni imágenes."

    DESKTOP.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(f"Generado: {OUT} ({OUT.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
