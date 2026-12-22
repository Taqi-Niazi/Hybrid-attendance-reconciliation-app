# PW Skills Offline Course Attendance Portal

NIRMAN Staff Hackathon · Automation & Productivity · Academic Operations

Automated hybrid attendance reconciliation and student identification for all centres.
Google Meet's central attendance sheet goes in once. Every centre gets its own register, with
online and offline learners together, and faculty only answer the questions a machine cannot settle.

## Run it

No install and no build step.

1. Unzip the folder.
2. Open `index.html` in Chrome or Edge.

To serve it on a local network instead: `python3 -m http.server 8080` inside this folder, then open
`http://localhost:8080`. The page loads fonts from Google Fonts when online and falls back to system fonts offline.

## Sign in

| Role | Email | Password |
|---|---|---|
| Admin | `admin@pwskills.demo` | `Admin@123` |
| Faculty (one per centre) | `faculty.noida@pwskills.demo`, `faculty.lucknow@...`, `faculty.patna@...`, `faculty.pune@...` | `Faculty@123` |

Change these before real use: sign in as admin, open **Users**, create your own admin and faculty accounts
(a temporary password is shown once and must be changed at first sign-in), then disable or remove the demo accounts.

- **Admin** manages courses, batches, centres, learners, class schedule and users, sees every centre, and can open or reopen any register.
- **Faculty** sees only their own centre: Take attendance, Attendance log, Insights and Learners.

## How it is used

1. **Set up (admin).** Courses & batches → Learners (name, email, phone, campus, roll no.) → Class schedule.
   Only scheduled class days appear in the attendance portal.
2. **After a class.** Take attendance → pick course, batch and class → upload the Meet attendance CSV (or paste it).
   Google Meet exports ("First name, Last name, Email, Duration, Time joined, Time exited") are read directly,
   including masked emails and an extra column holding the real email.
3. **Matching.** Each Meet row is matched in this order: remembered answer → email → masked-email pattern + name → exact name → near name.
   Rows that belong to other centres are skipped. Staff accounts, centre screens and note-taker bots are grouped
   and can be ignored once for all centres.
4. **Decisions.** Names shared by several learners, typos and unknown accounts are shown to faculty with phone and email.
   Each answer is remembered, so the same person is not asked about again.
5. **Register.** Mark Present / Late / Absent and Online / Offline. Use **+ Present offline** for in-person learners.
   Any mark can be edited, and **Reset** returns it to the Meet value.
6. **Submit.** Submit the centre's register. **Reopen register** unlocks it for corrections.
7. **Monitor.** Dashboard (admin), Attendance log (search by date, batch, course, centre, learner) and Insights
   (attendance % by course, batch, centre and learner).

Rules (editable under Courses & batches): late after 10 minutes; present if online for at least 50% of the class.

## Adding learners

Learners → *Paste many learners at once*. Paste from Excel or Google Sheets, a CSV, or plain lines such as
`Rohit Verma, Noida, 9876543210`. Only **name** and **campus** are required. A missing phone, email or roll number is
allowed and flagged. Roll numbers are generated when absent. A preview shows warnings before anything is saved.

Try it with `sample-data/learners-sample.csv` and `sample-data/meet-attendance-sample.csv`.

## Data storage and backup

All data, including accounts, is stored in the browser (localStorage) of whoever opens the portal.
Nothing is sent to a server. Two things follow:

- Each browser has its own copy of the data. Centres do not yet see each other's changes live.
- Sign-in is an access screen for demonstration. Anyone with access to the browser's storage could change it.

**Courses & batches → Backup and restore** copies all data and accounts as text, and restores it into another copy of the portal.
Treat the text as private: it includes password hashes.

## For launch

A shared database and server-side sign-in are needed so 20–50 users across centres see the same data:
PW Skills Google sign-in with role and centre kept server-side, a shared database, reading the Meet sheet directly
from Google Sheets, Excel/Sheets export of registers, and a change history of edits.
The matching engine, register logic and screens in `js/app.js` are written to be reused with that backend.

## Project layout

```
index.html              page shell
css/styles.css          styles (light and dark themes)
js/app.js               all application logic
sample-data/            sample learner list and Meet sheet
docs/                   4-page overview PDF
```
# Hybrid-attendance-reconciliation-app
