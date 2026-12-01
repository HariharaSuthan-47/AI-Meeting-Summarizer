import io
from typing import Dict, Any, List
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from docx import Document
from docx.shared import Pt, RGBColor


class ReportExportService:
    """
    Module 11: Reports Export
    Generates formatted PDF (ReportLab), DOCX (python-docx), and TXT deliverables.
    """

    @staticmethod
    def generate_txt(meeting: Dict[str, Any], segments: List[Dict[str, Any]], actions: List[Dict[str, Any]]) -> bytes:
        lines = [
            "MEETMIND AI — MEETING INTELLIGENCE REPORT",
            "=" * 56,
            f"Title: {meeting.get('title', 'Untitled Meeting')}",
            f"Date: {meeting.get('created_at', '')}",
            f"Duration: {meeting.get('duration_seconds', 0)}s | Language: {meeting.get('language', 'auto')}",
            "",
            "1. EXECUTIVE SUMMARY",
            "-" * 30,
            meeting.get("short_summary", ""),
            "",
            "2. DETAILED NOTES",
            "-" * 30,
            meeting.get("detailed_summary", ""),
            "",
            "3. KEY TAKEAWAYS",
            "-" * 30,
        ]
        for kp in meeting.get("key_points", []):
            lines.append(f"• {kp}")

        lines.extend(["", "4. ACTION ITEMS", "-" * 30])
        for item in actions:
            status = "[DONE]" if item.get("completed") else "[OPEN]"
            lines.append(
                f"{status} {item.get('task')} — Owner: {item.get('assignee')} | Due: {item.get('deadline')} ({item.get('priority')})"
            )

        lines.extend(["", "5. SPEAKER-DIARIZED TRANSCRIPT", "-" * 30])
        for seg in segments:
            spk = seg.get("speaker_name") or seg.get("speaker_label")
            lines.append(f"[{seg.get('start_time')}s] {spk}: {seg.get('text')}")

        return "\n".join(lines).encode("utf-8")

    @staticmethod
    def generate_pdf(meeting: Dict[str, Any], segments: List[Dict[str, Any]], actions: List[Dict[str, Any]]) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            "MeetTitle", parent=styles["Heading1"], fontSize=20, textColor=colors.HexColor("#1E1B4B"), spaceAfter=8
        )
        h2_style = ParagraphStyle(
            "SectionH2", parent=styles["Heading2"], fontSize=13, textColor=colors.HexColor("#4338CA"), spaceBefore=14, spaceAfter=6
        )
        body_style = ParagraphStyle("Body", parent=styles["Normal"], fontSize=10, leading=14)

        story = [
            Paragraph(f"MeetMind AI Report: {meeting.get('title', 'Meeting')}", title_style),
            Paragraph(
                f"Duration: {meeting.get('duration_seconds', 0)}s | Language: {meeting.get('language', 'auto').upper()}",
                body_style,
            ),
            Spacer(1, 12),
            Paragraph("Executive Summary", h2_style),
            Paragraph(meeting.get("short_summary", "N/A"), body_style),
            Paragraph("Detailed Summary", h2_style),
            Paragraph(meeting.get("detailed_summary", "N/A"), body_style),
            Paragraph("Key Points", h2_style),
        ]

        for kp in meeting.get("key_points", []):
            story.append(Paragraph(f"• {kp}", body_style))

        story.append(Paragraph("Action Items", h2_style))
        if actions:
            table_data = [["Task", "Owner", "Deadline", "Priority"]]
            for a in actions:
                table_data.append([
                    a.get("task", ""),
                    a.get("assignee", "Team"),
                    a.get("deadline", "TBD"),
                    a.get("priority", "Medium"),
                ])
            t = Table(table_data, colWidths=[230, 95, 85, 70])
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#312E81")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]))
            story.append(t)
        else:
            story.append(Paragraph("No action items extracted.", body_style))

        story.append(Paragraph("Transcript", h2_style))
        for seg in segments:
            spk = seg.get("speaker_name") or seg.get("speaker_label")
            story.append(Paragraph(f"<b>[{seg.get('start_time')}s] {spk}:</b> {seg.get('text')}", body_style))
            story.append(Spacer(1, 4))

        doc.build(story)
        return buffer.getvalue()

    @staticmethod
    def generate_docx(meeting: Dict[str, Any], segments: List[Dict[str, Any]], actions: List[Dict[str, Any]]) -> bytes:
        doc = Document()
        heading = doc.add_heading(f"MeetMind AI: {meeting.get('title', 'Meeting Summary')}", level=0)
        heading.runs[0].font.color.rgb = RGBColor(49, 46, 129)

        meta = doc.add_paragraph(
            f"Duration: {meeting.get('duration_seconds', 0)}s | Language: {meeting.get('language', 'auto').upper()}"
        )
        meta.runs[0].font.size = Pt(10)

        doc.add_heading("Executive Summary", level=1)
        doc.add_paragraph(meeting.get("short_summary", ""))

        doc.add_heading("Detailed Notes", level=1)
        doc.add_paragraph(meeting.get("detailed_summary", ""))

        doc.add_heading("Key Takeaways", level=1)
        for kp in meeting.get("key_points", []):
            doc.add_paragraph(kp, style="List Bullet")

        doc.add_heading("Action Items", level=1)
        if actions:
            table = doc.add_table(rows=1, cols=4)
            table.style = "Light Grid Accent 1"
            hdr = table.rows[0].cells
            hdr[0].text = "Task"
            hdr[1].text = "Responsible"
            hdr[2].text = "Deadline"
            hdr[3].text = "Priority"
            for a in actions:
                row = table.add_row().cells
                row[0].text = str(a.get("task", ""))
                row[1].text = str(a.get("assignee", ""))
                row[2].text = str(a.get("deadline", ""))
                row[3].text = str(a.get("priority", ""))

        doc.add_heading("Speaker-Diarized Transcript", level=1)
        for seg in segments:
            p = doc.add_paragraph()
            spk = seg.get("speaker_name") or seg.get("speaker_label")
            run = p.add_run(f"[{seg.get('start_time')}s] {spk}: ")
            run.bold = True
            p.add_run(seg.get("text", ""))

        buf = io.BytesIO()
        doc.save(buf)
        return buf.getvalue()
