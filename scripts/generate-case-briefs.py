#!/usr/bin/env python3
"""Generate concise, branded PDF executive briefs from the project registry."""

from __future__ import annotations

import json
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "content" / "projects.json"
OUTPUT = ROOT / "public" / "files" / "case-studies"

TITLES = {
    "consumer-financial-stress": "U.S. Consumer Financial Stress Monitor",
    "brvm-market-intelligence": "BRVM Market Intelligence",
    "bank-financial-health": "Bank Financial Health Intelligence",
    "airline-strategic-finance": "Airline Strategic Finance & Operations Intelligence",
    "sba-lending-strategy": "SBA 7(a) Lending Market Strategy",
    "supply-chain-control-tower": "Supply Chain Profitability Control Tower",
    "fpa-saas-forecast": "FP&A SaaS Budget, Forecast & Variance",
    "amazon-sales-analysis": "Amazon Sales Analysis",
    "kova-event-platform": "KOVA Event Discovery & Ticketing",
}

PALETTES = {
    "consumer-financial-stress": ("#35160e", "#ff6b35"),
    "brvm-market-intelligence": ("#173023", "#94b19a"),
    "bank-financial-health": ("#071a26", "#7ba2b8"),
    "airline-strategic-finance": ("#334f62", "#aeb8c2"),
    "sba-lending-strategy": ("#4a3522", "#d7c9b4"),
    "supply-chain-control-tower": ("#733a24", "#d59a67"),
    "fpa-saas-forecast": ("#2a2d2d", "#b66a4b"),
    "amazon-sales-analysis": ("#6b3e17", "#d9a05c"),
    "kova-event-platform": ("#111111", "#ff4ea1"),
}


def clean(value: str) -> str:
    replacements = {
        "—": "-",
        "–": "-",
        "−": "-",
        "×": "x",
        "’": "'",
        "“": '"',
        "”": '"',
        "≥": ">=",
        "≤": "<=",
        "·": " / ",
    }
    for source, target in replacements.items():
        value = value.replace(source, target)
    return value


def footer(canvas, doc, dark: str, accent: str) -> None:
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor(accent))
    canvas.setLineWidth(1.2)
    canvas.line(0.62 * inch, 0.48 * inch, 7.88 * inch, 0.48 * inch)
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(colors.HexColor(dark))
    canvas.drawString(0.62 * inch, 0.28 * inch, "DONOVAN KORE / DECISION INTELLIGENCE")
    canvas.drawRightString(7.88 * inch, 0.28 * inch, f"{doc.page}")
    canvas.restoreState()


def build_brief(project: dict) -> Path:
    slug = project["slug"]
    title = TITLES[slug]
    dark, accent = PALETTES[slug]
    target = OUTPUT / f"{slug}-executive-brief.pdf"
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "Title",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=29,
        leading=29,
        textColor=colors.HexColor(dark),
        alignment=TA_LEFT,
        spaceAfter=12,
    )
    kicker = ParagraphStyle(
        "Kicker",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=colors.HexColor(accent),
        tracking=1.2,
        spaceAfter=8,
    )
    h2 = ParagraphStyle(
        "H2",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=18,
        textColor=colors.HexColor(dark),
        leftIndent=0,
        firstLineIndent=0,
        keepWithNext=False,
        spaceBefore=11,
        spaceAfter=7,
    )
    body = ParagraphStyle(
        "Body",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=9.5,
        leading=14,
        textColor=colors.HexColor("#242424"),
        spaceAfter=6,
    )
    label = ParagraphStyle(
        "Label",
        parent=body,
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor(accent),
        spaceAfter=3,
    )

    doc = SimpleDocTemplate(
        str(target),
        pagesize=letter,
        rightMargin=0.62 * inch,
        leftMargin=0.62 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.65 * inch,
        title=title,
        author="Donovan Kore",
        subject="Executive analytical case-study brief",
    )
    story = [
        Table(
            [[""]],
            colWidths=[7.25 * inch],
            rowHeights=[0.12 * inch],
            style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(accent))]),
        ),
        Spacer(1, 0.28 * inch),
        Paragraph("EXECUTIVE CASE-STUDY BRIEF / 2026", kicker),
        Paragraph(clean(title), title_style),
        Paragraph(clean(" / ".join(project["categories"])), kicker),
        Spacer(1, 0.14 * inch),
    ]

    snapshot = [
        ("DECISION", project["context"][1] if len(project["context"]) > 1 else project["context"][0]),
        ("EVIDENCE", project["data"][0]),
        ("RESULT", project["results"][0]),
        ("RECOMMENDED USE", project["implications"][0]),
        ("BOUNDARY", project["limitations"][0]),
    ]
    for name, value in snapshot:
        story.append(
            KeepTogether(
                [
                    Paragraph(name, label),
                    Paragraph(clean(value), body),
                    Spacer(1, 0.06 * inch),
                ]
            )
        )

    story.extend([PageBreak(), Paragraph("HOW THE WORK HOLDS UP", kicker)])
    for heading, items in (
        ("Methodology", project["methodology"]),
        ("Results", project["results"]),
        ("Validation", project["validation"]),
        ("Limitations", project["limitations"]),
    ):
        story.append(Paragraph(heading, h2))
        for item in items:
            story.append(Paragraph(f"• {clean(item)}", body))
    story.extend(
        [
            Spacer(1, 0.12 * inch),
            Paragraph("SOURCE AND REPRODUCIBILITY", label),
            Paragraph(clean(f"Repository: https://github.com/{project['repository']}"), body),
            Paragraph(clean(f"Source reference: {project['sourceRef']}"), body),
        ]
    )
    doc.build(
        story,
        onFirstPage=lambda c, d: footer(c, d, dark, accent),
        onLaterPages=lambda c, d: footer(c, d, dark, accent),
    )
    return target


def main() -> None:
    OUTPUT.mkdir(parents=True, exist_ok=True)
    projects = json.loads(REGISTRY.read_text(encoding="utf-8"))
    generated = [build_brief(project) for project in projects]
    print(f"Generated {len(generated)} executive briefs in {OUTPUT}")


if __name__ == "__main__":
    main()
