# FleetView ERP — Client Trial Handover

**Mahadev Constructions — Vehicle & Fleet Management**

---

## 🌐 App link
**https://fleetview-erp.vercel.app**

Install page (share this with the team / scan to install):
**https://fleetview-erp.vercel.app/install**

## 📲 Install (one app for everyone)
- **Android:** open the link in Chrome → tap **Install App** (or menu ⋮ → Add to Home screen).
- **iPhone:** open the link in **Safari** → **Share** → **Add to Home Screen**.
- It's the **same app** for admin and drivers — the login decides what each person sees.

---

## 🔑 Login credentials

| Role | Email | Password |
|------|-------|----------|
| **Administrator** (full ERP) | `administrator@madevcons.com` | issued separately |
| **Driver** (fuel/repair only) | `driver@mahadev.com` | issued separately |

> Passwords are **not recorded in this document**. The original trial passwords were
> rotated on 2026-07-27 and are no longer valid. Current credentials are handed over
> directly and should be stored in a password manager, not in a file or a chat.
>
> The admin can add and remove logins under **Users & Access**, and assign what each
> role may do under **Roles & Permissions**.

---

## What the Admin can do
- **Owner View (Simple)** — big, plain-language Hindi/English summary with read-aloud (for non-technical owners).
- **Dashboard** — fleet KPIs, costs, status, alerts.
- **Assets & Equipment** — full register (55 real vehicles imported), tap any for a glassmorphism detail card; add/edit/delete.
- **Live Tracking** — real Rajasthan map (Map / Satellite / Hybrid).
- **Fuel Management** — per-vehicle **mileage (km/L, L/hr)**, cost/km, efficiency vs benchmark, **theft detection**, and **where each fill happened** (GPS + map link).
- **Maintenance** — work orders, breakdowns, **predictive breakdown risk**, repaired-part photos (old vs new).
- **Drivers, Compliance, Costs, Reports, Notification Centre** (service reminders + push), **Users & Access**.

## What the Driver sees (simple, illiterate-friendly)
- Big buttons: **डीज़ल भरें** (Add Diesel) and **मरम्मत फोटो** (Repair photos).
- Pick truck → snap **odometer** & **pump** photos → numbers **auto-read by AI** → confirm → done.
- Hindi **voice guidance** at every step; fuel **location captured** automatically.

---

## ✅ What's working in this trial
- Real fleet data (55 vehicles + compliance dates) imported from your Excel sheet.
- AI photo-reading (Google Gemini), fuel mileage + theft analytics, GPS fuel-location, push notifications, installable app (PWA), bcrypt-hashed passwords, role-based access.

## ⚠️ Trial limitations (for the client to know)
- **Sample fuel history** was seeded to demonstrate mileage/theft analytics; real numbers build up as drivers log fills.
- **Vehicle GPS positions** are seeded near Nagaur — true live tracking needs AIS-140 trackers or the device feed (`/api/telematics`).
- **Data is hosted in the US** (Neon DB + Vercel). For production with real company data, recommend India-region hosting + DPDP compliance, MFA, audit log, backups, and a custom domain.
- AI photo-read uses a **free Gemini key** with rate limits — fine for trial volume.

## Recommended next steps for production
1. Change all passwords; add MFA for admin.
2. Custom domain (e.g. fleet.mahadevconstructions.com).
3. India-region data hosting + automated backups (DPDP Act).
4. Connect real GPS trackers.
5. Security review before go-live.

---

*Prepared for trial delivery. Built on Next.js + Vercel + Neon Postgres.*
