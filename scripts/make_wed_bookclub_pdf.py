#!/usr/bin/env python3
"""Generates a printable one-page flyer for the Wednesday Book Club (The Giver)."""

from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Frame,
    PageTemplate, BaseDocTemplate
)
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.pdfgen import canvas as pdfcanvas

PAPER = colors.HexColor("#F7F3E9")
INK = colors.HexColor("#21262B")
INK_SOFT = colors.HexColor("#5B6169")
FOREST = colors.HexColor("#2F4B3C")
GOLD = colors.HexColor("#C08A2E")
GOLD_SOFT = colors.HexColor("#F5E9D2")
LINE = colors.HexColor("#DDD5C2")

OUT_PATH = "/home/user/homeschool/wed-book-club-schedule.pdf"

MEETING_WEEKS = {"8/24 - 8/28", "9/7 - 9/11", "9/21 - 9/25", "10/5 - 10/9"}

SCHEDULE = [
    ("8/17 - 8/21", "Chapters 1-3 (32 pages)", ""),
    ("8/24 - 8/28", "Chapters 4-6 (29 pages)", "MEETING WEEK"),
    ("8/31 - 9/4", "Chapters 7-9 (27 pages)", ""),
    ("9/7 - 9/11", "Chapters 10-12 (30 pages)", "MEETING WEEK"),
    ("9/14 - 9/18", "Chapters 13-15 (29 pages)", ""),
    ("9/21 - 9/25", "Chapters 16-18 (29 pages)", "MEETING WEEK"),
    ("9/28 - 10/2", "Chapters 19-21 (31 pages)", ""),
    ("10/5 - 10/9", "Chapters 22-23 (10 pages)", "MEETING WEEK — Movie Day!"),
]


def draw_background(c, doc):
    c.saveState()
    c.setFillColor(PAPER)
    c.rect(0, 0, letter[0], letter[1], fill=1, stroke=0)
    c.restoreState()


def build():
    doc = BaseDocTemplate(
        OUT_PATH, pagesize=letter,
        leftMargin=0.6 * inch, rightMargin=0.6 * inch,
        topMargin=0.55 * inch, bottomMargin=0.6 * inch,
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="main")
    doc.addPageTemplates([PageTemplate(id="bg", frames=[frame], onPage=draw_background)])

    styles = {
        "title": ParagraphStyle("title", fontName="Times-Bold", fontSize=26, leading=30,
                                 textColor=PAPER, alignment=TA_LEFT),
        "subtitle": ParagraphStyle("subtitle", fontName="Helvetica", fontSize=12.5, leading=16,
                                    textColor=PAPER, alignment=TA_LEFT),
        "label": ParagraphStyle("label", fontName="Helvetica-Bold", fontSize=9, leading=12,
                                 textColor=INK_SOFT, alignment=TA_LEFT, spaceAfter=2),
        "value": ParagraphStyle("value", fontName="Helvetica", fontSize=12, leading=15,
                                 textColor=INK, alignment=TA_LEFT, spaceAfter=10),
        "legend": ParagraphStyle("legend", fontName="Helvetica-Oblique", fontSize=10, leading=13,
                                  textColor=INK_SOFT, alignment=TA_LEFT, spaceAfter=8),
        "th": ParagraphStyle("th", fontName="Helvetica-Bold", fontSize=9.5, leading=12,
                              textColor=colors.HexColor("#7A5A1C"), alignment=TA_LEFT),
        "td": ParagraphStyle("td", fontName="Helvetica", fontSize=10.5, leading=13,
                              textColor=INK, alignment=TA_LEFT),
        "tdnote": ParagraphStyle("tdnote", fontName="Helvetica-Bold", fontSize=9.5, leading=12,
                                  textColor=FOREST, alignment=TA_LEFT),
        "footer": ParagraphStyle("footer", fontName="Helvetica", fontSize=9, leading=12,
                                  textColor=INK_SOFT, alignment=TA_CENTER),
    }

    story = []

    # --- Header band (forest green) ---
    header_data = [[
        Paragraph("Wednesday Book Club", styles["title"]),
    ], [
        Paragraph("<i>The Giver</i> by Lois Lowry &mdash; Grades 5th-6th", styles["subtitle"]),
    ]]
    header_table = Table(header_data, colWidths=[doc.width])
    header_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), FOREST),
        ("LEFTPADDING", (0, 0), (-1, -1), 18),
        ("RIGHTPADDING", (0, 0), (-1, -1), 18),
        ("TOPPADDING", (0, 0), (-1, 0), 16),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 16),
        ("TOPPADDING", (0, 1), (-1, 1), 2),
        ("ROUNDEDCORNERS", [10, 10, 10, 10]),
    ]))
    story.append(header_table)
    story.append(Spacer(1, 16))

    # --- Info block ---
    info_data = [
        [Paragraph("MEETING TIME", styles["label"]), Paragraph("READING PERIOD", styles["label"])],
        [Paragraph("Every other Wednesday at 10:00 am", styles["value"]),
         Paragraph("August 17 &ndash; September 30, 2026", styles["value"])],
        [Paragraph("ZOOM", styles["label"]), Paragraph("", styles["label"])],
        [Paragraph(
            "Link posted at homeschool-command-center.netlify.app/book-club.html<br/>Passcode: <b>357844</b>",
            styles["value"]), Paragraph("", styles["value"])],
    ]
    info_table = Table(info_data, colWidths=[doc.width * 0.55, doc.width * 0.45])
    info_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(info_table)

    story.append(Paragraph(
        "<font color='#C08A2E'>&#9632;</font> Highlighted rows = we meet that week"
        " &nbsp;&nbsp;&middot;&nbsp;&nbsp; 23 chapters total",
        styles["legend"]))
    story.append(Spacer(1, 4))

    # --- Schedule table ---
    table_data = [[
        Paragraph("WEEK OF", styles["th"]),
        Paragraph("CHAPTERS", styles["th"]),
        Paragraph("NOTES", styles["th"]),
    ]]
    for week, chapters, note in SCHEDULE:
        note_style = styles["tdnote"] if note else styles["td"]
        table_data.append([
            Paragraph(week, styles["td"]),
            Paragraph(chapters, styles["td"]),
            Paragraph(note, note_style),
        ])

    col_widths = [doc.width * 0.24, doc.width * 0.42, doc.width * 0.34]
    sched_table = Table(table_data, colWidths=col_widths, repeatRows=1)

    table_style = [
        ("BACKGROUND", (0, 0), (-1, 0), GOLD_SOFT),
        ("LINEBELOW", (0, 0), (-1, 0), 1, GOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("LINEBELOW", (0, 1), (-1, -2), 0.5, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]
    for i, (week, _, _) in enumerate(SCHEDULE, start=1):
        if week in MEETING_WEEKS:
            table_style.append(("BACKGROUND", (0, i), (-1, i), GOLD_SOFT))
    sched_table.setStyle(TableStyle(table_style))
    story.append(sched_table)

    story.append(Spacer(1, 18))
    story.append(Paragraph(
        "Briscoe Homeschool Command Center &middot; Book Club Portal",
        styles["footer"]))

    doc.build(story)
    print(f"Wrote {OUT_PATH}")


if __name__ == "__main__":
    build()
