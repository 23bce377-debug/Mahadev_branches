# FleetView ERP — Client Handover

**Mahadev Constructions — Fleet & Equipment Management**

---

## 🌐 App link

**https://fleetview-erp.vercel.app**

Install page (share this with the team, or scan to install):
**https://fleetview-erp.vercel.app/install**

## 📲 Install (one app for everyone)

- **Android:** open the link in Chrome → tap **Install App** (or menu ⋮ → Add to Home screen).
- **iPhone:** open the link in **Safari** → **Share** → **Add to Home Screen**.
- It is the **same app** for office and site — the login decides what each person sees.

---

## 🔑 Login

| Role | Email | Password |
|------|-------|----------|
| **Administrator** (full ERP) | `administrator@madevcons.com` | issued separately |

> Passwords are **not written in this document**. They are handed over directly and
> should be kept in a password manager. Add the rest of your team under
> **Users & Access**, and control what each role may do under **Roles & Permissions**.

---

## 📦 What is loaded on day one

| | |
|---|---|
| **64 machines** | 41 vehicles + 23 items of equipment, from your own register |
| **169 compliance documents** | insurance, PUC, permit, fitness — with real policy numbers and expiry dates |
| **2 projects** | ready for you to add sites and allocations |
| **70 preventive-service schedules** | attached to your machines, anchored to their current meters |
| **8 roles** | with permissions and rupee approval limits |
| **19 detection rules** | fuel, hire, meter, compliance and loss-prevention controls |

No sample or dummy transactions. Everything you see is your own data.

---

## ⚠️ What the system found immediately

The moment your fleet was loaded, the compliance engine flagged this:

- **46 of 64 machines are not legally operable today** — a blocking document (RC, insurance,
  fitness, permit or PUC) has either expired or was never recorded.
- **24 documents have already expired.**
- **17 more expire within 30 days.**
- **130 required documents are not on record at all** for machines that should hold them.

That last figure is the important one. An expired document turns red on a screen;
a document that was never entered stays invisible, and its absence quietly reads as
compliance. Start at **Compliance → Compliance Audit** — it lists every machine with
what it is missing.

---

## 🧭 The 18 modules

**Fleet & master data** — Assets & Equipment · Asset Master Data (dual odometer/hour-meter,
completeness scoring) · Sites & Operations (geofences, allocation, mobilisation) · Projects

**Fuel (the flagship)** — Fuel Management · Site Diesel Tanks (ledger + dipstick) ·
Fuel Reconciliation (opening dip + deliveries − issues = expected stock) · Fuel Anomalies

**Production & materials** — Production & Output (trips, tonnes, m³, litres per tonne) ·
Weighbridge Reconciliation (dispatched vs received vs billed)

**Contractors** — Hire & Contractors · Invoice Verification (claimed vs what site logs support)

**Workshop** — Maintenance · Preventive Service (due by km, engine-hours *or* calendar —
whichever comes first) · Tyres & Components (cost per km, legal tread, swap detection)

**People** — Drivers & Operators · Safety & Competency (scores that decay over a year;
assignment blocked without competency) · Personnel Master (attendance, documents)

**Money & control** — Cost, TCO & Profitability (₹/km, ₹/engine-hour, ₹/m³, project margin) ·
Loss Prevention (one scored case queue, tracked to rupees recovered) · Compliance Audit

**Oversight** — Executive Dashboard · Reports & exports (CSV) · Alerts & escalation ·
Roles & Permissions · Audit Log

---

## ▶️ Suggested first hour

1. **Compliance → Compliance Audit.** Deal with the 46 machines that cannot legally go out.
2. **Users & Access.** Add your fleet manager, finance, workshop and site staff.
   Assign roles under **Roles & Permissions**.
3. **Drivers & Operators.** Add your drivers, then link each login to its person record
   (Roles & Permissions → Person Record). The driver app shows nothing until that link exists.
4. **Asset Master Data.** Add acquisition costs — until then, depreciation and cost-per-tonne
   report zero for the whole fleet.
5. **Site Diesel Tanks.** Add your tanks and take an opening dip. Fuel reconciliation starts
   from the first dip.

---

## 🔒 Security

- Passwords are bcrypt-hashed; the original trial passwords were rotated and no longer work.
- HTTPS enforced (HSTS), clickjacking blocked, strict content-security policy.
- Data export requires an explicit permission and is written to the audit log.
- Every role change, deletion and export is recorded in **Audit Log** and is append-only.

---

## ⚠️ Before real money depends on it

1. **Automated backups.** The database currently has none — backups are taken manually.
   Move to a plan with daily backups (and India-region hosting for DPDP) before the fleet
   depends on this system.
2. **Custom domain**, e.g. `fleet.mahadevconstructions.com`.
3. **Multi-factor authentication** for the administrator account.
4. **GPS positions are not live.** Tracking needs AIS-140 devices or a feed into
   `/api/telematics`. Until then the map shows last-known positions only.
5. **AI photo-reading** runs on a free, rate-limited key — fine for current volume,
   needs a paid key at scale.

---

*Built on Next.js, Prisma and PostgreSQL. Deployed on Vercel.*
