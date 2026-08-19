import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn
import os

def set_cell_background(cell, fill_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(f'''
        <w:tcMar {nsdecls("w")}>
            <w:top w:w="{top}" w:type="dxa"/>
            <w:bottom w:w="{bottom}" w:type="dxa"/>
            <w:left w:w="{left}" w:type="dxa"/>
            <w:right w:w="{right}" w:type="dxa"/>
        </w:tcMar>
    ''')
    tcPr.append(tcMar)

def add_styled_heading(doc, text, level):
    h = doc.add_heading(text, level=level)
    run = h.runs[0] if h.runs else h.add_run(text)
    if level == 1:
        run.font.size = Pt(16)
        run.font.bold = True
        run.font.color.rgb = RGBColor(15, 23, 42) # Slate 900
        h.paragraph_format.space_before = Pt(16)
        h.paragraph_format.space_after = Pt(6)
    elif level == 2:
        run.font.size = Pt(13)
        run.font.bold = True
        run.font.color.rgb = RGBColor(30, 41, 59) # Slate 800
        h.paragraph_format.space_before = Pt(12)
        h.paragraph_format.space_after = Pt(4)
    elif level == 3:
        run.font.size = Pt(11)
        run.font.bold = True
        run.font.color.rgb = RGBColor(51, 65, 85) # Slate 700
        h.paragraph_format.space_before = Pt(8)
        h.paragraph_format.space_after = Pt(2)
    return h

def add_callout(doc, text, title="NOTE", bg_hex="F1F5F9", border_color="0284C7"):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    tbl.columns[0].width = Inches(6.5)
    
    cell = tbl.cell(0, 0)
    set_cell_background(cell, bg_hex)
    set_cell_margins(cell, top=120, bottom=120, left=180, right=180)
    
    # Left border
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(f'''
        <w:tcBorders {nsdecls("w")}>
            <w:left w:val="single" w:sz="24" w:space="0" w:color="{border_color}"/>
            <w:top w:val="none"/>
            <w:right w:val="none"/>
            <w:bottom w:val="none"/>
        </w:tcBorders>
    ''')
    tcPr.append(borders)
    
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    
    r_title = p.add_run(f"[{title}] ")
    r_title.bold = True
    r_title.font.size = Pt(9.5)
    r_title.font.color.rgb = RGBColor(15, 23, 42)
    
    r_text = p.add_run(text)
    r_text.font.size = Pt(9.5)
    r_text.font.color.rgb = RGBColor(51, 65, 85)
    
    doc.add_paragraph().paragraph_format.space_after = Pt(4)

def format_table_header(row, bg_hex="1E293B"):
    for cell in row.cells:
        set_cell_background(cell, bg_hex)
        set_cell_margins(cell, top=120, bottom=120, left=140, right=140)
        for p in cell.paragraphs:
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            for r in p.runs:
                r.font.bold = True
                r.font.size = Pt(9.5)
                r.font.color.rgb = RGBColor(255, 255, 255)

def format_table_body(table, stripe=True):
    for i, row in enumerate(table.rows[1:]):
        bg = "F8FAFC" if (i % 2 == 1 and stripe) else "FFFFFF"
        for cell in row.cells:
            set_cell_background(cell, bg)
            set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
            for p in cell.paragraphs:
                p.paragraph_format.space_before = Pt(0)
                p.paragraph_format.space_after = Pt(0)
                for r in p.runs:
                    r.font.size = Pt(9)
                    r.font.color.rgb = RGBColor(30, 41, 59)

def build_docx(output_path):
    doc = Document()
    
    # Page setup
    sections = doc.sections
    for section in sections:
        section.top_margin = Inches(0.8)
        section.bottom_margin = Inches(0.8)
        section.left_margin = Inches(0.8)
        section.right_margin = Inches(0.8)

    # Style defaults
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Calibri'
    font.size = Pt(10)
    font.color.rgb = RGBColor(51, 65, 85)

    # Header / Title block
    title_p = doc.add_paragraph()
    title_p.paragraph_format.space_before = Pt(0)
    title_p.paragraph_format.space_after = Pt(2)
    r_title = title_p.add_run("SECURITY AUDIT & PARAMETER HARDENING REPORT")
    r_title.bold = True
    r_title.font.size = Pt(20)
    r_title.font.color.rgb = RGBColor(15, 23, 42)

    sub_p = doc.add_paragraph()
    sub_p.paragraph_format.space_before = Pt(0)
    sub_p.paragraph_format.space_after = Pt(12)
    r_sub = sub_p.add_run("Project: FleetView ERP (fleetview-erp) | Comprehensive Security Review & Defensive Controls")
    r_sub.font.size = Pt(11)
    r_sub.font.color.rgb = RGBColor(100, 116, 139)

    # Metadata Table
    meta_tbl = doc.add_table(rows=4, cols=2)
    meta_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_tbl.columns[0].width = Inches(2.2)
    meta_tbl.columns[1].width = Inches(4.3)
    
    metadata = [
        ("Application Scope", "FleetView ERP — Next.js 16, React 19, Prisma ORM 6, PostgreSQL"),
        ("Audit Type", "Full-Stack Source Code Security Audit & Defensive Parameter Hardening"),
        ("Date of Assessment", "August 2026"),
        ("Primary Modules Reviewed", "Authentication, RBAC Access Controls, Server Actions, API Routes, Telematics Ingestion, Blob Storage"),
    ]
    for i, (k, v) in enumerate(metadata):
        row = meta_tbl.rows[i]
        c0, c1 = row.cells[0], row.cells[1]
        c0.paragraphs[0].add_run(k).bold = True
        c1.paragraphs[0].add_run(v)
        set_cell_background(c0, "F1F5F9")
        set_cell_background(c1, "FFFFFF")
        set_cell_margins(c0, 60, 60, 100, 100)
        set_cell_margins(c1, 60, 60, 100, 100)
        c0.paragraphs[0].runs[0].font.size = Pt(9)
        c1.paragraphs[0].runs[0].font.size = Pt(9)

    doc.add_paragraph().paragraph_format.space_after = Pt(8)

    # 1. Executive Summary
    add_styled_heading(doc, "1. Executive Summary", level=1)
    p = doc.add_paragraph()
    p.add_run(
        "A rigorous security assessment was performed on the FleetView ERP codebase. The application manages "
        "sensitive commercial fleet data including fuel spend, equipment telematics, personnel compliance records, "
        "and financial work orders.\n\n"
        "While several defense-in-depth measures are present (such as parameterized Prisma queries, strong HTTP security "
        "headers in next.config.ts, and page-level permission guards), critical structural vulnerabilities were identified "
        "in session cookie handling and Server Action access controls. Immediate remediation is required to secure administrative "
        "and data manipulation endpoints."
    )

    add_callout(
        doc,
        "Critical Findings: The session cookie (fv_session) currently stores raw, unsigned user IDs enabling trivial account impersonation. "
        "Furthermore, mutating Server Actions (including role assignment, user creation, and user deletion) lack backend authorization checks.",
        title="CRITICAL SECURITY ALERT",
        bg_hex="FEF2F2",
        border_color="DC2626"
    )

    # Vulnerability Summary Table
    add_styled_heading(doc, "Summary of Findings by Severity", level=2)
    vuln_tbl = doc.add_table(rows=1, cols=4)
    vuln_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    vuln_tbl.columns[0].width = Inches(1.2)
    vuln_tbl.columns[1].width = Inches(2.2)
    vuln_tbl.columns[2].width = Inches(2.0)
    vuln_tbl.columns[3].width = Inches(1.1)

    hdr = vuln_tbl.rows[0]
    hdr.cells[0].paragraphs[0].add_run("Severity")
    hdr.cells[1].paragraphs[0].add_run("Vulnerability Description")
    hdr.cells[2].paragraphs[0].add_run("Primary Impact")
    hdr.cells[3].paragraphs[0].add_run("Status")
    format_table_header(hdr)

    findings = [
        ("CRITICAL", "Unsigned Session Cookie (Raw User ID)", "Complete Account Takeover / Impersonation", "Vulnerable"),
        ("CRITICAL", "Unprotected Server Actions (Missing RBAC)", "Arbitrary DB Modification / Privilege Escalation", "Vulnerable"),
        ("HIGH", "Unauthenticated User Registration & Admin Grant", "Rogue Account Creation via saveUser", "Vulnerable"),
        ("HIGH", "Unrestricted File Uploads & Unvalidated MIME", "Malware Hosting / Storage Budget Exhaustion", "Vulnerable"),
        ("HIGH", "Missing Rate Limiting & Brute Force Defenses", "Credential Stuffing & AI Vision Cost Denial", "Vulnerable"),
        ("MEDIUM", "Shared Secret Permitted via URL Query (?key=)", "Credential Leak in Access Logs / Browser History", "Vulnerable"),
        ("MEDIUM", "Plaintext Legacy Password Backward Compatibility", "Credential Exposure in Database Dumps", "Vulnerable"),
        ("MEDIUM", "Tenant/Project Scope Bypasses in CSV Export", "Unauthorized Cross-Project Commercial Data Export", "Vulnerable"),
        ("LOW", "Relaxed CSP Directive ('unsafe-eval')", "Weakened Defense-in-Depth against XSS", "Hardening Req."),
    ]

    for f_sev, f_desc, f_imp, f_stat in findings:
        r = vuln_tbl.add_row()
        r.cells[0].paragraphs[0].add_run(f_sev).bold = True
        if f_sev == "CRITICAL":
            r.cells[0].paragraphs[0].runs[0].font.color.rgb = RGBColor(185, 28, 28)
        elif f_sev == "HIGH":
            r.cells[0].paragraphs[0].runs[0].font.color.rgb = RGBColor(194, 65, 12)
        elif f_sev == "MEDIUM":
            r.cells[0].paragraphs[0].runs[0].font.color.rgb = RGBColor(161, 98, 7)
        r.cells[1].paragraphs[0].add_run(f_desc)
        r.cells[2].paragraphs[0].add_run(f_imp)
        r.cells[3].paragraphs[0].add_run(f_stat)

    format_table_body(vuln_tbl)
    doc.add_paragraph().paragraph_format.space_after = Pt(8)

    # 2. Detailed Technical Findings
    add_styled_heading(doc, "2. Detailed Technical Findings & Attack Vectors", level=1)

    # Finding 1
    add_styled_heading(doc, "2.1 [CRITICAL] Unsigned Session Cookie (Raw User ID)", level=2)
    doc.add_paragraph(
        "File: src/lib/auth.ts (Lines 23–50)\n"
        "Vulnerability Type: Broken Authentication / Session Spoofing\n"
        "CVSS Score: 9.8 (Critical)"
    )
    doc.add_paragraph(
        "Technical Analysis:\n"
        "The application manages authentication state by reading a cookie named 'fv_session'. When authenticating, "
        "the server writes the raw user ID directly into the cookie (e.g. store.set('fv_session', userId)). "
        "Upon subsequent requests, getSession() reads this value and executes db.user.findUnique({ where: { id: uid } }).\n\n"
        "Because there is no cryptographic signature (HMAC) or encryption envelope around the cookie, any user who knows "
        "or enumerates another user's ID (e.g., an Admin or Supervisor ID exposed in audit logs or API responses) can manually "
        "set their cookie in the browser to that ID and completely hijack the target account without credentials."
    )

    # Finding 2
    add_styled_heading(doc, "2.2 [CRITICAL] Unprotected Server Actions (Missing RBAC)", level=2)
    doc.add_paragraph(
        "Files: src/app/(app)/admin/actions.ts, src/app/(app)/entry-actions.ts, src/app/(app)/fuel/actions.ts\n"
        "Vulnerability Type: Broken Object Level Authorization / Missing Server Action Access Controls\n"
        "CVSS Score: 9.1 (Critical)"
    )
    doc.add_paragraph(
        "Technical Analysis:\n"
        "In Next.js App Router, functions marked with 'use server' are exposed as public HTTP POST endpoints. While UI pages "
        "check permissions using requirePage(), the corresponding Server Actions execute database mutations directly without "
        "verifying if the caller is authenticated or holds the required role.\n\n"
        "Specific Examples:\n"
        "• assignRole(userId, roleId): Allows any caller to assign any role (including Admin) to any user ID.\n"
        "• deleteUser(id): Allows any caller to delete user records.\n"
        "• saveRole() / deleteRole(): Allows unauthenticated callers to modify or delete system roles and permissions.\n"
        "• deleteTank(id) / saveCost(): Executes data deletions without validating user permission."
    )

    # Finding 3
    add_styled_heading(doc, "2.3 [HIGH] Unauthenticated User Registration", level=2)
    doc.add_paragraph(
        "File: src/app/(app)/entry-actions.ts (Lines 362–404)\n"
        "Vulnerability Type: Insecure User Registration / Privilege Escalation"
    )
    doc.add_paragraph(
        "Technical Analysis:\n"
        "The saveUser() Server Action creates new users in the database and assigns roles from the supplied form data. "
        "It lacks session validation and admin authorization guards. An external attacker can send a forged POST request "
        "to this server action with role='Admin' and create a fully privileged administrative account."
    )

    # Finding 4
    add_styled_heading(doc, "2.4 [HIGH] Unrestricted File Uploads in Server Actions", level=2)
    doc.add_paragraph(
        "Files: src/app/(app)/fuel/actions.ts (uploadPhoto), src/app/(app)/master/actions.ts\n"
        "Vulnerability Type: Unrestricted File Upload / Storage Resource Exhaustion"
    )
    doc.add_paragraph(
        "Technical Analysis:\n"
        "The uploadPhoto() function uploads files directly to Vercel Blob with public read permissions. It extracts file "
        "extensions using client-supplied filenames (f.name.split('.').pop()) without validating MIME types or verifying "
        "magic byte signatures. It also lacks a strict file size ceiling before buffer conversion."
    )

    # Finding 5
    add_styled_heading(doc, "2.5 [HIGH] Missing Rate Limiting & Denial of Service Protection", level=2)
    doc.add_paragraph(
        "Files: src/app/login/actions.ts, src/app/api/ocr/route.ts, src/app/api/telematics/route.ts\n"
        "Vulnerability Type: Missing Rate Limiting / Resource Exhaustion"
    )
    doc.add_paragraph(
        "Technical Analysis:\n"
        "• Login Endpoint: Does not enforce rate limiting or account lockout, enabling automated credential-stuffing attacks.\n"
        "• AI Vision OCR (/api/ocr): Triggers Google Gemini Vision API calls for odometer and pump reading. Without rate limits, "
        "malicious actors can drive up cloud AI API costs or cause denial of service."
    )

    # Finding 6-8
    add_styled_heading(doc, "2.6 [MEDIUM] Additional Identified Vulnerabilities", level=2)
    doc.add_paragraph(
        "• Shared Secret in Query Parameters: src/lib/auth.ts allows passing ?key=<secret>. Query parameters are logged in web "
        "server access logs, CDN proxies, browser history, and HTTP Referer headers.\n"
        "• Plaintext Password Compatibility: src/lib/auth.ts permits plaintext password verification for legacy records, exposing "
        "unhashed passwords if stored in database rows.\n"
        "• Export API Scope Leaks: src/app/api/export/[key]/route.ts does not apply site/project scoping filters to loss cases, "
        "fuel reconciliation, or attendance reports, allowing site supervisors to extract company-wide commercial data."
    )

    # 3. Recommended Security Parameters
    add_styled_heading(doc, "3. Recommended Security Parameters & Configuration Matrix", level=1)
    doc.add_paragraph(
        "The following parameters should be configured and enforced across the application stack to achieve defense-in-depth:"
    )

    # Parameters Table
    param_tbl = doc.add_table(rows=1, cols=4)
    param_tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    param_tbl.columns[0].width = Inches(1.5)
    param_tbl.columns[1].width = Inches(1.8)
    param_tbl.columns[2].width = Inches(1.8)
    param_tbl.columns[3].width = Inches(1.4)

    p_hdr = param_tbl.rows[0]
    p_hdr.cells[0].paragraphs[0].add_run("Security Parameter")
    p_hdr.cells[1].paragraphs[0].add_run("Recommended Setting")
    p_hdr.cells[2].paragraphs[0].add_run("Target Layer")
    p_hdr.cells[3].paragraphs[0].add_run("Security Benefit")
    format_table_header(p_hdr, bg_hex="0F172A")

    params_data = [
        ("Session Token Format", "HMAC-SHA256 Signed / Encrypted JWT", "Cookie Store (src/lib/auth.ts)", "Tamper-Proof Session"),
        ("Cookie Flags", "httpOnly=true, secure=true, sameSite='lax'", "Set-Cookie Header", "Mitigate XSS & CSRF"),
        ("Session Duration", "maxAge = 259200 (72 Hours max)", "Session Cookie", "Limit Exposure Window"),
        ("Server Action Guard", "requirePermission() / getAccess()", "All Mutating Server Actions", "Strict RBAC Enforcement"),
        ("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload", "HTTP Header (next.config.ts)", "Enforce HTTPS Always"),
        ("X-Frame-Options", "DENY", "HTTP Header", "Clickjacking Protection"),
        ("X-Content-Type-Options", "nosniff", "HTTP Header", "Prevent MIME Sniffing"),
        ("Content-Security-Policy", "default-src 'self'; script-src 'self' (No eval in prod)", "HTTP Header", "Cross-Site Scripting Guard"),
        ("Max File Upload Size", "5 MB (5,242,880 bytes)", "File Upload Handlers", "Storage Denial Protection"),
        ("Allowed Upload MIME", "image/jpeg, image/png, image/webp", "File Upload Handlers", "Reject Executable Files"),
        ("Login Rate Limit", "5 attempts / 60 seconds per IP + Email", "Login Action / Middleware", "Brute-force Mitigation"),
        ("AI OCR Rate Limit", "10 requests / minute per user", "API Route (/api/ocr)", "Denial-of-Wallet Defense"),
        ("Secret Transmission", "Authorization: Bearer <token> ONLY", "API Routes (Telematics/Cron)", "Prevent URL Secret Leak"),
    ]

    for sp_name, sp_set, sp_lay, sp_ben in params_data:
        r = param_tbl.add_row()
        r.cells[0].paragraphs[0].add_run(sp_name).bold = True
        r.cells[1].paragraphs[0].add_run(sp_set)
        r.cells[2].paragraphs[0].add_run(sp_lay)
        r.cells[3].paragraphs[0].add_run(sp_ben)

    format_table_body(param_tbl)
    doc.add_paragraph().paragraph_format.space_after = Pt(8)

    # 4. Remediation Implementation Guide
    add_styled_heading(doc, "4. Remediation Implementation Guide", level=1)

    add_styled_heading(doc, "4.1 Cryptographic Session Signing Implementation", level=2)
    doc.add_paragraph(
        "To prevent cookie tampering, sign the user ID using an HMAC secret stored in environment variables:\n\n"
        "// src/lib/auth.ts\n"
        "import crypto from 'node:crypto';\n\n"
        "const SECRET = process.env.SESSION_SECRET || 'fallback-secret-for-dev-only';\n\n"
        "export function signToken(userId: string): string {\n"
        "  const hmac = crypto.createHmac('sha256', SECRET).update(userId).digest('hex');\n"
        "  return `${userId}.${hmac}`;\n"
        "}\n\n"
        "export function verifyToken(token: string): string | null {\n"
        "  const [userId, hmac] = token.split('.');\n"
        "  if (!userId || !hmac) return null;\n"
        "  const expected = crypto.createHmac('sha256', SECRET).update(userId).digest('hex');\n"
        "  if (crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expected))) {\n"
        "    return userId;\n"
        "  }\n"
        "  return null;\n"
        "}"
    )

    add_styled_heading(doc, "4.2 Standard Server Action Authorization Wrapper", level=2)
    doc.add_paragraph(
        "Wrap all server actions with an authorization assertion before executing business logic:\n\n"
        "// src/lib/access.ts\n"
        "export async function assertPermission(code: string) {\n"
        "  const access = await getAccess();\n"
        "  if (!access) throw new Error('Unauthorized: Please log in.');\n"
        "  if (!access.can(code) && access.group !== 'ADMIN') {\n"
        "    throw new Error(`Forbidden: You lack the required permission (${code}).`);\n"
        "  }\n"
        "  return access;\n"
        "}\n\n"
        "// Example in src/app/(app)/admin/actions.ts\n"
        "export async function assignRole(userId: string, roleId: string) {\n"
        "  await assertPermission('admin.roles');\n"
        "  await db.user.update({ where: { id: userId }, data: { roleId } });\n"
        "  refresh();\n"
        "}"
    )

    # 5. Conclusion & Action Plan
    add_styled_heading(doc, "5. Remediation Action Plan & Verification", level=1)
    doc.add_paragraph(
        "Phase 1 (Immediate — 24 to 48 Hours):\n"
        "1. Implement HMAC cookie signing in src/lib/auth.ts.\n"
        "2. Add assertPermission() guards to all mutating Server Actions in admin, master, costs, and fuel modules.\n"
        "3. Protect saveUser and deleteUser actions with admin-only checks.\n\n"
        "Phase 2 (Within 1 Week):\n"
        "4. Remove ?key= query string support from checkSharedSecret() in favor of Bearer headers.\n"
        "5. Implement file size (<=5MB) and MIME type validation in uploadPhoto().\n"
        "6. Add visibleAssets and byProject scoping to all export queries in /api/export/[key].\n\n"
        "Phase 3 (Within 2 Weeks):\n"
        "7. Integrate rate limiting middleware for /login and /api/ocr endpoints.\n"
        "8. Perform end-to-end regression testing and dependency security audit."
    )

    doc.save(output_path)
    print(f"Report successfully written to {output_path}")

if __name__ == "__main__":
    out = os.path.abspath("FleetView_ERP_Security_Audit_Report.docx")
    build_docx(out)
