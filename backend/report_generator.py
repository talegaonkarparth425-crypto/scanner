#!/usr/bin/env python3
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Image
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from datetime import datetime
import os
import requests
from xml.sax.saxutils import escape
from io import BytesIO
from pathlib import Path

# --- AI Backend URL ---
AI_BACKEND_URL = "http://localhost:5000/api/chat"

# --- Helper function for Header/Footer ---
def _header_footer(canvas, doc, target_url):
    """Adds a dynamic, polished header and footer with lines."""
    canvas.saveState()
    canvas.setFont('Helvetica', 9)
    
    # --- Header ---
    canvas.setFillColor(colors.HexColor('#555555'))
    canvas.setStrokeColor(colors.HexColor('#BBBBBB')) 
    canvas.line(doc.leftMargin, doc.height + doc.topMargin - 0.6 * inch,
                doc.leftMargin + doc.width, doc.height + doc.topMargin - 0.6 * inch)

    # --- Footer ---
    canvas.setFillColor(colors.HexColor('#888888'))
    canvas.setStrokeColor(colors.HexColor('#CCCCCC')) 
    canvas.line(doc.leftMargin, doc.bottomMargin - 0.15 * inch,
                doc.leftMargin + doc.width, doc.bottomMargin - 0.15 * inch)
    timestamp_text = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    canvas.drawString(doc.leftMargin, doc.bottomMargin - 0.35 * inch, timestamp_text)
    canvas.drawRightString(doc.leftMargin + doc.width, doc.bottomMargin - 0.35 * inch, f"Page {canvas.getPageNumber()}")
    
    canvas.restoreState()


class ReportGenerator:
    """
    Simple & Advanced Security Report Generator.
    - AI analysis for individual vulnerabilities is still active.
    - UI based on the professional "HostedScan" reference PDF.
    - Includes placeholders for charts and graphs.
    """

    def __init__(self):
        self.styles = getSampleStyleSheet()

        # --- Define Color Palette ---
        self.primary_color = colors.HexColor('#003366')
        self.text_color = colors.HexColor('#333333')
        self.light_gray = colors.HexColor('#E0E0E0') # Refined: Lighter gray
        self.table_header_bg = self.primary_color
        self.table_header_text = colors.white
        self.row_bg_light = colors.white
        self.row_bg_dark = colors.HexColor('#F9F9F9') # Refined: Lighter stripe
        
        self.severity_colors = {
            'critical': colors.HexColor('#D90429'),
            'high': colors.HexColor('#EF476F'),
            'medium': colors.HexColor('#FCA311'),
            'low': colors.HexColor('#06D6A0'),
            'info': colors.HexColor('#4A90E2')
        }

        # --- Styles ---
        self.title_style = ParagraphStyle(
            'CustomTitle', parent=self.styles['Heading1'], fontSize=28,
            textColor=self.primary_color, spaceAfter=14, alignment=TA_LEFT
        )
        self.subtitle_style = ParagraphStyle(
            'SubTitle', parent=self.styles['Heading2'], fontSize=16,
            textColor=self.text_color, fontName='Helvetica', spaceAfter=14, alignment=TA_LEFT
        )
        self.section_header_style = ParagraphStyle(
            'SectionHeader', parent=self.styles['Heading2'], fontSize=16,
            textColor=self.primary_color, fontName='Helvetica-Bold', spaceBefore=14,
            spaceAfter=14, # Refined: Increased spacing
            alignment=TA_LEFT,
            borderBottomWidth=1, borderBottomColor=self.light_gray, borderBottomPadding=2, # Refined: Lighter border
        )
        
        self.normal_text = ParagraphStyle(
            'NormalText', parent=self.styles['Normal'], fontSize=10,
            textColor=self.text_color, leading=15, spaceAfter=6
        )
        self.centered_text = ParagraphStyle(
            'CenteredText', parent=self.normal_text, alignment=TA_CENTER
        )
        self.code_text = ParagraphStyle(
            'CodeText', parent=self.normal_text, fontName='Courier', fontSize=9,
            backColor=colors.HexColor('#F4F4F4'), # Refined: Lighter background
            borderPadding=4, leftIndent=6,
            rightIndent=6, wordWrap='CJK',
            borderRadius=3 # Refined: Added border radius
        )
        
        self.ai_analysis_style = ParagraphStyle(
            'AiText', parent=self.normal_text, fontSize=10, leading=15,
            backColor=colors.HexColor('#E3F2FD'), # Refined: Softer blue background
            borderColor=colors.HexColor('#90CAF9'), # Refined: Softer blue border
            borderWidth=1,
            borderPadding=12,
            borderRadius=5, # Refined: Added border radius
            spaceAfter=16
        )
        
        self.ai_heading_style = ParagraphStyle(
            'AiHeading', parent=self.styles['Heading4'],
            fontName='Helvetica-Bold', # Refined: Made bold
            spaceBefore=10, # Refined: Increased spacing
            spaceAfter=0,
            textColor=self.primary_color # Refined: Use primary color
        )
        
        self.h3_style = ParagraphStyle(
            'h3_custom', parent=self.styles['Heading3'],
            textColor=self.primary_color
        )
        
        # --- Table Styles ---
        self.base_table_style = TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), self.table_header_bg),
            ('TEXTCOLOR', (0, 0), (-1, 0), self.table_header_text),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 11),
            ('ALIGN', (0, 0), (-1, 0), 'LEFT'),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
            ('FONTNAME', (0, 1), (-1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('TEXTCOLOR', (0, 1), (-1, -1), self.text_color),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [self.row_bg_dark, self.row_bg_light]),
            ('GRID', (0, 0), (-1, -1), 0.5, self.light_gray), # Refined: Lighter grid
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ])
        self.kv_table_style = TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), self.row_bg_dark), # Key column background
            ('TEXTCOLOR', (0, 0), (0, -1), self.text_color),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('ALIGN', (0, 0), (0, -1), 'LEFT'),
            ('BACKGROUND', (1, 0), (1, -1), self.row_bg_light),
            ('GRID', (0, 0), (-1, -1), 0.5, self.light_gray), # Refined: Lighter grid
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ])

    def _add_image(self, story, path_or_url, width_inch):
        """Helper to safely add an image from a local path or URL."""
        img_data = None
        if not path_or_url:
            placeholder_text = "[Image Placeholder: No path or URL provided.]"
            story.append(Paragraph(placeholder_text, self.code_text))
            return

        if path_or_url.startswith('http://') or path_or_url.startswith('https'):
            try:
                response = requests.get(path_or_url, timeout=5)
                if response.status_code == 200:
                    img_data = BytesIO(response.content)
                else:
                    print(f"Warning: Could not fetch image from URL {path_or_url} (Status: {response.status_code})")
            except requests.exceptions.RequestException as e:
                print(f"Warning: Could not fetch image from URL {path_or_url}: {e}")
        
        elif os.path.exists(path_or_url):
            img_data = path_or_url
        
        if img_data:
            try:
                img = Image(img_data, width=width_inch * inch, height=None)
                img.drawHeight = img.drawHeight * (width_inch * inch) / img.drawWidth
                img.drawWidth = width_inch * inch
                story.append(img)
                story.append(Spacer(1, 0.2 * inch))
                return
            except Exception as e:
                print(f"Warning: Could not load image data from {path_or_url}. Error: {e}")
        
        placeholder_text = f"[Image Placeholder: Could not load image from '{path_or_url}'.]"
        story.append(Paragraph(placeholder_text, self.code_text))

    def _get_ai_analysis_for_vuln(self, vuln, target_url):
        """Calls the AI backend to get analysis for a single vulnerability."""
        prompt = (
            f"Analyze the following web vulnerability discovered during a security scan. "
            f"Provide a simplified explanation, a clear impact assessment, and suggest specific mitigation.\n\n"
            f"Vulnerability Title: {vuln.get('title', 'Unknown')}\n"
            f"Severity: {vuln.get('severity', 'info')}\n"
            f"Description: {vuln.get('description', 'N/A')}\n"
            f"Context: This was found on target URL: {target_url}."
        )
        
        try:
            response = requests.post(AI_BACKEND_URL, json={'message': prompt}, timeout=10)
            if response.status_code == 200:
                ai_text = response.json().get('reply')
                if ai_text:
                    safe_text = escape(ai_text) 
                    return safe_text.replace('\n', '<br/>')
                else:
                    return "AI analysis failed (Empty or missing 'reply' field in server response)."
            else:
                return f"AI analysis failed (Server error: HTTP {response.status_code})."
        except requests.exceptions.Timeout:
            print("AI connection error: Request timed out")
            return "AI analysis could not be retrieved. Connection timed out after 10 seconds."
        except requests.exceptions.RequestException as e:
            print(f"AI connection error: {e}")
            return f"AI analysis could not be retrieved. Please check server connection or URL. Error: {type(e).__name__}"


    # === Main PDF Generator ===
    def generate(self, scan_data, logo_src=None): # Refined: Removed unused 'scorecard_src'
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        
        # --- 💡 PERMISSION FIX 💡 ---
        home_dir = Path.home()
        output_dir = home_dir / "security_reports"
        
        filename = output_dir / f"security_report_{timestamp}.pdf"
        
        try:
            os.makedirs(output_dir, exist_ok=True)
        except Exception as e:
            print(f"--- 💡 FAILED TO CREATE DIRECTORY 💡 ---")
            print(f"Could not create directory: {output_dir}")
            print(f"Error: {e}")
            print("Please check your permissions for your home directory.")
            print("---------------------------------")
            return None
        # --- END OF FIX ---
        
        target_url = scan_data.get('target_url', 'N/A')

        # --- Get Scan Data ---
        results = scan_data.get('results', {})
        vulnerabilities = results.get('vulnerabilities', [])
        
        # --- AI Fetching Block ---
        print("Starting PDF generation...")
        print("Fetching AI analysis for vulnerabilities (if missing)...")
        
        for vuln in vulnerabilities:
            if not vuln.get('ai_analysis'):
                print(f"Fetching AI analysis for: {vuln.get('title')}...")
                vuln['ai_analysis'] = self._get_ai_analysis_for_vuln(vuln, target_url)
            else:
                print(f"Using existing AI analysis for: {vuln.get('title')}")
                # Ensure existing analysis is also escaped and formatted
                safe_text = escape(vuln['ai_analysis'])
                vuln['ai_analysis'] = safe_text.replace('\n', '<br/>')
                
        print("AI analysis complete. Building PDF...")

        doc = SimpleDocTemplate(
            str(filename), 
            pagesize=letter,
            leftMargin=0.75 * inch,
            rightMargin=0.75 * inch,
            topMargin=1.2 * inch,
            bottomMargin=1.0 * inch
        )
        
        doc_callback = lambda canvas, doc: _header_footer(canvas, doc, target_url)
        story = []

        # --- Cover Page ---
        if logo_src:
            self._add_image(story, logo_src, width_inch=2.5)
            story.append(Spacer(1, 0.5 * inch))
        else:
            story.append(Spacer(1, 2 * inch))
            
        story.append(Paragraph("Parth Security Report", self.title_style))
        story.append(Paragraph(f"<b>Scan Target:</b> {target_url}", self.subtitle_style))
        story.append(Spacer(1, 0.2 * inch))
        story.append(Paragraph(f"<b>Date:</b> {datetime.now().strftime('%B %d, %Y')}", self.normal_text))
        
        # --- ADDED SCAN OVERVIEW TO COVER PAGE ---
        story.append(Spacer(1, 0.4 * inch))
        story.append(Paragraph("Scan Overview", self.h3_style))
        info_data = [
            ['Target URL:', Paragraph(target_url, self.normal_text)],
            ['Scan Type:', scan_data.get('scan_type', 'N/A')],
            ['Status:', scan_data.get('status', 'N/A')],
        ]
        info_table = Table(info_data, colWidths=[1.8 * inch, 5.2 * inch])
        info_table.setStyle(self.kv_table_style)
        story.append(info_table) 
        story.append(Spacer(1, 0.5 * inch))
        # --- END OF ADDITION ---

        story.append(Paragraph("This document presents the findings from a detailed security scan...", self.normal_text))
        
        story.append(PageBreak())

        # === REMOVED: Table of Contents ===
        # === REMOVED: 1. Executive Summary ===
        # === REMOVED: 2. High-Risk Findings Summary ===
        
        # === 1. Vulnerability Details (Re-numbered from 3) ===
        story.append(Paragraph("1. Vulnerability Details", self.section_header_style))
        story.append(Spacer(1, 0.1 * inch))

        if vulnerabilities:
            technologies = results.get('technologies_by_category', {})
            if technologies:
                story.append(Paragraph("Technologies Detected", self.h3_style))
                tech_data = [['Category', 'Detected Technologies']]
                for category, items in technologies.items():
                    tech_data.append([category, Paragraph(", ".join(items), self.normal_text)])
                tech_table = Table(tech_data, colWidths=[2.2 * inch, 4.8 * inch])
                tech_table.setStyle(self.base_table_style)
                story.append(tech_table)
                story.append(Spacer(1, 0.4 * inch))
                
            story.append(Paragraph("Individual Findings", self.h3_style))
            story.append(Spacer(1, 0.1 * inch))

            for i, vuln in enumerate(vulnerabilities[:50]): # Limit to 50
                severity = vuln.get('severity', 'info').lower()
                title = vuln.get('title', 'Unknown Vulnerability')
                description = escape(vuln.get('description', 'No description provided.')).replace('\n', '<br/>')
                recommendation = escape(vuln.get('recommendation', 'No recommendation available.')).replace('\n', '<br/>')
                
                sev_text = Paragraph(
                    f'<b>{severity.upper()}</b>',
                    ParagraphStyle('SevText', parent=self.normal_text, 
                                   textColor=self.severity_colors.get(severity, self.text_color))
                )

                vuln_data = [
                    [Paragraph(f"<b>{title}</b>", self.normal_text), None], 
                    [Paragraph("<b>Severity</b>", self.normal_text), sev_text],
                    [Paragraph("<b>Description</b>", self.normal_text), Paragraph(description, self.normal_text)],
                    [Paragraph("<b>Mitigation</b>", self.normal_text), Paragraph(recommendation, self.normal_text)],
                ]
                
                if 'evidence' in vuln and vuln['evidence']:
                    vuln_data.append([Paragraph("<b>Evidence</b>", self.normal_text), Paragraph(escape(vuln['evidence']).replace('\n', '<br/>'), self.code_text)])

                vuln_table = Table(vuln_data, colWidths=[1.8 * inch, 5.2 * inch])
                vuln_table.setStyle(TableStyle([
                    ('SPAN', (0, 0), (1, 0)),
                    ('BACKGROUND', (0, 0), (1, 0), self.row_bg_dark), # Refined: Uses new lighter gray
                    ('TEXTCOLOR', (0, 0), (1, 0), self.primary_color),
                    ('BOTTOMPADDING', (0, 0), (1, 0), 10),
                    ('BACKGROUND', (0, 1), (0, -1), self.row_bg_dark), # Refined: Uses new lighter gray
                    ('FONTNAME', (0, 1), (0, -1), 'Helvetica-Bold'),
                    ('ALIGN', (0, 1), (0, -1), 'RIGHT'),
                    ('GRID', (0, 0), (-1, -1), 0.5, self.light_gray), # Refined: Uses new lighter grid
                    ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                    ('TOPPADDING', (0, 0), (-1, -1), 6),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
                    ('LEFTPADDING', (0, 0), (-1, -1), 8),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 8),
                ]))
                
                story.append(vuln_table)
                
                story.append(Paragraph("🤖 <b>AI Analysis</b>", self.ai_heading_style))
                story.append(Paragraph(vuln.get('ai_analysis', 'N/A'), self.ai_analysis_style)) 
                story.append(Spacer(1, 0.25 * inch))
                
        else:
            story.append(Paragraph("✅ No significant vulnerabilities detected.", self.normal_text))
            story.append(Spacer(1, 0.4 * inch))
        
        story.append(Paragraph("End of Report", ParagraphStyle(
            'FooterEnd', parent=self.styles['Normal'], alignment=TA_CENTER, textColor=self.light_gray
        )))

        # Build and save PDF
        try:
            doc.build(story, onFirstPage=doc_callback, onLaterPages=doc_callback)
            print(f"✅ PDF generation complete!")
            print(f"   Saved to: {filename}")
            return str(filename)
        
        except PermissionError as e:
            print(f"--- 💡 PERMISSION ERROR 💡 ---")
            print(f"Error: {e}")
            print(f"\nPython was blocked from saving the file: '{filename}'")
            print("\n👉 HOW TO FIX:")
            print("1. Is the PDF file already open? If yes, CLOSE it and try again.")
            print("2. Do you have 'write' permissions for this folder?")
            print("---------------------------------")
            return None
        except Exception as e:
            print(f"Error building PDF: {e}")
            try:
                story = [Paragraph("PDF Generation Failed", self.title_style),
                         Paragraph(f"An unrecoverable error occurred: {escape(str(e))}", self.normal_text)]
                doc.build(story)
                return str(filename)
            except:
                return None

# --- EXAMPLE USAGE (Uncomment to run) ---
if __name__ == "__main__":
    # Example scan data (replace with your real data)
    mock_scan_data = {
        'target_url': 'https://secure-app.com',
        'scan_type': 'Detailed Scan',
        'status': 'Completed',
        'results': {
            'technologies_by_category': {
                'Web Servers': ['Nginx'],
                'JavaScript Frameworks': ['React']
            },
            'vulnerabilities': [
                {
                    'title': 'Cross-Site Scripting (Reflected)',
                    'severity': 'high',
                    'description': 'The application reflects user input from the "q" parameter, a classic XSS flaw.',
                    'recommendation': 'Encode all user output before rendering in the DOM to mitigate XSS.',
                    'evidence': 'http://secure-app.com/search?q=<script>alert(1)</script>',
                },
                {
                    'title': 'SQL Injection (Blind)',
                    'severity': 'critical',
                    'description': 'The "id" parameter appears to be vulnerable to blind SQL injection, which can lead to data exfiltration.',
                    'recommendation': 'Use parameterized queries (prepared statements) to prevent this.',
                    'evidence': 'id=1 AND 1=1; id=1 AND 1=2',
                    'ai_analysis': 'This is a critical flaw. An attacker could exfiltrate the entire database using time-based or boolean techniques.'
                },
                {
                    'title': 'Missing Security Header: X-Content-Type-Options',
                    'severity': 'low',
                    'description': 'The server does not send the X-Content-Type-Options header, which allows browsers to MIME-sniff the content.',
                    'recommendation': 'Set the X-Content-Type-Options header to "nosniff".',
                    'evidence': 'No X-Content-Type-Options header found in response.',
                }
            ]
        }
    }
    
    print("--- Starting Report Generator ---")
    gen = ReportGenerator()
    gen.generate(
        mock_scan_data, 
        logo_src=None # You can put a URL here, e.g., "http://example.com/logo.png"
    )
    print("---------------------------------")