"use strict";
/* ---------- helpers ---------- */
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uid = () => Math.random().toString(36).slice(2, 9);
const pad = (n) => String(n).padStart(2, "0");
const fmtT = (m) =>
  m == null ? "–" : pad(Math.floor(m / 60)) + ":" + pad(m % 60);
const fmtD = (d) => {
  try {
    return new Date(d + "T00:00:00").toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch (e) {
    return d;
  }
};
const TODAY = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
})();
const hash = (s) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
function lev(a, b) {
  const m = a.length,
    n = b.length;
  if (!m) return n;
  if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++)
      c[j] = Math.min(
        p[j] + 1,
        c[j - 1] + 1,
        p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    p = c;
  }
  return p[n];
}
function similar(a, b) {
  if (!a || !b || a === b) return false;
  if (Math.min(a.length, b.length) >= 5 && lev(a, b) <= 2) return true;
  const ta = a.split(" "),
    tb = b.split(" ");
  if (ta.length >= 2 && tb.length >= 2) {
    const pre = (x, y) => x.every((t) => y.some((u) => u.startsWith(t)));
    if (pre(ta, tb) || pre(tb, ta)) return true;
  }
  return false;
}
function parseCSV(t, d = ",") {
  const rows = [];
  let r = [],
    c = "",
    q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) {
      r.push(c);
      c = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      r.push(c);
      c = "";
      if (r.some((x) => x.trim() !== "")) rows.push(r);
      r = [];
    } else c += ch;
  }
  r.push(c);
  if (r.some((x) => x.trim() !== "")) rows.push(r);
  return rows;
}
const csvCell = (v) => {
  v = String(v == null ? "" : v);
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};
function parseTime(s) {
  const m = String(s || "").match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
  if (!m) return null;
  let h = +m[1];
  const ap = (m[3] || "").toUpperCase();
  if (ap === "PM" && h < 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return h * 60 + +m[2];
}
function parseDur(s) {
  s = String(s || "").trim();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(+s);
  let sec = 0,
    hit = false;
  for (const m of s.matchAll(
    /(\d+(?:\.\d+)?)\s*(h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?|s(?:ec(?:ond)?s?)?)\b/gi,
  )) {
    hit = true;
    const v = +m[1],
      u = m[2][0].toLowerCase();
    sec += u === "h" ? v * 3600 : u === "m" ? v * 60 : v;
  }
  if (hit) return Math.round(sec / 60);
  const c = s.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (c) return +c[1] * 60 + +c[2];
  return null;
}

/* ---------- state ---------- */
const KEY = "nirman-attendance-v1";
let S, V;
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
}
function load() {
  try {
    const t = localStorage.getItem(KEY);
    if (t) return JSON.parse(t);
  } catch (e) {}
  return null;
}
function curTheme() {
  const t = document.documentElement.getAttribute("data-theme");
  return (
    t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );
}
try {
  const t = localStorage.getItem(KEY + "-theme");
  if (t) document.documentElement.setAttribute("data-theme", t);
} catch (e) {}
function toast(m, ms) {
  const t = $("#toast");
  t.textContent = m;
  t.classList.add("on");
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove("on"), ms || 2600);
}

/* ---------- dummy data (replace with real data via the Learners import) ---------- */
function seed() {
  const s = {
    settings: { late: 10, minPct: 50 },
    centres: ["Noida", "Lucknow", "Patna", "Pune"],
    courses: [],
    batches: [],
    learners: [],
    classes: [],
    meet: {},
    edits: {},
    memory: {},
    final: {},
  };
  s.courses = [
    { id: "c1", name: "Data Science with Gen AI" },
    { id: "c2", name: "Full Stack Web Development" },
  ];
  s.batches = [
    { id: "b1", courseId: "c1", name: "DSGA Dec 2026", start: "2026-11-30" },
    { id: "b2", courseId: "c2", name: "FSWD Dec 2026", start: "2026-12-01" },
  ];
  const code = { Noida: "NOI", Lucknow: "LKO", Patna: "PAT", Pune: "PUN" };
  const ds = {
    Noida: [
      "Aman Sharma",
      "Riya Kapoor",
      "Karan Malhotra",
      "Priya Singh",
      "Neha Verma",
      "Rohit Verma",
    ],
    Lucknow: [
      "Priya Singh",
      "Ankit Mishra",
      "Sneha Gupta",
      "Faizan Ali",
      "Divya Tiwari",
      "Rahul Kumar",
    ],
    Patna: [
      "Rahul Kumar",
      "Abhishek Jha",
      "Pooja Kumari",
      "Sourav Raj",
      "Nisha Kumari",
      "Vikash Yadav",
    ],
    Pune: [
      "Aman Sharma",
      "Sakshi Patil",
      "Omkar Deshmukh",
      "Tanvi Kulkarni",
      "Rohan Joshi",
      "Meera Nair",
    ],
  };
  const fs = {
    Noida: ["Isha Arora", "Dev Chauhan"],
    Lucknow: ["Zoya Khan", "Harsh Vardhan"],
    Patna: ["Ritu Raj", "Manish Anand"],
    Pune: ["Kavya Rao", "Yash Bhosale"],
  };
  const add = (b, pre, map) => {
    for (const c of s.centres)
      map[c].forEach((n, i) => {
        const roll = `${pre}-${code[c]}-${pad(i + 1)}`;
        const h = hash(roll);
        s.learners.push({
          id: "l" + roll.replace(/-/g, ""),
          batchId: b,
          name: n,
          roll,
          centre: c,
          phone: "9" + String(100000000 + (h % 900000000)),
          email:
            n.toLowerCase().replace(/[^a-z]/g, "") +
            (10 + (h % 89)) +
            "@gmail.com",
        });
      });
  };
  add("b1", "DS", ds);
  add("b2", "FS", fs);
  const noMail = s.learners.find((l) => l.roll === "DS-LKO-05");
  noMail.email = "";
  s.learners.find((l) => l.roll === "DS-PAT-06").phone = "";
  const topics = [
    "Python refresher",
    "Pandas and EDA",
    "Statistics basics",
    "Intro to ML",
    "Regression models",
    "Classification",
    "Prompt engineering",
  ];
  [
    "2026-12-02",
    "2026-12-04",
    "2026-12-07",
    "2026-12-09",
    "2026-12-11",
    "2026-12-14",
    "2026-12-16",
  ].forEach((d, i) =>
    s.classes.push({
      id: "k1" + i,
      batchId: "b1",
      date: d,
      start: 600,
      end: 720,
      topic: topics[i],
    }),
  );
  const t2 = [
    "HTML and CSS",
    "JavaScript basics",
    "DOM and events",
    "React intro",
    "APIs",
  ];
  [
    "2026-12-01",
    "2026-12-03",
    "2026-12-08",
    "2026-12-10",
    "2026-12-15",
  ].forEach((d, i) =>
    s.classes.push({
      id: "k2" + i,
      batchId: "b2",
      date: d,
      start: 1080,
      end: 1200,
      topic: t2[i],
    }),
  );
  return s;
}
/* A made-up Meet export for a class, so the matching logic can be tried. clean=true gives a tidy sheet. */
function genMeet(cls, clean) {
  const L = S.learners.filter((l) => l.batchId === cls.batchId);
  const v = +cls.date.slice(-2);
  const rows = [];
  const T = (m) => fmtT(m);
  const add = (name, email, j, l) =>
    rows.push({ name, email, join: j, leave: l, mins: l - j });
  const sp = {};
  if (!clean && cls.batchId === "b1")
    Object.assign(sp, {
      "DS-NOI-01": "aman",
      "DS-PUN-01": "aman2",
      "DS-NOI-04": "priya",
      "DS-LKO-03": "sneha",
      "DS-PAT-01": "rahul",
      "DS-NOI-06": "rohit",
      "DS-NOI-03": "short",
      "DS-NOI-02": "rejoin",
      "DS-PAT-03": "pooja",
      "DS-NOI-05": "late",
      "DS-LKO-06": "absent",
    });
  L.forEach((l, i) => {
    const j = cls.start + ((i * 3 + v) % 7),
      e = cls.end - ((i + v) % 5);
    const k = sp[l.roll];
    if (k === "absent") return;
    if (!k && (i + v) % 5 === 2) return;
    if (k === "aman") add("Aman Sharma", "aman.s.official@gmail.com", j, e);
    else if (k === "aman2")
      add("Aman Sharma", "amansharma.pune@gmail.com", cls.start + 27, e);
    else if (k === "priya") add("Priya Singh", "", j, e);
    else if (k === "sneha") add("Sneha Gupt", "sneha.g.9@gmail.com", j, e);
    else if (k === "rahul") add("Rahul Kumar", "", j, e);
    else if (k === "rohit") add("Rohit Verma", "rohitv.home@gmail.com", j, e);
    else if (k === "short") add(l.name, l.email, cls.start + 2, cls.start + 24);
    else if (k === "rejoin") {
      add(l.name, l.email, cls.start + 3, cls.start + 41);
      add(l.name, l.email, cls.start + 49, cls.end);
    } else if (k === "pooja") add("Pooja K", "", j, e);
    else if (k === "late") add(l.name, l.email, cls.start + 14, cls.end);
    else add(l.name, l.email, j, e);
  });
  if (!clean) {
    add(
      "Aditi Rao (Mentor)",
      "aditi.rao@pwskills.example",
      cls.start - 5,
      cls.end + 4,
    );
    add("Guest user", "", cls.start + 15, cls.start + 60);
  }
  return rows.map((r) => ({ ...r, join: r.join, leave: r.leave }));
}

/* ---------- matching engine ---------- */
function maskMatch(mask, email) {
  if (!email) return false;
  const [ml, md] = mask.toLowerCase().split("@"),
    [el, ed] = email.toLowerCase().split("@");
  if (!md || !ed || ml.length !== el.length) return false;
  for (let i = 0; i < ml.length; i++)
    if (ml[i] !== "*" && ml[i] !== el[i]) return false;
  return new RegExp(
    "^" +
      md
        .split("*")
        .map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
        .join(".*") +
      "$",
  ).test(ed);
}
const nameCompat = (a, b) =>
  a === b ||
  similar(a, b) ||
  a.split(" ").some((t) => t.length >= 3 && b.split(" ").includes(t));
function aggregate(rows) {
  const m = new Map();
  for (const r of rows) {
    const em = (r.real || r.email || "").toLowerCase().trim(),
      masked = em.includes("*");
    const key =
      em && !masked ? em : em ? em + "|" + norm(r.name) : "n:" + norm(r.name);
    let a = m.get(key);
    if (!a) {
      a = {
        key,
        name: r.name,
        email: (r.real || r.email || "").trim(),
        mins: 0,
        join: null,
        leave: null,
      };
      m.set(key, a);
    }
    a.mins += r.mins || 0;
    if (r.join != null)
      a.join = a.join == null ? r.join : Math.min(a.join, r.join);
    if (r.leave != null)
      a.leave = a.leave == null ? r.leave : Math.max(a.leave, r.leave);
  }
  return [...m.values()];
}
function resolve(a, L, centre) {
  const mine = (l) =>
    l.centre === centre ? { type: "matched", learner: l } : { type: "other" };
  const mem = S.memory[a.key];
  if (mem && mem.ignoreAll) return { type: "other" };
  if (mem && mem.learnerId) {
    const l = L.find((x) => x.id === mem.learnerId);
    if (l) {
      const r = mine(l);
      r.how = "learned";
      return r;
    }
  }
  if (S.memory[a.key + "@" + centre]?.ignore) return { type: "other" };
  const n = norm(a.name);
  if (a.email && !a.email.includes("*")) {
    const l = L.find(
      (x) => x.email && x.email.toLowerCase() === a.email.toLowerCase(),
    );
    if (l) {
      const r = mine(l);
      r.how = "email";
      return r;
    }
  }
  if (a.email && a.email.includes("*")) {
    const nm = L.filter(
      (l) => maskMatch(a.email, l.email) && nameCompat(n, norm(l.name)),
    );
    if (nm.length === 1) {
      const r = mine(nm[0]);
      r.how = "email";
      return r;
    }
  }
  const exact = L.filter((l) => norm(l.name) === n);
  if (exact.length) {
    const m = exact.filter((l) => l.centre === centre);
    if (!m.length) return { type: "other" };
    if (exact.length === 1)
      return { type: "matched", learner: m[0], how: "name" };
    return {
      type: "ask",
      kind: "duplicate",
      candidates: m,
      others: [
        ...new Set(
          exact.filter((l) => l.centre !== centre).map((l) => l.centre),
        ),
      ],
    };
  }
  const fz = L.filter((l) => similar(n, norm(l.name)));
  if (fz.length) {
    const m = fz.filter((l) => l.centre === centre);
    return m.length
      ? { type: "ask", kind: "fuzzy", candidates: m, others: [] }
      : { type: "other" };
  }
  if (
    (/@pw\.live$/i.test(a.email) ||
      /note ?taker|recorder|fireflies|otter\.ai|\bbot\b/i.test(a.name)) &&
    !(V.notStaff || {})[a.key]
  )
    return { type: "ask", kind: "staff", candidates: [], others: [] };
  return {
    type: "ask",
    kind: "unknown",
    candidates: L.filter((l) => l.centre === centre),
    others: [],
  };
}
function compute(classId, centre) {
  const cls = S.classes.find((c) => c.id === classId);
  if (!cls) return null;
  const L = S.learners.filter((l) => l.batchId === cls.batchId),
    mine = L.filter((l) => l.centre === centre);
  const len = cls.end - cls.start,
    minNeeded = (len * S.settings.minPct) / 100;
  const fin = S.final[classId + "|" + centre];
  if (fin) {
    const byId = Object.fromEntries(S.learners.map((l) => [l.id, l]));
    return {
      cls,
      len,
      submitted: fin.at,
      pending: [],
      hasMeet: !!S.meet[classId],
      rows: fin.rows
        .filter((r) => byId[r.id])
        .map((r) => ({ ...r, l: byId[r.id] })),
    };
  }
  const meet = S.meet[classId],
    data = {},
    pending = [];
  if (meet)
    for (const a of aggregate(meet.rows)) {
      const r = resolve(a, L, centre);
      if (r.type === "matched") {
        const d =
          data[r.learner.id] ||
          (data[r.learner.id] = {
            mins: 0,
            join: null,
            leave: null,
            how: r.how,
          });
        d.mins += a.mins;
        if (a.join != null)
          d.join = d.join == null ? a.join : Math.min(d.join, a.join);
        if (a.leave != null)
          d.leave = d.leave == null ? a.leave : Math.max(d.leave, a.leave);
      } else if (r.type === "ask") pending.push({ agg: a, ...r });
    }
  const rows = mine.map((l) => {
    const d = data[l.id],
      e = S.edits[classId + "|" + l.id],
      flags = [];
    let status = "A";
    if (d) {
      const late = d.join != null && d.join - cls.start > S.settings.late,
        short = d.mins < minNeeded;
      status = short ? "A" : late ? "L" : "P";
      if (late) flags.push("late");
      if (short) flags.push("short");
    }
    if (e && e.status) status = e.status;
    const mode =
      status === "A" ? null : (e && e.mode) || (d ? "online" : "offline");
    return {
      id: l.id,
      l,
      status,
      mode,
      join: d ? d.join : null,
      leave: d ? d.leave : null,
      mins: d ? d.mins : 0,
      source: d ? "meet" : status !== "A" ? "manual" : "none",
      how: d ? d.how : null,
      edited: !!e,
      flags,
    };
  });
  return { cls, len, rows, pending, hasMeet: !!meet, submitted: null };
}
const counts = (rows) => ({
  total: rows.length,
  present: rows.filter((r) => r.status !== "A").length,
  late: rows.filter((r) => r.status === "L").length,
  absent: rows.filter((r) => r.status === "A").length,
  online: rows.filter((r) => r.mode === "online").length,
  offline: rows.filter((r) => r.mode === "offline").length,
});
function finalize(classId, centre) {
  const c = compute(classId, centre);
  if (!c) return;
  S.final[classId + "|" + centre] = {
    at: Date.now(),
    rows: c.rows.map((r) => ({
      id: r.id,
      status: r.status,
      mode: r.mode,
      join: r.join,
      leave: r.leave,
      mins: r.mins,
      source: r.source,
      edited: r.edited,
      flags: r.flags,
    })),
  };
}

/* ---------- seeding past sessions so the log and dashboard are not empty ---------- */
function seedHistory() {
  const by = (d) => S.classes.find((c) => c.batchId === "b1" && c.date === d);
  for (const [d, centres] of [
    ["2026-12-04", S.centres],
    ["2026-12-07", S.centres],
    ["2026-12-09", ["Noida", "Lucknow"]],
  ]) {
    const c = by(d);
    S.meet[c.id] = {
      rows: genMeet(c, true),
      fileName: "meet-attendance-" + d + ".csv",
      at: Date.now(),
    };
    for (const ce of centres) {
      const co = compute(c.id, ce);
      co.rows
        .filter((r) => r.status === "A" && hash(r.id + d) % 2 === 0)
        .forEach((r) => {
          S.edits[c.id + "|" + r.id] = { status: "P", mode: "offline" };
        });
      finalize(c.id, ce);
    }
  }
  const c = by("2026-12-09");
  S.edits[c.id + "|lDSPUN03"] = { status: "P", mode: "offline" };
}

/* ---------- context ---------- */
const batchesOf = (cid) => S.batches.filter((b) => b.courseId === cid);
const classesOf = (bid) =>
  S.classes
    .filter((c) => c.batchId === bid)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
function defClass(bid) {
  const cs = classesOf(bid);
  if (!cs.length) return "";
  return (
    cs.find((c) => c.date === TODAY) ||
    [...cs].reverse().find((c) => c.date <= TODAY) ||
    cs[0]
  ).id;
}
function fixCtx() {
  if (!S.courses.find((c) => c.id === V.courseId))
    V.courseId = S.courses[0]?.id || "";
  if (!S.batches.find((b) => b.id === V.batchId && b.courseId === V.courseId))
    V.batchId = batchesOf(V.courseId)[0]?.id || "";
  if (!S.classes.find((c) => c.id === V.classId && c.batchId === V.batchId))
    V.classId = defClass(V.batchId);
}
const isAdmin = () => V.role === "admin";
const centre = () =>
  isAdmin()
    ? V.centre && S.centres.includes(V.centre)
      ? V.centre
      : S.centres[0]
    : V.role;
const opt = (items, sel, f) =>
  items
    .map(
      (x) =>
        `<option value="${esc(x.id ?? x)}"${(x.id ?? x) === sel ? " selected" : ""}>${esc(f ? f(x) : x)}</option>`,
    )
    .join("");
function ctxBar(o = {}) {
  const cs = classesOf(V.batchId);
  return `<div class="row">
   <label class="f">Course<select data-chg="course">${opt(S.courses, V.courseId, (c) => c.name)}</select></label>
   <label class="f">Batch<select data-chg="batch">${opt(batchesOf(V.courseId), V.batchId, (b) => b.name)}</select></label>
   ${o.cls ? `<label class="f">Class session<select data-chg="class">${cs.length ? opt(cs, V.classId, (c) => `${fmtD(c.date)} · ${fmtT(c.start)}–${fmtT(c.end)} · ${c.topic || "Session"}`) : "<option>No classes scheduled</option>"}</select></label>` : ""}
   ${o.centre && isAdmin() ? `<label class="f">Centre<select data-chg="centre">${opt(S.centres, centre())}</select></label>` : ""}
   ${o.centre && !isAdmin() ? `<span class="pill acc" style="align-self:center">Centre: ${esc(V.role)}</span>` : ""}
  </div>`;
}

/* ---------- pages ---------- */
const PAGES_ADMIN = [
  ["dashboard", "Dashboard"],
  ["insights", "Insights"],
  ["attendance", "Take attendance"],
  ["log", "Attendance log"],
  ["learners", "Learners"],
  ["schedule", "Class schedule"],
  ["setup", "Courses & batches"],
  ["users", "Users"],
];
const PAGES_FAC = [
  ["attendance", "Take attendance"],
  ["log", "Attendance log"],
  ["insights", "Insights"],
  ["learners", "Learners"],
];
const pill = (s) =>
  s === "P"
    ? '<span class="pill ok">Present</span>'
    : s === "L"
      ? '<span class="pill warn">Late</span>'
      : '<span class="pill bad">Absent</span>';

function pgAttendance() {
  fixCtx();
  const ce = centre();
  const cls = S.classes.find((c) => c.id === V.classId);
  let h = `<div class="card"><header><div><h1>Take attendance</h1><p>Load the Meet sheet, settle any doubtful names, then check the register for your centre.</p></div></header>${ctxBar({ cls: 1, centre: 1 })}</div>`;
  if (!cls)
    return (
      h +
      `<div class="card"><div class="empty">No class is scheduled for this batch yet. An admin can add sessions under Class schedule.</div></div>`
    );
  const co = compute(cls.id, ce),
    meet = S.meet[cls.id],
    locked = !!co.submitted;
  /* step 1 */
  h += `<div class="card"><header><div><span class="step">Step 1</span><h2>Google Meet sheet</h2><p>One central sheet per class. It is shared by every centre.</p></div>
   <div class="row">${meet ? `<button data-act="removeMeet">Remove sheet</button>` : ""}<button data-act="loadSample">Load sample Meet sheet</button><label class="f"><span class="small">Upload CSV</span><input type="file" accept=".csv,.tsv,.txt" data-chg="file" id="meetfile"></label></div></header>
   ${
     meet
       ? `<div class="stats"><div class="stat"><b>${meet.rows.length}</b><span>rows in sheet</span></div><div class="stat"><b>${aggregate(meet.rows).length}</b><span>distinct people</span></div><div class="stat"><span>${esc(meet.fileName || "pasted sheet")}<br>loaded ${new Date(meet.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span></div></div>
   ${fitBanner(cls, meet)}<details style="margin-top:10px"><summary>View raw sheet</summary><div class="tw" style="margin-top:8px;max-height:260px;overflow:auto"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Left</th><th>Minutes</th></tr></thead><tbody>${meet.rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="mono">${esc(r.real || r.email) || '<span class="muted">none</span>'}</td><td class="mono">${fmtT(r.join)}</td><td class="mono">${fmtT(r.leave)}</td><td class="mono">${r.mins}</td></tr>`).join("")}</tbody></table></div></details>`
       : `<div class="empty">No sheet yet for ${fmtD(cls.date)}. Upload the Meet export, or load the sample to try the flow.</div>`
   }
   <details style="margin-top:10px"><summary>Paste CSV text instead</summary><div class="stack" style="margin-top:8px"><textarea id="pasteBox" rows="5" placeholder="Full name,Email,Duration,Time joined,Time exited&#10;Riya Kapoor,riya@example.com,115 min,10:02,11:57"></textarea><div><button data-act="usePaste">Use pasted sheet</button></div></div></details></div>`;
  /* step 2 */
  if (!locked && meet) {
    h += `<div class="card"><header><div><span class="step">Step 2</span><h2>Needs your decision ${co.pending.length ? `<span class="pill warn">${co.pending.length}</span>` : ""}</h2><p>Your answer is remembered, so the same person is not asked again in later classes.</p></div></header>`;
    h += co.pending.length
      ? `<div class="stack">${pendingHtml(co.pending, ce)}</div>`
      : `<div class="banner" style="background:var(--soft);color:var(--muted)">Nothing to resolve. Every name in the sheet is matched or belongs to another centre.</div>`;
    h += `</div>`;
  }
  /* step 3 */
  const c = counts(co.rows);
  const miss = co.rows.filter((r) => !r.l.email || !r.l.phone);
  h += `<div class="card"><header><div><span class="step">Step ${meet && !locked ? 3 : 2}</span><h2>Register · ${esc(ce)}</h2><p>${fmtD(cls.date)}, ${fmtT(cls.start)}–${fmtT(cls.end)}. Late after ${S.settings.late} min. Present needs at least ${Math.round((co.len * S.settings.minPct) / 100)} min online.</p></div>
   <div class="row"><button data-act="copyReg">Copy as CSV</button>${locked ? `<button data-act="reopen">Reopen register</button>` : `<button class="pri" data-act="submit"${co.pending.length ? ' disabled title="Resolve the decisions in step 2 first"' : ""}>Submit register</button>`}</div></header>
   ${locked ? `<div class="banner" style="margin-bottom:12px"><span>Submitted ${new Date(co.submitted).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. Reopen it to make changes.</span></div>` : ""}
   ${!locked && co.pending.length ? `<div class="banner" style="background:var(--warn-soft);color:var(--warn);margin-bottom:12px">${co.pending.length} name${co.pending.length > 1 ? "s" : ""} still need a decision above. Submitting is blocked until then.</div>` : ""}
   <div class="stats" style="margin-bottom:12px"><div class="stat"><b>${c.present}/${c.total}</b><span>present</span></div><div class="stat"><b>${c.late}</b><span>late</span></div><div class="stat"><b>${c.absent}</b><span>absent</span></div><div class="stat"><b>${c.online}</b><span>online</span></div><div class="stat"><b>${c.offline}</b><span>offline</span></div>${miss.length ? `<div class="stat"><b>${miss.length}</b><span>missing phone or email</span></div>` : ""}</div>
   <div class="tw"><table><thead><tr><th>Roll no.</th><th>Learner</th><th>Status</th><th>Attended</th><th>Meet time</th><th>Notes</th><th></th></tr></thead><tbody>
   ${co.rows.length ? co.rows.map((r) => regRow(r, locked)).join("") : `<tr><td colspan="7"><div class="empty">No learners from ${esc(ce)} in this batch. Add them under Learners.</div></td></tr>`}
   </tbody></table></div></div>`;
  if (V.csvOut)
    h += `<div class="card"><header><h2>Copy this text</h2><button data-act="closeCsv">Close</button></header><textarea id="csvOut" rows="8" readonly>${esc(V.csvOut)}</textarea></div>`;
  return h;
}
function pendingHtml(pending, ce) {
  const staff = pending.filter((p) => p.kind === "staff"),
    rest = pending.filter((p) => p.kind !== "staff");
  let h = "";
  if (staff.length)
    h += `<div class="dcard dk"><div><b>${staff.length} account${staff.length > 1 ? "s" : ""} look like PW staff, centre screens or bots</b></div><div class="small">These are not learners: @pw.live addresses and note-taker bots. Ignore them once and the portal remembers, for every centre and every class.</div>
   <details><summary>See the ${staff.length}</summary><div class="tw" style="margin-top:8px;background:var(--surface)"><table><tbody>${staff.map((p) => `<tr><td><b>${esc(p.agg.name)}</b><br><span class="mono small muted">${esc(p.agg.email) || "no email"}</span></td><td class="mono small">${fmtT(p.agg.join)}–${fmtT(p.agg.leave)} · ${p.agg.mins}m</td><td><button class="sm" data-act="notStaff" data-key="${esc(p.agg.key)}">Actually a learner</button></td></tr>`).join("")}</tbody></table></div></details>
   <div><button class="pri sm" data-act="ignoreAllStaff">Ignore all ${staff.length}</button></div></div>`;
  return h + rest.map((p) => decisionCard(p, ce)).join("");
}
function fitBanner(cls, meet) {
  const J = meet.rows
      .map((r) => r.join)
      .filter((x) => x != null)
      .sort((a, b) => a - b),
    X = meet.rows
      .map((r) => r.leave)
      .filter((x) => x != null)
      .sort((a, b) => a - b);
  if (J.length < 3 || !X.length) return "";
  const mj = J[J.length >> 1],
    mx = X[X.length >> 1];
  if (mj >= cls.start - 30 && mj <= cls.end && mx > cls.start) return "";
  const s = Math.floor(mj / 30) * 30,
    e = Math.max(s + 30, Math.round(mx / 30) * 30);
  return `<div class="banner" style="margin-top:12px;background:var(--warn-soft);border:1px solid var(--ink)"><span>Most people in this sheet joined around ${fmtT(mj)}, but this class is set to ${fmtT(cls.start)}–${fmtT(cls.end)}. Late and presence marks will be wrong until the class time matches.</span><button class="pri sm" data-act="fitClass" data-s="${s}" data-e="${e}">Set class to ${fmtT(s)}–${fmtT(e)}</button></div>`;
}
function decisionCard(p, ce) {
  const a = p.agg,
    who = `<b>“${esc(a.name)}”</b> ${a.email ? `<span class="mono muted">${esc(a.email)}</span>` : '<span class="muted small">no email in sheet</span>'} · joined ${fmtT(a.join)} · ${a.mins} min`;
  let body = "";
  if (p.kind === "unknown")
    body = `<div>${who}</div><div class="small">This name does not match any learner in the batch. Pick a learner from ${esc(ce)} or ignore it (mentors, guests, other centres).</div>
    <div class="row"><select aria-label="Assign to learner">${p.candidates.map((l) => `<option value="${esc(l.id)}">${esc(l.name)} · ${esc(l.roll)}</option>`).join("")}</select><button class="pri sm" data-act="assign" data-key="${esc(a.key)}">Assign</button><button class="sm" data-act="ignore" data-key="${esc(a.key)}">Not from ${esc(ce)}</button><button class="sm" data-act="ignoreAll" data-key="${esc(a.key)}">Ignore for all centres</button></div>`;
  else
    body = `<div>${who}</div><div class="small">${p.kind === "duplicate" ? `Several learners share this name${p.others.length ? ` (also registered at ${esc(p.others.join(", "))})` : ""}. Does this person belong to ${esc(ce)}? Check phone and email below.` : `Close to a learner at ${esc(ce)}, but not an exact match. Is it them?`}</div>
    ${p.candidates.map((l) => `<div class="cand"><span><b>${esc(l.name)}</b> <span class="mono muted">${esc(l.roll)}</span><br><span class="small muted">${esc(l.phone) || "no phone"} · ${esc(l.email) || "no email"}</span></span><button class="pri sm" data-act="yes" data-key="${esc(a.key)}" data-lid="${esc(l.id)}">Yes, this learner</button></div>`).join("")}
    <div><button class="sm" data-act="ignore" data-key="${esc(a.key)}">No, not from ${esc(ce)}</button></div>`;
  return `<div class="dcard dk">${body}</div>`;
}
function regRow(r, locked) {
  const d = locked ? " disabled" : "";
  const l = r.l;
  const fl = [];
  if (r.flags.includes("late"))
    fl.push('<span class="pill warn">late join</span>');
  if (r.flags.includes("short"))
    fl.push(`<span class="pill bad">short stay ${r.mins} min</span>`);
  if (!l.email) fl.push('<span class="pill bad">no email</span>');
  if (!l.phone) fl.push('<span class="pill bad">no phone</span>');
  if (r.how === "name") fl.push('<span class="pill">matched by name</span>');
  if (r.how === "learned") fl.push('<span class="pill acc">remembered</span>');
  if (r.source === "manual") fl.push('<span class="pill acc">manual</span>');
  if (r.edited && r.source !== "manual")
    fl.push('<span class="pill acc">edited</span>');
  const seg = `<div class="seg"><button class="p${r.status === "P" ? " on" : ""}" data-act="setStatus" data-id="${l.id}" data-v="P"${d}>P</button><button class="l${r.status === "L" ? " on" : ""}" data-act="setStatus" data-id="${l.id}" data-v="L"${d}>Late</button><button class="a${r.status === "A" ? " on" : ""}" data-act="setStatus" data-id="${l.id}" data-v="A"${d}>A</button></div>`;
  const mode =
    r.status === "A"
      ? `<button class="sm" data-act="markOffline" data-id="${l.id}"${d}>+ Present offline</button>`
      : `<div class="seg"><button class="m${r.mode === "online" ? " on" : ""}" data-act="setMode" data-id="${l.id}" data-v="online"${d}>Online</button><button class="m${r.mode === "offline" ? " on" : ""}" data-act="setMode" data-id="${l.id}" data-v="offline"${d}>Offline</button></div>`;
  return `<tr class="${r.edited ? "edited" : ""}"><td class="mono">${esc(l.roll)}</td><td><b>${esc(l.name)}</b><br><span class="small muted">${esc(l.phone) || "—"} · ${esc(l.email) || "—"}</span></td><td>${seg}</td><td>${mode}</td>
   <td class="mono">${r.join != null ? `${fmtT(r.join)}–${fmtT(r.leave)} · ${r.mins}m` : '<span class="muted">not in sheet</span>'}</td><td><div class="chips">${fl.join("")}</div></td>
   <td>${r.edited && !locked ? `<button class="link sm" data-act="resetEdit" data-id="${l.id}">Reset</button>` : ""}</td></tr>`;
}

function pgDashboard() {
  fixCtx();
  const bid = V.batchId;
  let cs = classesOf(bid)
    .filter((c) => c.date <= TODAY)
    .reverse();
  let sub = 0,
    tot = 0,
    sheets = 0;
  const body = cs
    .map((c) => {
      if (S.meet[c.id]) sheets++;
      const cells = S.centres
        .map((ce) => {
          const co = compute(c.id, ce),
            k = counts(co.rows);
          tot++;
          if (co.submitted) sub++;
          const st = co.submitted
            ? '<span class="pill ok">Submitted</span>'
            : co.hasMeet
              ? co.pending.length
                ? `<span class="pill warn">${co.pending.length} to decide</span>`
                : '<span class="pill acc">Draft</span>'
              : '<span class="pill">Not started</span>';
          return `<td><button class="link" data-act="openCell" data-cls="${c.id}" data-ce="${esc(ce)}" style="text-align:left"><span class="cell"><b>${co.hasMeet || co.submitted ? `${k.present}/${k.total}` : "–"}</b>${st}</span></button></td>`;
        })
        .join("");
      return `<tr><td><b>${fmtD(c.date)}</b><br><span class="small muted">${esc(c.topic || "")}</span></td><td>${S.meet[c.id] ? '<span class="pill ok">Uploaded</span>' : '<span class="pill">Missing</span>'}</td>${cells}</tr>`;
    })
    .join("");
  const per = S.centres
    .map((ce) => {
      let p = 0,
        t = 0;
      for (const c of cs) {
        const co = compute(c.id, ce);
        if (co.submitted) {
          const k = counts(co.rows);
          p += k.present;
          t += k.total;
        }
      }
      return `<tr><td><b>${esc(ce)}</b></td><td class="mono">${S.learners.filter((l) => l.batchId === bid && l.centre === ce).length}</td><td class="mono">${t ? Math.round((p * 100) / t) + "%" : "–"}</td></tr>`;
    })
    .join("");
  return `<div class="card"><header><div><h1>All centres</h1><p>Every register for classes held so far. Select a cell to open that centre’s register.</p></div></header>${ctxBar()}</div>
  <div class="stats"><div class="stat"><b>${cs.length}</b><span>classes held</span></div><div class="stat"><b>${sheets}</b><span>Meet sheets loaded</span></div><div class="stat"><b>${sub}/${tot}</b><span>registers submitted</span></div></div>
  <div class="card"><div class="tw"><table><thead><tr><th>Class</th><th>Meet sheet</th>${S.centres.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${body || `<tr><td colspan="${S.centres.length + 2}"><div class="empty">No classes held yet for this batch.</div></td></tr>`}</tbody></table></div></div>
  <div class="card"><header><h2>Attendance by centre (submitted registers)</h2></header><div class="tw"><table><thead><tr><th>Centre</th><th>Learners</th><th>Attendance</th></tr></thead><tbody>${per}</tbody></table></div></div>`;
}

function logRows() {
  const f = V.lg;
  const out = [];
  const cls = S.classes
    .filter((c) => {
      const b = S.batches.find((x) => x.id === c.batchId);
      if (!b) return false;
      return (
        (!f.courseId || b.courseId === f.courseId) &&
        (!f.batchId || c.batchId === f.batchId) &&
        (!f.from || c.date >= f.from) &&
        (!f.to || c.date <= f.to)
      );
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const cents = isAdmin() ? (f.centre ? [f.centre] : S.centres) : [V.role];
  const q = norm(f.q);
  for (const c of cls) {
    const b = S.batches.find((x) => x.id === c.batchId),
      co0 = S.courses.find((x) => x.id === b.courseId);
    for (const ce of cents) {
      const co = compute(c.id, ce);
      if (!co || !(co.submitted || co.hasMeet)) continue;
      for (const r of co.rows) {
        if (
          f.status &&
          (f.status === "P" ? r.status === "A" : r.status !== f.status)
        )
          continue;
        if (f.mode && r.mode !== f.mode) continue;
        if (
          q &&
          !(
            norm(r.l.name).includes(q) ||
            r.l.roll.toLowerCase().includes(f.q.toLowerCase())
          )
        )
          continue;
        out.push({ c, b, course: co0, ce, r, sub: !!co.submitted });
      }
    }
  }
  return out;
}
function logTable() {
  const rows = logRows(),
    k = { p: rows.filter((x) => x.r.status !== "A").length };
  return `<div class="stats" style="margin-bottom:10px"><div class="stat"><b>${rows.length}</b><span>records</span></div><div class="stat"><b>${k.p}</b><span>present or late</span></div><div class="stat"><b>${rows.length - k.p}</b><span>absent</span></div></div>
  <div class="tw"><table><thead><tr><th>Date</th><th>Course · Batch</th><th>Centre</th><th>Roll no.</th><th>Learner</th><th>Status</th><th>Attended</th><th>Register</th></tr></thead><tbody>
  ${
    rows
      .slice(0, 400)
      .map(
        (x) =>
          `<tr><td>${fmtD(x.c.date)}</td><td>${esc(x.course.name)}<br><span class="small muted">${esc(x.b.name)}</span></td><td>${esc(x.ce)}</td><td class="mono">${esc(x.r.l.roll)}</td><td>${esc(x.r.l.name)}</td><td>${pill(x.r.status)}</td><td>${x.r.mode ? `<span class="pill ${x.r.mode === "offline" ? "acc" : ""}">${x.r.mode}</span>` : "–"}</td><td>${x.sub ? '<span class="pill ok">Submitted</span>' : '<span class="pill">Draft</span>'}</td></tr>`,
      )
      .join("") ||
    `<tr><td colspan="8"><div class="empty">No attendance records match these filters.</div></td></tr>`
  }
  </tbody></table></div>${rows.length > 400 ? `<p class="small muted">Showing the first 400 records. Narrow the filters to see more.</p>` : ""}`;
}
function pgLog() {
  const f = V.lg;
  return `<div class="card"><header><div><h1>Attendance log</h1><p>Search every recorded class by date, batch, course, learner or centre.</p></div><button data-act="copyLog">Copy as CSV</button></header>
  <div class="row" style="margin-bottom:14px">
   <label class="f">Course<select data-lg="courseId"><option value="">All courses</option>${opt(S.courses, f.courseId, (c) => c.name)}</select></label>
   <label class="f">Batch<select data-lg="batchId"><option value="">All batches</option>${opt(
     S.batches.filter((b) => !f.courseId || b.courseId === f.courseId),
     f.batchId,
     (b) => b.name,
   )}</select></label>
   <label class="f">From<input type="date" data-lg="from" value="${esc(f.from)}"></label>
   <label class="f">To<input type="date" data-lg="to" value="${esc(f.to)}"></label>
   ${isAdmin() ? `<label class="f">Centre<select data-lg="centre"><option value="">All centres</option>${opt(S.centres, f.centre)}</select></label>` : ""}
   <label class="f">Status<select data-lg="status"><option value="">Any</option><option value="P"${f.status === "P" ? " selected" : ""}>Present or late</option><option value="L"${f.status === "L" ? " selected" : ""}>Late</option><option value="A"${f.status === "A" ? " selected" : ""}>Absent</option></select></label>
   <label class="f">Attended<select data-lg="mode"><option value="">Any</option><option value="online"${f.mode === "online" ? " selected" : ""}>Online</option><option value="offline"${f.mode === "offline" ? " selected" : ""}>Offline</option></select></label>
   <label class="f">Learner or roll no.<input type="text" id="lgq" data-lgq placeholder="Search" value="${esc(f.q)}"></label>
  </div><div id="logOut">${logTable()}</div></div>${V.csvOut ? `<div class="card"><header><h2>Copy this text</h2><button data-act="closeCsv">Close</button></header><textarea id="csvOut" rows="8" readonly>${esc(V.csvOut)}</textarea></div>` : ""}`;
}

/* ---------- insights ---------- */
function dataset() {
  const cents = isAdmin() ? S.centres : [V.role];
  const out = [];
  for (const c of S.classes) {
    const b = S.batches.find((x) => x.id === c.batchId);
    if (!b || c.date > TODAY) continue;
    for (const ce of cents) {
      const co = compute(c.id, ce);
      if (!co || !(co.submitted || co.hasMeet)) continue;
      for (const r of co.rows) out.push({ c, b, courseId: b.courseId, ce, r });
    }
  }
  return out;
}
function summ(rs) {
  const n = rs.length,
    p = rs.filter((x) => x.r.status !== "A").length,
    cl = new Set(rs.map((x) => x.c.id)).size;
  return {
    n,
    p,
    cl,
    late: rs.filter((x) => x.r.status === "L").length,
    on: rs.filter((x) => x.r.mode === "online").length,
    off: rs.filter((x) => x.r.mode === "offline").length,
    pct: n ? Math.round((p * 100) / n) : null,
    avg: cl ? Math.round((p / cl) * 10) / 10 : null,
  };
}
const barCell = (p) =>
  p == null
    ? '<span class="muted">–</span>'
    : `<div style="display:flex;align-items:center;gap:8px"><div class="bar"><i style="width:${p}%"></i></div><b class="mono">${p}%</b></div>`;
const LOW = 75;
function learnerStats(D) {
  const fc = isAdmin() ? V.lcentre || "" : V.role;
  return S.learners
    .filter((l) => l.batchId === V.batchId && (!fc || l.centre === fc))
    .map((l) => ({ l, s: summ(D.filter((x) => x.r.id === l.id)) }))
    .sort(
      (a, b) =>
        (a.s.pct == null) - (b.s.pct == null) ||
        a.s.pct - b.s.pct ||
        a.l.name.localeCompare(b.l.name),
    );
}
function pgInsights() {
  fixCtx();
  const D = dataset(),
    all = summ(D);
  const fc = isAdmin() ? V.lcentre || "" : V.role;
  const grp = (items, f) =>
    items.map((it) => {
      const sm = summ(D.filter((x) => f(x, it)));
      return { it, sm };
    });
  const tbl = (head, rows) =>
    `<div class="tw"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}<th>Classes</th><th>Attendance</th><th>Avg present per class</th><th>Online</th><th>Offline</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  const tail = (sm) =>
    `<td class="mono">${sm.cl}</td><td>${barCell(sm.pct)}</td><td class="mono">${sm.avg ?? "–"}</td><td class="mono">${sm.on}</td><td class="mono">${sm.off}</td>`;
  const courseRows = grp(S.courses, (x, c) => x.courseId === c.id)
    .map(
      ({ it, sm }) =>
        `<tr><td><b>${esc(it.name)}</b></td><td class="mono">${batchesOf(it.id).length}</td>${tail(sm)}</tr>`,
    )
    .join("");
  const batchRows = grp(S.batches, (x, b) => x.b.id === b.id)
    .map(
      ({ it, sm }) =>
        `<tr><td><b>${esc(it.name)}</b></td><td>${esc(S.courses.find((c) => c.id === it.courseId)?.name || "")}</td>${tail(sm)}</tr>`,
    )
    .join("");
  const centreRows = grp(S.centres, (x, c) => x.ce === c)
    .map(({ it, sm }) => `<tr><td><b>${esc(it)}</b></td>${tail(sm)}</tr>`)
    .join("");
  const LS = learnerStats(D);
  const bd = S.batches.find((b) => b.id === V.batchId);
  const trend = classesOf(V.batchId)
    .filter((c) => c.date <= TODAY)
    .map((c) => ({
      c,
      sm: summ(D.filter((x) => x.c.id === c.id && (!fc || x.ce === fc))),
    }))
    .filter((t) => t.sm.n);
  return `<div class="card"><header><div><h1>Insights</h1><p>${isAdmin() ? "All centres" : esc(V.role)}. Counts every class held so far that has a Meet sheet or a submitted register, drafts included.</p></div></header>
  <div class="stats"><div class="stat"><b>${all.pct == null ? "–" : all.pct + "%"}</b><span>overall attendance</span></div><div class="stat"><b>${all.cl}</b><span>classes counted</span></div><div class="stat"><b>${all.avg ?? "–"}</b><span>avg present per class</span></div><div class="stat"><b>${all.on + all.off ? Math.round((all.on * 100) / (all.on + all.off)) : "–"}${all.on + all.off ? "%" : ""}</b><span>of attendance is online</span></div><div class="stat"><b>${all.late}</b><span>late arrivals</span></div></div></div>
  <div class="card"><header><h2>By course</h2></header>${tbl(["Course", "Batches"], courseRows)}</div>
  <div class="card"><header><h2>By batch</h2></header>${tbl(["Batch", "Course"], batchRows)}</div>
  ${isAdmin() ? `<div class="card"><header><h2>By centre</h2></header>${tbl(["Centre"], centreRows)}</div>` : ""}
  <div class="card"><header><div><h2>By learner</h2><p>Sorted lowest first. A learner under ${LOW}% is flagged.</p></div><button data-act="copyInsights">Copy as CSV</button></header>
   <div class="row" style="margin-bottom:12px">${ctxBar().replace('<div class="row">', '<div class="row" style="display:contents">')}${isAdmin() ? `<label class="f">Centre<select data-chg="lcentre"><option value="">All centres</option>${opt(S.centres, fc)}</select></label>` : ""}</div>
   ${trend.length ? `<div class="small muted" style="margin-bottom:6px">Attendance per class, ${esc(bd ? bd.name : "")}</div><div class="trend">${trend.map((t) => `<div title="${t.sm.p} of ${t.sm.n}"><b class="mono small">${t.sm.pct}%</b><i style="height:${Math.max(4, t.sm.pct * 0.9)}px"></i><span class="small muted">${fmtD(t.c.date).replace(/^\w+ /, "")}</span></div>`).join("")}</div>` : ""}
   <div class="tw"><table><thead><tr><th>Roll no.</th><th>Learner</th><th>Centre</th><th>Attended</th><th>Attendance</th><th>Online</th><th>Offline</th><th>Late</th></tr></thead><tbody>
   ${LS.map(({ l, s }) => `<tr><td class="mono">${esc(l.roll)}</td><td><b>${esc(l.name)}</b>${s.pct != null && s.pct < LOW ? ' <span class="pill warn">below ' + LOW + "%</span>" : ""}</td><td>${esc(l.centre)}</td><td class="mono">${s.p}/${s.n}</td><td>${barCell(s.pct)}</td><td class="mono">${s.on}</td><td class="mono">${s.off}</td><td class="mono">${s.late}</td></tr>`).join("") || `<tr><td colspan="8"><div class="empty">No learners in this batch.</div></td></tr>`}
   </tbody></table></div></div>${V.csvOut ? `<div class="card"><header><h2>Copy this text</h2><button data-act="closeCsv">Close</button></header><textarea id="csvOut" rows="8" readonly>${esc(V.csvOut)}</textarea></div>` : ""}`;
}

/* ---- flexible learner paste: any layout, only name and campus are required ---- */
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function centreIn(str) {
  const v = String(str || "").trim();
  if (!v) return null;
  return (
    S.centres.find((c) => c.toLowerCase() === v.toLowerCase()) ||
    S.centres.find((c) => new RegExp("\\b" + escRe(c) + "\\b", "i").test(v)) ||
    null
  );
}
const isEmail = (x) => /^[^\s@]+@[^\s@]+$/.test(x);
const looksPhone = (x) =>
  /^[\d\s+().-]+$/.test(x) && x.replace(/\D/g, "").length >= 8;
const looksRoll = (x) =>
  !/\s/.test(x) &&
  /\d/.test(x) &&
  /^[A-Za-z0-9][\w\-/.]*$/.test(x) &&
  !looksPhone(x) &&
  !isEmail(x);
const blankish = (x) =>
  /^(n\/?a|#n\/a|-+|null|none)$/i.test(String(x || "").trim());
function explode(line) {
  let rest = line;
  const out = [];
  const em = rest.match(/[^\s,;|]+@[^\s,;|]+/);
  if (em) {
    out.push(em[0]);
    rest = rest.replace(em[0], " ");
  }
  const ph = rest.match(/\+?\d[\d\s().-]{6,}\d/);
  if (ph) {
    out.push(ph[0].trim());
    rest = rest.replace(ph[0], " ");
  }
  for (const c of S.centres) {
    const re = new RegExp("\\b" + escRe(c) + "\\b", "i");
    if (re.test(rest)) {
      out.push(c);
      rest = rest.replace(re, " ");
      break;
    }
  }
  out.unshift(
    rest
      .replace(/[-–|,;:]+/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
  return out;
}
function inferFields(cells, seed, allowNew) {
  const f = { ...seed };
  const alpha = [];
  for (const raw of cells) {
    const c = String(raw || "").trim();
    if (!c || blankish(c) || /^\d{1,3}\.?$/.test(c)) continue;
    if (isEmail(c) && !f.email) f.email = c;
    else if (looksPhone(c) && !f.phone) f.phone = c;
    else if (!f.campus && centreIn(c)) f.campus = centreIn(c);
    else if (looksRoll(c) && !f.roll) f.roll = c;
    else if (/[A-Za-z]/.test(c)) alpha.push(c);
  }
  if (!f.name && alpha.length) f.name = alpha.shift();
  if (!f.campus && allowNew && alpha.length) {
    f.campus = alpha.shift();
    f.newCampus = true;
  }
  return f;
}
function mapHeader(cells) {
  const h = cells.map((x) => x.trim().toLowerCase()),
    used = new Set(),
    m = {};
  const find = (k, re) => {
    const i = h.findIndex((x, i) => !used.has(i) && re.test(x));
    m[k] = i;
    if (i >= 0) used.add(i);
  };
  h.forEach((x, i) => {
    if (/^(s\.?\s?no\.?|sr\.?\s?no\.?|#|serial.*|index)$/.test(x)) used.add(i);
  });
  find("roll", /roll|enrol|student ?id|reg(istration)?|^id$|id no/);
  find("email", /mail/);
  find("phone", /phone|mobile|contact|whats|number/);
  find("campus", /campus|cent(re|er)|location|city|branch/);
  find("first", /first/);
  find("last", /last|surname/);
  find("name", /name/);
  m.used = used;
  return m;
}
const isHeaderRow = (c) =>
  c.length >= 2 &&
  c.filter((x) =>
    /^(s\.?\s?no\.?|sr\.?\s?no\.?|name|full ?name|student ?name|first ?name|last ?name|e-?mail.*|phone.*|mobile.*|contact.*|whats.*|campus|cent(re|er)|roll.*|student ?id|id|location|city|branch)$/i.test(
      x.trim(),
    ),
  ).length >= 2 &&
  !c.some((x) => x.includes("@") || looksPhone(x.trim()));
function buildPreview(text, batchId) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.trim());
  if (!lines.length) return [];
  const DL = ["\t", ",", ";", "|", " - ", " – "],
    split = (l, dl) =>
      dl.length === 1 ? parseCSV(l, dl)[0] || [] : l.split(dl);
  let delim = null;
  for (const dl of DL) {
    if (
      lines.filter((l) => l.split(dl).length > 1).length >=
      Math.max(1, Math.ceil(lines.length * 0.6))
    ) {
      delim = dl;
      break;
    }
  }
  let rows = lines
    .map((l) => {
      if (delim && l.split(delim).length > 1) return split(l, delim);
      const dl = DL.find((x) => l.split(x).length > 1);
      return dl ? split(l, dl) : [l.trim()];
    })
    .map((r) => r.map((x) => String(x).trim()));
  let map = null;
  if (isHeaderRow(rows[0])) {
    map = mapHeader(rows[0]);
    rows = rows.slice(1);
  }
  const accepted = S.learners
    .filter((l) => l.batchId === batchId)
    .map((l) => ({
      name: l.name,
      centre: l.centre,
      email: l.email,
      roll: l.roll,
    }));
  return rows.map((cells) => {
    let f;
    if (map) {
      const g = (k) => (map[k] >= 0 ? (cells[map[k]] || "").trim() : "");
      const seed = {
        name:
          map.first >= 0 ? (g("first") + " " + g("last")).trim() : g("name"),
        email: g("email"),
        phone: g("phone"),
        roll: g("roll"),
      };
      const cv = g("campus");
      if (cv && !blankish(cv)) {
        const k = centreIn(cv);
        seed.campus =
          k || cv.charAt(0).toUpperCase() + cv.replace(/\s+/g, " ").slice(1);
        seed.newCampus = !k;
      }
      for (const k of ["email", "phone", "roll"])
        if (blankish(seed[k])) seed[k] = "";
      const used = new Set([
        ...map.used,
        map.roll,
        map.email,
        map.phone,
        map.campus,
        map.first,
        map.last,
        map.name,
      ]);
      f = inferFields(
        cells.filter((_, i) => !used.has(i)),
        seed,
        false,
      );
    } else {
      f = inferFields(cells.length === 1 ? explode(cells[0]) : cells, {}, true);
    }
    const r = {
      name: (f.name || "").replace(/\s+/g, " ").trim(),
      campus: f.campus || "",
      newCampus: !!f.newCampus,
      phone: (f.phone || "").trim(),
      email: (f.email || "").trim(),
      roll: (f.roll || "").trim(),
      warns: [],
      skip: null,
    };
    if (!isAdmin()) {
      if (!r.campus) r.campus = V.role;
      else if (r.campus.toLowerCase() !== V.role.toLowerCase())
        r.skip =
          "campus is not " +
          V.role +
          " (faculty can add only their own centre)";
    }
    if (r.skip) {
    } else if (!r.name) r.skip = "no name found";
    else if (!r.campus)
      r.skip =
        "no campus found (put a comma before it, or add the campus first)";
    else {
      const dup = accepted.find(
        (l) =>
          (r.email &&
            l.email &&
            l.email.toLowerCase() === r.email.toLowerCase()) ||
          (r.roll && l.roll === r.roll),
      );
      if (dup)
        r.skip =
          r.roll && dup.roll === r.roll
            ? "roll no. already used"
            : "email already in this batch";
      else {
        const same = accepted.find(
          (l) =>
            norm(l.name) === norm(r.name) &&
            l.centre.toLowerCase() === r.campus.toLowerCase(),
        );
        if (same && !same.email && !r.email)
          r.skip = "already added (same name and campus)";
        else if (same) r.warns.push("same name already at " + r.campus);
      }
      if (!r.skip) {
        if (!r.email) r.warns.push("no email");
        else if (!isEmail(r.email) || !/\./.test(r.email.split("@")[1]))
          r.warns.push("email looks wrong");
        if (!r.phone) r.warns.push("no phone");
        else if (!looksPhone(r.phone)) r.warns.push("phone looks wrong");
        accepted.push({
          name: r.name,
          centre: r.campus,
          email: r.email,
          roll: r.roll,
        });
      }
    }
    return r;
  });
}
function genRoll(bid, ce) {
  const b = S.batches.find((x) => x.id === bid);
  const pre =
      (b ? b.name.split(/\s+/)[0] : "ID")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "") || "ID",
    cc =
      ce
        .replace(/[^A-Za-z]/g, "")
        .slice(0, 3)
        .toUpperCase() || "XXX";
  let k =
      S.learners.filter((l) => l.batchId === bid && l.centre === ce).length + 1,
    r;
  do {
    r = `${pre}-${cc}-${pad(k++)}`;
  } while (S.learners.some((l) => l.roll === r));
  return r;
}
function previewHtml(pv) {
  const ok = pv.rows.filter((r) => !r.skip),
    sk = pv.rows.length - ok.length;
  const noE = ok.filter((r) => r.warns.includes("no email")).length,
    noP = ok.filter((r) => r.warns.includes("no phone")).length;
  const newC = [
    ...new Set(
      ok
        .filter(
          (r) =>
            r.newCampus &&
            !S.centres.some((c) => c.toLowerCase() === r.campus.toLowerCase()),
        )
        .map((r) => r.campus),
    ),
  ];
  return `<div class="stats"><div class="stat"><b>${ok.length}</b><span>ready to add</span></div><div class="stat"><b>${sk}</b><span>skipped</span></div><div class="stat"><b>${noE}</b><span>no email</span></div><div class="stat"><b>${noP}</b><span>no phone</span></div></div>
  ${newC.length ? `<div class="banner">New campus will be created: ${esc(newC.join(", "))}. If that is a typo, edit the text and check again.</div>` : ""}
  <div class="tw" style="max-height:340px;overflow:auto"><table><thead><tr><th>Name</th><th>Campus</th><th>Phone</th><th>Email</th><th>Roll no.</th><th>Notes</th></tr></thead><tbody>
  ${pv.rows
    .map((r) =>
      r.skip
        ? `<tr style="opacity:.6"><td colspan="5">${esc(r.name || "(blank)")} ${r.campus ? "· " + esc(r.campus) : ""}</td><td><span class="pill bad">skipped: ${esc(r.skip)}</span></td></tr>`
        : `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.campus)}${r.newCampus && !S.centres.some((c) => c.toLowerCase() === r.campus.toLowerCase()) ? ' <span class="pill warn">new</span>' : ""}</td><td>${esc(r.phone) || "–"}</td><td class="mono">${esc(r.email) || "–"}</td><td class="mono">${esc(r.roll) || '<span class="muted">auto</span>'}</td><td><div class="chips">${r.warns.map((w) => `<span class="pill warn">${esc(w)}</span>`).join("")}</div></td></tr>`,
    )
    .join("")}
  </tbody></table></div>
  <div class="row"><button class="pri" data-act="confirmImport"${ok.length ? "" : " disabled"}>Add ${ok.length} learner${ok.length === 1 ? "" : "s"}</button><span class="small muted">Learners with missing details are still added and flagged in the list.</span></div>`;
}
function importBox() {
  const pv = V.importPreview,
    bn = S.batches.find((b) => b.id === V.batchId)?.name || "";
  return `<details style="margin-top:12px"${pv || V.importText ? " open" : ""}><summary>Paste many learners at once</summary><div class="stack" style="margin-top:8px">
   <p class="small muted">Into batch “${esc(bn)}”. Paste from Excel or Google Sheets, a CSV, or plain lines such as “Rohit Verma, Noida, 9876543210”. Only <b>name</b> and <b>campus</b> are needed. Missing phone, email or roll number are allowed and flagged. Roll numbers are generated when absent.</p>
   <textarea id="impBox" rows="6" placeholder="Rohit Verma, Noida, 9876543210, rohit@example.com&#10;Neha Gupta  Lucknow&#10;Karan Singh | Patna | 9811122233">${esc(V.importText || "")}</textarea>
   <div class="row"><button class="pri" data-act="previewImport">Check data</button>${pv ? '<button data-act="cancelPreview">Clear</button>' : ""}</div>
   ${pv ? previewHtml(pv) : ""}</div></details>`;
}
function learnerForm() {
  const e = S.learners.find((l) => l.id === V.editLearner) || {};
  return `<form data-form="saveLearner" class="row"><input type="hidden" name="id" value="${esc(e.id || "")}">
   <label class="f">Full name (required)<input type="text" name="name" required value="${esc(e.name || "")}"></label>
   <label class="f">Campus (required)<select name="centre" required>${opt(isAdmin() ? S.centres : [V.role], e.centre || (isAdmin() ? V.lcentre || S.centres[0] : V.role))}</select></label>
   <label class="f">Phone<input type="text" name="phone" value="${esc(e.phone || "")}"></label>
   <label class="f">Email<input type="text" name="email" value="${esc(e.email || "")}"></label>
   <label class="f">Roll / student ID<input type="text" name="roll" placeholder="Auto if blank" value="${esc(e.roll || "")}"></label>
   <button class="pri" type="submit">${e.id ? "Save changes" : "Add learner"}</button>${e.id ? '<button type="button" data-act="cancelEdit">Cancel</button>' : ""}</form>`;
}
function pgLearners() {
  fixCtx();
  const fc = isAdmin() ? V.lcentre || "" : V.role;
  const L0 = S.learners.filter(
      (l) => l.batchId === V.batchId && (!fc || l.centre === fc),
    ),
    nMiss = L0.filter((l) => !l.email || !l.phone).length,
    L = V.onlyMissing ? L0.filter((l) => !l.email || !l.phone) : L0;
  const nameCount = {};
  S.learners
    .filter((l) => l.batchId === V.batchId)
    .forEach((l) => {
      const n = norm(l.name);
      nameCount[n] = (nameCount[n] || 0) + 1;
    });
  return `<div class="card"><header><div><h1>Learners</h1><p>Name, roll number, phone and email are used to tell people apart. Each learner belongs to one centre.</p></div></header>
   <div class="row">${ctxBar().replace('<div class="row">', '<div class="row" style="display:contents">')}${isAdmin() ? `<label class="f">Show centre<select data-chg="lcentre"><option value="">All centres</option>${opt(S.centres, fc)}</select></label>` : ""}</div></div>
  <div class="card" id="learnerFormCard"><header><h2>${V.editLearner ? "Edit learner" : "Add a learner"}</h2></header>${learnerForm()}
   ${importBox()}${V.importNote ? `<div class="banner" style="margin-top:12px">${esc(V.importNote)}</div>` : ""}</div>
  <div class="card"><header><h2>${L.length} learner${L.length === 1 ? "" : "s"}</h2>${nMiss || V.onlyMissing ? `<button class="sm" data-act="toggleMissing">${V.onlyMissing ? "Show everyone" : "Show only those with missing details (" + nMiss + ")"}</button>` : ""}</header><div class="tw"><table><thead><tr><th>Roll no.</th><th>Name</th><th>Phone</th><th>Email</th><th>Centre</th><th></th></tr></thead><tbody>
  ${L.map((l) => `<tr><td class="mono">${esc(l.roll)}</td><td><b>${esc(l.name)}</b>${nameCount[norm(l.name)] > 1 ? ` <span class="pill warn">same name as ${nameCount[norm(l.name)] - 1} other</span>` : ""}</td><td>${esc(l.phone) || '<span class="pill bad">missing</span>'}</td><td>${esc(l.email) || '<span class="pill bad">missing</span>'}</td><td>${esc(l.centre)}</td><td style="white-space:nowrap"><button class="sm" data-act="editLearner" data-id="${l.id}">Edit</button> <button class="sm danger" data-act="delLearner" data-id="${l.id}">Remove</button></td></tr>`).join("") || `<tr><td colspan="6"><div class="empty">No learners yet.</div></td></tr>`}
  </tbody></table></div></div>`;
}

function pgSchedule() {
  fixCtx();
  const cs = classesOf(V.batchId);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `<div class="card"><header><div><h1>Class schedule</h1><p>Only the days listed here appear in the attendance portal.</p></div></header>${ctxBar()}</div>
  <div class="grid2"><div class="card"><header><h2>Add one class</h2></header><form data-form="addClass" class="row">
    <label class="f">Date<input type="date" name="date" required></label><label class="f">Start<input type="time" name="start" value="10:00" required></label><label class="f">End<input type="time" name="end" value="12:00" required></label>
    <label class="f">Topic<input type="text" name="topic" placeholder="Optional"></label><button class="pri" type="submit">Add class</button></form></div>
   <div class="card"><header><h2>Add a repeating schedule</h2></header><form data-form="addRecurring" class="stack"><div class="row">
    <label class="f">From<input type="date" name="from" required></label><label class="f">To<input type="date" name="to" required></label><label class="f">Start<input type="time" name="start" value="10:00" required></label><label class="f">End<input type="time" name="end" value="12:00" required></label></div>
    <div class="row">${days.map((d, i) => `<label class="f" style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" name="d${i}" ${[1, 3, 5].includes(i) ? "checked" : ""}>${d}</label>`).join("")}</div>
    <div><button class="pri" type="submit">Add classes</button></div></form></div></div>
  <div class="card"><header><h2>${cs.length} scheduled classes</h2></header><div class="tw"><table><thead><tr><th>Date</th><th>Time</th><th>Topic</th><th>Meet sheet</th><th></th></tr></thead><tbody>
  ${cs.map((c) => `<tr><td><b>${fmtD(c.date)}</b>${c.date === TODAY ? ' <span class="pill acc">today</span>' : ""}</td><td class="mono">${fmtT(c.start)}–${fmtT(c.end)}</td><td>${esc(c.topic || "")}</td><td>${S.meet[c.id] ? '<span class="pill ok">Uploaded</span>' : '<span class="pill">–</span>'}</td><td><button class="sm danger" data-act="delClass" data-id="${c.id}">Remove</button></td></tr>`).join("") || `<tr><td colspan="5"><div class="empty">No classes yet.</div></td></tr>`}
  </tbody></table></div></div>`;
}

function pgSetup() {
  fixCtx();
  const mem = Object.entries(S.memory);
  return `<div class="card"><header><div><h1>Courses & batches</h1><p>Create the course first, then its batches. Learners and classes belong to a batch.</p></div></header>
  <div class="grid2"><form data-form="addCourse" class="row"><label class="f" style="flex:1">New course<input type="text" name="name" required placeholder="e.g. Cyber Security"></label><button class="pri" type="submit">Add course</button></form>
   <form data-form="addBatch" class="row"><label class="f">Course<select name="courseId">${opt(S.courses, V.courseId, (c) => c.name)}</select></label><label class="f">Batch name<input type="text" name="name" required placeholder="e.g. CS Jan 2027"></label><label class="f">Starts<input type="date" name="start"></label><button class="pri" type="submit">Add batch</button></form></div></div>
  <div class="card"><div class="tw"><table><thead><tr><th>Course</th><th>Batch</th><th>Starts</th><th>Learners</th><th>Classes</th><th></th></tr></thead><tbody>
  ${S.courses
    .map((c) => {
      const bs = batchesOf(c.id);
      return bs.length
        ? bs
            .map(
              (b, i) =>
                `<tr><td>${i ? "" : `<b>${esc(c.name)}</b>`}</td><td>${esc(b.name)}</td><td>${b.start ? fmtD(b.start) : "–"}</td><td class="mono">${S.learners.filter((l) => l.batchId === b.id).length}</td><td class="mono">${S.classes.filter((x) => x.batchId === b.id).length}</td><td><button class="sm danger" data-act="delBatch" data-id="${b.id}">Remove</button></td></tr>`,
            )
            .join("")
        : `<tr><td><b>${esc(c.name)}</b></td><td colspan="4" class="muted">No batches</td><td><button class="sm danger" data-act="delCourse" data-id="${c.id}">Remove</button></td></tr>`;
    })
    .join("")}
  </tbody></table></div></div>
  <div class="grid2"><div class="card"><header><h2>Centres</h2></header><div class="chips" style="margin-bottom:10px">${S.centres.map((c) => `<span class="pill acc">${esc(c)}</span>`).join("")}</div><form data-form="addCentre" class="row"><label class="f">New centre<input type="text" name="name" required></label><button type="submit">Add centre</button></form></div>
  <div class="card"><header><h2>Attendance rules</h2></header><form data-form="saveSettings" class="row"><label class="f">Late after (min)<input type="number" name="late" min="0" max="60" value="${S.settings.late}"></label><label class="f">Minimum presence (% of class)<input type="number" name="minPct" min="1" max="100" value="${S.settings.minPct}"></label><button type="submit">Save</button></form></div></div>
  <div class="card"><header><div><h2>Learned matches</h2><p>Decisions faculty made once, reused for every later class. Forget one to be asked again.</p></div></header>
  ${
    mem.length
      ? `<div class="tw"><table><thead><tr><th>Seen in Meet as</th><th>Result</th><th></th></tr></thead><tbody>${mem
          .map(([k, v]) => {
            const l =
              v.learnerId && S.learners.find((x) => x.id === v.learnerId);
            const nm = k.replace(/^n:/, "");
            return `<tr><td class="mono">${esc(nm)}</td><td>${l ? `Belongs to <b>${esc(l.name)}</b> (${esc(l.centre)}, ${esc(l.roll)})` : v.ignoreAll ? "Ignored for all centres" : "Ignored for " + esc(k.slice(k.lastIndexOf("@") + 1))}</td><td><button class="sm" data-act="forget" data-key="${esc(k)}">Forget</button></td></tr>`;
          })
          .join("")}</tbody></table></div>`
      : `<div class="empty">Nothing learned yet. Answer a decision on the attendance page and it will show here.</div>`
  }</div>
  <div class="card"><header><div><h2>Backup and restore</h2><p>Everything, including sign-in accounts, can be copied out as text and pasted into another copy of the portal. Keep the text private.</p></div><button data-act="copyBackup">Copy backup</button></header>
   <div class="stack"><textarea id="restoreBox" rows="4" placeholder="Paste a backup here to restore it">${esc(V.restoreText || "")}</textarea>
   ${V.confirmRestore ? `<div class="banner" style="background:var(--warn-soft);border:1px solid var(--ink)"><span>This replaces all current data and accounts. You will be signed out.</span><span class="row"><button class="pri sm" data-act="restoreData">Yes, replace everything</button><button class="sm" data-act="cancelRestore">Cancel</button></span></div>` : `<div><button data-act="restoreData">Restore from backup</button></div>`}</div></div>
  <div class="card"><header><div><h2>Sample data</h2><p>The first courses, learners and classes are made-up samples. Reset brings back the original sample and keeps accounts.</p></div><button class="danger" data-act="resetDemo">Reset sample data</button></header></div>
  ${V.csvOut ? `<div class="card"><header><h2>Copy this text</h2><button data-act="closeCsv">Close</button></header><textarea id="csvOut" rows="6" readonly>${esc(V.csvOut)}</textarea></div>` : ""}`;
}

/* ---------- shell and render ---------- */
/* ---------- sign-in (prototype: accounts live in this browser only) ---------- */
async function hashPw(pw, salt) {
  const data = new TextEncoder().encode(salt + "|" + pw);
  try {
    if (window.crypto && crypto.subtle) {
      const h = await crypto.subtle.digest("SHA-256", data);
      return [...new Uint8Array(h)]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch (e) {}
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (const b of data) {
    h1 = Math.imul(h1 ^ b, 2654435761);
    h2 = Math.imul(h2 ^ b, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return "f" + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
function genPw() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let p = "";
  const r = new Uint32Array(10);
  try {
    crypto.getRandomValues(r);
  } catch (e) {
    for (let i = 0; i < 10; i++) r[i] = Math.random() * 1e9;
  }
  for (const x of r) p += a[x % a.length];
  return p;
}
async function mkUser(name, email, role, centre, pw, must) {
  const salt = uid() + uid();
  return {
    id: "u" + uid(),
    name,
    email,
    role,
    centre: role === "faculty" ? centre : "",
    salt,
    hash: await hashPw(pw, salt),
    active: true,
    mustChange: !!must,
  };
}
async function seedUsers() {
  return [
    await mkUser(
      "Academic Ops Admin",
      "admin@pwskills.demo",
      "admin",
      "",
      "Admin@123",
    ),
    ...(await Promise.all(
      S.centres.map((c) =>
        mkUser(
          "Faculty " + c,
          "faculty." +
            c.toLowerCase().replace(/[^a-z]/g, "") +
            "@pwskills.demo",
          "faculty",
          c,
          "Faculty@123",
        ),
      ),
    )),
  ];
}
const activeAdmins = () =>
  S.users.filter((u) => u.role === "admin" && u.active).length;
function startSession(u) {
  V.user = u;
  V.loginErr = null;
  V.role = u.role === "admin" ? "admin" : u.centre;
  V.centre = u.role === "admin" ? S.centres[0] : u.centre;
  try {
    sessionStorage.setItem(KEY + "-sess", u.id);
  } catch (e) {}
  V.page = u.mustChange
    ? "account"
    : u.role === "admin"
      ? "dashboard"
      : "attendance";
  if (location.hash.slice(1) === V.page) render();
  else location.hash = V.page;
}
async function doLogin(d) {
  const email = (d.email || "").trim().toLowerCase(),
    u = S.users.find((x) => x.email.toLowerCase() === email);
  const fail = (m) => {
    V.loginErr = m;
    V.loginEmail = d.email || "";
    render();
  };
  if (!u || (await hashPw(d.password || "", u.salt)) !== u.hash)
    return fail("Wrong email or password.");
  if (!u.active) return fail("This account is disabled. Ask an admin.");
  if (u.role === "faculty" && !S.centres.includes(u.centre))
    return fail("Your centre no longer exists. Ask an admin.");
  startSession(u);
}
async function addUser(d) {
  const name = d.name.trim(),
    email = d.email.trim().toLowerCase();
  if (!name) return toast("Name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return toast("Enter a valid email address.");
  if (S.users.some((u) => u.email.toLowerCase() === email))
    return toast("An account with that email already exists.");
  if (d.role === "faculty" && !d.centre)
    return toast("Pick a centre for the faculty member.");
  if ((d.password || "").length < 8)
    return toast("The temporary password needs at least 8 characters.");
  S.users.push(await mkUser(name, email, d.role, d.centre, d.password, true));
  V.newCreds = {
    title: (d.role === "admin" ? "Admin" : "Faculty") + " account created",
    name,
    email,
    pw: d.password,
  };
  save();
  render();
}
async function changePw(d) {
  const u = V.user;
  if (!u) return;
  if ((await hashPw(d.current || "", u.salt)) !== u.hash)
    return toast("Your current password is wrong.");
  if ((d.next || "").length < 8)
    return toast("The new password needs at least 8 characters.");
  if (d.next !== d.confirm) return toast("The two new passwords do not match.");
  if (d.next === d.current)
    return toast("Choose a password different from the current one.");
  u.salt = uid() + uid();
  u.hash = await hashPw(d.next, u.salt);
  const was = u.mustChange;
  u.mustChange = false;
  save();
  toast("Password changed.");
  if (was) {
    V.page = u.role === "admin" ? "dashboard" : "attendance";
    location.hash = V.page;
  }
  render();
}
function loginView() {
  return `<div style="max-width:440px;margin:8vh auto 0;display:flex;flex-direction:column;gap:14px;width:100%">
   <div class="brand" style="padding:0;font-size:22px">PW Skills<small>Offline course attendance portal</small></div>
   <div class="card"><h1 style="font-size:22px;margin-bottom:14px">Sign in</h1>
    <form data-form="login" class="stack"><label class="f">Email<input type="text" name="email" autocomplete="username" required value="${esc(V.loginEmail || "")}"></label>
     <label class="f">Password<input type="password" name="password" autocomplete="current-password" required></label>
     ${V.loginErr ? `<div class="banner" style="background:var(--bad-soft)">${esc(V.loginErr)}</div>` : ""}
     <button class="pri" type="submit">Sign in</button><p class="small muted" style="margin:0">Need an account, or forgot your password? Ask an admin.</p></form></div>${demoCard()}</div>`;
}
function demoCard() {
  const adm = S.users.find(
    (u) => u.active && u.email.toLowerCase() === "admin@pwskills.demo",
  );
  const fac = S.users.find(
    (u) => u.active && /^faculty\..+@pwskills\.demo$/i.test(u.email),
  );
  if (!adm && !fac) return "";
  const opt = (u, pw, title, sub) =>
    `<button type="button" class="demo-opt" data-act="fillDemo" data-e="${esc(u.email)}" data-p="${esc(pw)}"><b>${esc(title)}</b><span class="small muted">${esc(sub)}</span></button>`;
  return `<div class="card"><h3>Try the demo</h3><p class="small muted">Pick a role to fill in its sign-in details, then press Sign in. The data is made-up sample data.</p>
   <div class="demo-grid">${adm ? opt(adm, "Admin@123", "Admin", "Dashboard, setup, users and every centre") : ""}${fac ? opt(fac, "Faculty@123", "Faculty · " + fac.centre, "One centre: Meet sheet, register, log") : ""}</div></div>`;
}
function pgAccount() {
  const u = V.user;
  return `<div class="card"><header><div><h1>Your account</h1><p>${esc(u.name)} · <span class="mono">${esc(u.email)}</span> · ${u.role === "admin" ? "Admin" : "Faculty, " + esc(u.centre)}</p></div></header>
   ${u.mustChange ? `<div class="banner" style="margin-bottom:14px;background:var(--warn-soft);border:1px solid var(--ink)">Set a new password to continue. The one you were given is temporary.</div>` : ""}
   <form data-form="changePw" class="row"><label class="f">Current password<input type="password" name="current" autocomplete="current-password" required></label>
    <label class="f">New password<input type="password" name="next" autocomplete="new-password" minlength="8" required></label>
    <label class="f">Repeat new password<input type="password" name="confirm" autocomplete="new-password" minlength="8" required></label>
    <button class="pri" type="submit">Change password</button></form></div>`;
}
function pgUsers() {
  const cr = V.newCreds,
    me = V.user;
  return `<div class="card"><header><div><h1>Users</h1><p>Create sign-ins for faculty and other admins. Faculty are tied to one centre.</p></div></header>
   ${cr ? `<div class="banner" style="margin-bottom:14px;flex-direction:column;align-items:flex-start"><b>${esc(cr.title)}</b><span>Email <span class="mono">${esc(cr.email)}</span> · Temporary password <span class="mono">${esc(cr.pw)}</span></span><span class="small">Share these with ${esc(cr.name)}. The password is shown only now, and they must change it at first sign-in.</span><span class="row"><button class="sm" data-act="copyCreds">Copy sign-in details</button><button class="sm" data-act="dismissCreds">Dismiss</button></span></div>` : ""}
   <form data-form="addUser" class="row"><label class="f">Full name<input type="text" name="name" required></label><label class="f">Email<input type="text" name="email" required></label>
    <label class="f">Role<select name="role"><option value="faculty">Faculty</option><option value="admin">Admin</option></select></label>
    <label class="f">Centre (faculty)<select name="centre">${opt(S.centres, S.centres[0])}</select></label>
    <label class="f">Temporary password<input type="text" name="password" value="${genPw()}" class="mono" required></label>
    <button class="pri" type="submit">Create account</button></form></div>
   <div class="card"><div class="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>
   ${S.users
     .map(
       (
         u,
       ) => `<tr><td><b>${esc(u.name)}</b>${u.id === me.id ? ' <span class="pill acc">you</span>' : ""}</td><td class="mono">${esc(u.email)}</td><td>${u.role === "admin" ? '<span class="pill ok">Admin</span>' : '<span class="pill">Faculty · ' + esc(u.centre) + "</span>"}</td>
    <td>${u.active ? '<span class="pill ok">Active</span>' : '<span class="pill bad">Disabled</span>'}${u.mustChange ? ' <span class="pill warn">must change password</span>' : ""}</td>
    <td style="white-space:nowrap">${u.id === me.id ? "" : `<button class="sm" data-act="resetPw" data-id="${u.id}">Reset password</button> <button class="sm" data-act="toggleUser" data-id="${u.id}">${u.active ? "Disable" : "Enable"}</button> <button class="sm danger" data-act="delUser" data-id="${u.id}">Remove</button>`}</td></tr>`,
     )
     .join("")}
   </tbody></table></div></div>
   <div class="grid2"><div class="card"><h3>Admin can</h3><ul class="small"><li>See every centre on the dashboard, Insights and log</li><li>Manage courses, batches, centres, learners and the class schedule</li><li>Create, disable and reset faculty and admin accounts</li><li>Open any centre’s register and change its marks</li></ul></div>
   <div class="card"><h3>Faculty can</h3><ul class="small"><li>Load the Meet sheet and answer name questions for their centre</li><li>Mark attendance and submit their own centre’s register</li><li>Add and edit learners in their own centre</li><li>See the log and Insights for their centre only</li></ul></div></div>
   ${V.csvOut ? `<div class="card"><header><h2>Copy this text</h2><button data-act="closeCsv">Close</button></header><textarea id="csvOut" rows="4" readonly>${esc(V.csvOut)}</textarea></div>` : ""}`;
}

function render() {
  const y = window.scrollY;
  document.querySelector(".shell").classList.toggle("solo", !V.user);
  if (!V.user) {
    V.menuOpen = false;
    document.body.style.overflow = "";
    $("#rail").innerHTML = "";
    $("#app").innerHTML = loginView();
    return;
  }
  fixCtx();
  const must = V.user.mustChange,
    pages = isAdmin() ? PAGES_ADMIN : PAGES_FAC;
  if (must) V.page = "account";
  else if (V.page !== "account" && !pages.find((p) => p[0] === V.page))
    V.page = pages[0][0];
  const who = `${esc(V.user.name)} · ${isAdmin() ? "Admin" : "Faculty, " + esc(V.role)}`,
    dark = curTheme() === "dark";
  $("#rail").innerHTML =
    `<div class="rail-top"><div class="brand">PW Skills<small>Offline course attendance portal</small></div><button class="sm rail-close" data-act="closeMenu" aria-label="Close menu"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>` +
    (must
      ? ""
      : pages
          .map(
            (p) =>
              `<a href="#${p[0]}" class="${V.page === p[0] ? "on" : ""}">${p[1]}</a>`,
          )
          .join("")) +
    `<div class="rail-extra"><span class="pill acc">${who}</span><div class="row">${must ? "" : '<button class="sm" data-act="goAccount">Account</button>'}<button class="sm" data-act="theme">${dark ? "Light mode" : "Dark mode"}</button><button class="sm" data-act="logout">Sign out</button></div></div>`;
  $("#rail").classList.toggle("open", !!V.menuOpen);
  $("#scrim").classList.toggle("open", !!V.menuOpen);
  document.body.style.overflow = V.menuOpen ? "hidden" : "";
  const fn = {
    dashboard: pgDashboard,
    insights: pgInsights,
    attendance: pgAttendance,
    log: pgLog,
    learners: pgLearners,
    schedule: pgSchedule,
    setup: pgSetup,
    users: pgUsers,
    account: pgAccount,
  }[V.page];
  $("#app").innerHTML =
    `<div class="top"><div class="row" style="align-items:center"><button class="menu-btn" data-act="menu" aria-label="Open menu" aria-expanded="${!!V.menuOpen}" aria-controls="rail"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>Menu</button><span class="top-brand">PW Skills</span><span class="muted small today">Today is ${fmtD(TODAY)}.</span></div><div class="row top-actions" style="align-items:center"><button class="sm" data-act="theme" aria-label="Switch between light and dark mode">${curTheme() === "dark" ? "Light mode" : "Dark mode"}</button><span class="pill acc">${esc(V.user.name)} · ${isAdmin() ? "Admin" : "Faculty, " + esc(V.role)}</span>${must ? "" : '<button class="sm" data-act="goAccount">Account</button>'}<button class="sm" data-act="logout">Sign out</button></div></div>` +
    fn();
  window.scrollTo(0, y);
  if (V.focusForm) {
    V.focusForm = false;
    const c = $("#learnerFormCard");
    if (c) {
      c.scrollIntoView({ behavior: "smooth", block: "start" });
      const n = c.querySelector("input[name=name]");
      if (n) n.focus({ preventScroll: true });
    }
  }
}
function go() {
  const p = location.hash.slice(1);
  if (p) V.page = p;
  V.menuOpen = false;
  render();
}
document.addEventListener("click", (e) => {
  if (V.menuOpen && e.target.closest("#rail a")) {
    V.menuOpen = false;
    setTimeout(render, 0);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && V.menuOpen) {
    V.menuOpen = false;
    render();
  }
});
window.addEventListener("hashchange", go);

/* ---------- actions ---------- */
function importMeet(text, fname) {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split("\n")[0],
    cnt = (ch) => first.split(ch).length;
  const d = cnt("\t") > cnt(",") ? "\t" : cnt(";") > cnt(",") ? ";" : ",";
  const t = parseCSV(text, d);
  if (t.length < 2) return toast("The sheet has no data rows.");
  const h = t[0].map((x) => x.trim().toLowerCase());
  const ix = (re) => h.findIndex((x) => re.test(x));
  const iF = ix(/first/),
    iLn = ix(/last|surname/),
    iN = h.findIndex(
      (x, i) => /name|participant/.test(x) && i !== iF && i !== iLn,
    );
  const iE = ix(/mail/),
    iJ = ix(/join|enter/),
    iL = ix(/exit|leave|left/),
    iD = ix(/dur/);
  const blanks = h.map((x, i) => (x === "" ? i : -1)).filter((i) => i >= 0);
  if (iF < 0 && iN < 0)
    return toast(
      "No name column found. Expected a header such as “Full name” or “First name”.",
    );
  const rows = t
    .slice(1)
    .map((r) => {
      const join = iJ >= 0 ? parseTime(r[iJ]) : null,
        leave = iL >= 0 ? parseTime(r[iL]) : null,
        dur = iD >= 0 ? parseDur(r[iD]) : null;
      const mins =
        dur != null
          ? dur
          : join != null && leave != null && leave >= join
            ? leave - join
            : 0;
      const name = (
        iF >= 0
          ? (r[iF] || "") + " " + (iLn >= 0 ? r[iLn] || "" : "")
          : r[iN] || ""
      )
        .replace(/\s+/g, " ")
        .trim();
      const real =
        blanks
          .map((i) => (r[i] || "").trim())
          .find((v) => v.includes("@") && !v.includes("*")) || "";
      return {
        name,
        email: iE >= 0 ? (r[iE] || "").trim() : "",
        real,
        join,
        leave,
        mins,
      };
    })
    .filter((r) => r.name);
  if (!rows.length) return toast("No participant rows found.");
  let msg = "";
  const cur = S.classes.find((c) => c.id === V.classId);
  const dm = (fname || "").match(/(20\d{2})[_-](\d{2})[_-](\d{2})/);
  if (dm) {
    const ds = `${dm[1]}-${dm[2]}-${dm[3]}`,
      same = classesOf(V.batchId).find((c) => c.date === ds);
    if (same) {
      V.classId = same.id;
      if (!cur || same.id !== cur.id)
        msg = ` Opened the class on ${fmtD(ds)}, matching the file name.`;
    } else if (cur && ds !== cur.date)
      msg = ` The file is dated ${fmtD(ds)} but this class is ${fmtD(cur.date)}. Add that date under Class schedule if this is a different class.`;
  }
  S.meet[V.classId] = {
    rows,
    fileName: fname || "pasted sheet",
    at: Date.now(),
  };
  save();
  render();
  toast(`Loaded ${rows.length} rows.` + msg, msg ? 6000 : 2600);
}
function copyText(text) {
  V.csvOut = text;
  const done = () => {
    toast("Copied to clipboard.");
    V.csvOut = null;
    render();
  };
  try {
    navigator.clipboard.writeText(text).then(done, () => render());
  } catch (e) {
    render();
  }
}
function regCsv() {
  const co = compute(V.classId, centre());
  return [
    "Date,Centre,Roll no,Name,Phone,Email,Status,Attended,Join,Leave,Minutes",
  ]
    .concat(
      co.rows.map((r) =>
        [
          co.cls.date,
          centre(),
          r.l.roll,
          r.l.name,
          r.l.phone,
          r.l.email,
          r.status === "P" ? "Present" : r.status === "L" ? "Late" : "Absent",
          r.mode || "",
          fmtT(r.join),
          fmtT(r.leave),
          r.mins,
        ]
          .map(csvCell)
          .join(","),
      ),
    )
    .join("\n");
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-act]");
  if (!a) return;
  const act = a.dataset.act,
    ce = centre(),
    id = a.dataset.id;
  if (
    [
      "delBatch",
      "delCourse",
      "delClass",
      "forget",
      "resetDemo",
      "toggleUser",
      "delUser",
      "resetPw",
      "copyBackup",
      "restoreData",
      "cancelRestore",
    ].includes(act) &&
    !isAdmin()
  )
    return toast("Only admins can do that.");
  const ek = (lid) => V.classId + "|" + lid;
  const rowOf = (lid) => compute(V.classId, ce).rows.find((r) => r.id === lid);
  switch (act) {
    case "menu":
      V.menuOpen = !V.menuOpen;
      break;
    case "closeMenu":
      V.menuOpen = false;
      break;
    case "logout":
      V.menuOpen = false;
      V.user = null;
      V.role = null;
      V.loginErr = null;
      try {
        sessionStorage.removeItem(KEY + "-sess");
      } catch (e) {}
      history.replaceState(null, "", location.pathname);
      break;
    case "goAccount":
      V.menuOpen = false;
      V.page = "account";
      location.hash = "account";
      render();
      return;
    case "copyBackup":
      return copyText(JSON.stringify(S));
    case "cancelRestore":
      V.confirmRestore = false;
      V.restoreText = "";
      break;
    case "restoreData": {
      const t = ($("#restoreBox").value || "").trim();
      if (!t) return toast("Paste a backup first.");
      let o;
      try {
        o = JSON.parse(t);
      } catch (e) {
        return toast(
          "That is not a valid backup. Copy the whole text again.",
          4000,
        );
      }
      const ok =
        o &&
        o.settings &&
        ["courses", "batches", "learners", "classes", "centres", "users"].every(
          (k) => Array.isArray(o[k]),
        ) &&
        o.users.some((u) => u.role === "admin" && u.active);
      if (!ok)
        return toast(
          "This backup is incomplete or has no active admin account.",
          4500,
        );
      if (!V.confirmRestore) {
        V.confirmRestore = true;
        V.restoreText = t;
        break;
      }
      S = Object.assign({ meet: {}, edits: {}, memory: {}, final: {} }, o);
      V.user = null;
      V.role = null;
      V.confirmRestore = false;
      V.restoreText = "";
      try {
        sessionStorage.removeItem(KEY + "-sess");
      } catch (e) {}
      save();
      render();
      toast("Backup restored. Sign in again.", 4000);
      return;
    }
    case "fillDemo": {
      const f = document.querySelector("form[data-form=login]");
      f.querySelector("[name=email]").value = a.dataset.e;
      f.querySelector("[name=password]").value = a.dataset.p;
      V.loginErr = null;
      const er = f.querySelector(".banner");
      if (er) er.remove();
      f.querySelector("button[type=submit]").focus();
      return;
    }
    case "dismissCreds":
      V.newCreds = null;
      break;
    case "copyCreds":
      return copyText(
        `PW Skills attendance portal\nEmail: ${V.newCreds.email}\nTemporary password: ${V.newCreds.pw}`,
      );
    case "toggleUser": {
      const u = S.users.find((x) => x.id === id);
      if (!u || u.id === V.user.id) return;
      if (u.active && u.role === "admin" && activeAdmins() <= 1)
        return toast("Keep at least one active admin.");
      u.active = !u.active;
      toast(u.active ? "Account enabled." : "Account disabled.");
      break;
    }
    case "delUser": {
      const u = S.users.find((x) => x.id === id);
      if (!u || u.id === V.user.id) return;
      if (u.role === "admin" && u.active && activeAdmins() <= 1)
        return toast("Keep at least one active admin.");
      S.users = S.users.filter((x) => x.id !== id);
      toast("Account removed.");
      break;
    }
    case "resetPw": {
      const u = S.users.find((x) => x.id === id);
      if (!u) return;
      const pw = genPw();
      hashPw(pw, u.salt).then((h) => {
        u.hash = h;
        u.mustChange = true;
        V.newCreds = {
          title: "Password reset",
          name: u.name,
          email: u.email,
          pw,
        };
        save();
        render();
      });
      return;
    }
    case "theme": {
      const n = curTheme() === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", n);
      try {
        localStorage.setItem(KEY + "-theme", n);
      } catch (e) {}
      break;
    }
    case "loadSample": {
      const c = S.classes.find((x) => x.id === V.classId);
      S.meet[c.id] = {
        rows: genMeet(c, false),
        fileName: "sample-meet-" + c.date + ".csv",
        at: Date.now(),
      };
      toast("Sample Meet sheet loaded.");
      break;
    }
    case "removeMeet":
      delete S.meet[V.classId];
      break;
    case "usePaste": {
      const t = $("#pasteBox").value;
      if (!t.trim()) return toast("Paste the sheet text first.");
      importMeet(t, "pasted sheet");
      return;
    }
    case "yes":
      S.memory[a.dataset.key] = { learnerId: a.dataset.lid };
      toast("Saved. This person will be recognised next time.");
      break;
    case "assign": {
      const sel = a.closest(".dcard").querySelector("select");
      S.memory[a.dataset.key] = { learnerId: sel.value };
      toast("Assigned and remembered.");
      break;
    }
    case "ignore":
      S.memory[a.dataset.key + "@" + ce] = { ignore: true };
      toast(`Marked as not from ${ce}.`);
      break;
    case "forget":
      delete S.memory[a.dataset.key];
      break;
    case "setStatus": {
      const r = rowOf(id);
      const ed = S.edits[ek(id)] || {};
      ed.status = a.dataset.v;
      if (a.dataset.v === "A") ed.mode = null;
      else if (!ed.mode) ed.mode = r.source === "meet" ? "online" : "offline";
      S.edits[ek(id)] = ed;
      break;
    }
    case "setMode": {
      const ed = S.edits[ek(id)] || {};
      ed.mode = a.dataset.v;
      S.edits[ek(id)] = ed;
      break;
    }
    case "markOffline":
      S.edits[ek(id)] = { status: "P", mode: "offline" };
      break;
    case "resetEdit":
      delete S.edits[ek(id)];
      break;
    case "submit":
      finalize(V.classId, ce);
      toast("Register submitted.");
      break;
    case "reopen":
      delete S.final[V.classId + "|" + ce];
      break;
    case "copyReg":
      return copyText(regCsv());
    case "copyLog": {
      const rows = logRows();
      return copyText(
        ["Date,Course,Batch,Centre,Roll no,Learner,Status,Attended,Register"]
          .concat(
            rows.map((x) =>
              [
                x.c.date,
                x.course.name,
                x.b.name,
                x.ce,
                x.r.l.roll,
                x.r.l.name,
                x.r.status === "P"
                  ? "Present"
                  : x.r.status === "L"
                    ? "Late"
                    : "Absent",
                x.r.mode || "",
                x.sub ? "Submitted" : "Draft",
              ]
                .map(csvCell)
                .join(","),
            ),
          )
          .join("\n"),
      );
    }
    case "copyInsights": {
      const D = dataset();
      return copyText(
        [
          "Roll no,Learner,Centre,Attended,Total classes,Attendance %,Online,Offline,Late",
        ]
          .concat(
            learnerStats(D).map(({ l, s }) =>
              [
                l.roll,
                l.name,
                l.centre,
                s.p,
                s.n,
                s.pct == null ? "" : s.pct,
                s.on,
                s.off,
                s.late,
              ]
                .map(csvCell)
                .join(","),
            ),
          )
          .join("\n"),
      );
    }
    case "closeCsv":
      V.csvOut = null;
      render();
      return;
    case "openCell":
      V.classId = a.dataset.cls;
      V.centre = a.dataset.ce;
      V.page = "attendance";
      location.hash = "attendance";
      break;
    case "editLearner":
      V.editLearner = id;
      V.focusForm = true;
      break;
    case "cancelEdit":
      V.editLearner = null;
      break;
    case "delLearner": {
      const l0 = S.learners.find((x) => x.id === id);
      if (l0 && !isAdmin() && l0.centre !== V.role)
        return toast("You can only remove learners from your own centre.");
      S.learners = S.learners.filter((l) => l.id !== id);
      break;
    }
    case "delClass":
      S.classes = S.classes.filter((c) => c.id !== id);
      delete S.meet[id];
      break;
    case "delBatch": {
      S.batches = S.batches.filter((b) => b.id !== id);
      S.learners = S.learners.filter((l) => l.batchId !== id);
      S.classes = S.classes.filter((c) => c.batchId !== id);
      break;
    }
    case "delCourse":
      S.courses = S.courses.filter((c) => c.id !== id);
      break;
    case "previewImport": {
      V.importText = $("#impBox").value;
      if (!V.importText.trim()) return toast("Paste some learners first.");
      V.importPreview = {
        batchId: V.batchId,
        rows: buildPreview(V.importText, V.batchId),
      };
      V.importNote = null;
      break;
    }
    case "cancelPreview":
      V.importPreview = null;
      V.importText = "";
      break;
    case "toggleMissing":
      V.onlyMissing = !V.onlyMissing;
      break;
    case "confirmImport": {
      const pv = V.importPreview;
      if (!pv) break;
      const ok = pv.rows.filter((r) => !r.skip),
        newC = [];
      for (const r of ok) {
        let ce2 = S.centres.find(
          (c) => c.toLowerCase() === r.campus.toLowerCase(),
        );
        if (!ce2) {
          ce2 = r.campus;
          S.centres.push(ce2);
          newC.push(ce2);
        }
        S.learners.push({
          id: "l" + uid(),
          batchId: pv.batchId,
          name: r.name,
          roll: r.roll || genRoll(pv.batchId, ce2),
          phone: r.phone,
          email: r.email,
          centre: ce2,
        });
      }
      const noE = ok.filter((r) => r.warns.includes("no email")).length,
        noP = ok.filter((r) => r.warns.includes("no phone")).length,
        sk = pv.rows.filter((r) => r.skip);
      V.importNote =
        `Added ${ok.length} learner${ok.length === 1 ? "" : "s"}.` +
        (noE || noP
          ? ` Missing details: ${noE} without email, ${noP} without phone.`
          : "") +
        (newC.length ? ` New campus: ${newC.join(", ")}.` : "") +
        (sk.length
          ? ` Skipped ${sk.length}: ${sk
              .slice(0, 5)
              .map((r) => (r.name || "blank row") + " (" + r.skip + ")")
              .join("; ")}${sk.length > 5 ? "…" : ""}.`
          : "");
      V.importPreview = null;
      V.importText = "";
      break;
    }
    case "ignoreAll":
      S.memory[a.dataset.key] = { ignoreAll: true };
      toast("Ignored for every centre and class.");
      break;
    case "ignoreAllStaff": {
      compute(V.classId, ce)
        .pending.filter((p) => p.kind === "staff")
        .forEach((p) => {
          S.memory[p.agg.key] = { ignoreAll: true };
        });
      toast("Ignored. Remembered for later classes.");
      break;
    }
    case "notStaff":
      V.notStaff = V.notStaff || {};
      V.notStaff[a.dataset.key] = true;
      break;
    case "fitClass": {
      const c = S.classes.find((x) => x.id === V.classId);
      c.start = +a.dataset.s;
      c.end = +a.dataset.e;
      toast("Class time updated.");
      break;
    }
    case "resetDemo": {
      const u = S.users;
      S = seed();
      seedHistory();
      S.users = u;
      V.classId = "";
      break;
    }
    default:
      return;
  }
  save();
  render();
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.dataset.lg) {
    V.lg[t.dataset.lg] = t.value;
    if (t.dataset.lg === "courseId") V.lg.batchId = "";
    render();
    return;
  }
  const c = t.dataset.chg;
  if (!c) return;
  if (c === "file") {
    const f = t.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => importMeet(String(r.result), f.name);
    r.readAsText(f);
    return;
  }
  if (c === "role") {
    V.role = t.value;
  } else if (c === "course") {
    V.courseId = t.value;
    V.batchId = "";
    V.classId = "";
  } else if (c === "batch") {
    V.batchId = t.value;
    V.classId = "";
  } else if (c === "class") V.classId = t.value;
  else if (c === "centre") V.centre = t.value;
  else if (c === "lcentre") V.lcentre = t.value;
  V.csvOut = null;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.hasAttribute("data-lgq")) {
    V.lg.q = e.target.value;
    $("#logOut").innerHTML = logTable();
  }
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f)),
    k = f.dataset.form;
  if (
    [
      "addCourse",
      "addBatch",
      "addCentre",
      "saveSettings",
      "addClass",
      "addRecurring",
      "addUser",
    ].includes(k) &&
    !isAdmin()
  )
    return toast("Only admins can do that.");
  switch (k) {
    case "login":
      doLogin(d);
      return;
    case "addUser":
      addUser(d);
      return;
    case "changePw":
      changePw(d);
      return;
    case "addCourse": {
      const id = "c" + uid();
      S.courses.push({ id, name: d.name.trim() });
      V.courseId = id;
      toast("Course added. Now add a batch for it.");
      break;
    }
    case "addBatch": {
      const id = "b" + uid();
      S.batches.push({
        id,
        courseId: d.courseId,
        name: d.name.trim(),
        start: d.start,
      });
      V.courseId = d.courseId;
      V.batchId = id;
      toast("Batch added.");
      break;
    }
    case "addCentre":
      if (
        S.centres.some((c) => c.toLowerCase() === d.name.trim().toLowerCase())
      )
        return toast("That centre already exists.");
      S.centres.push(d.name.trim());
      break;
    case "saveSettings":
      S.settings = {
        late: +d.late || 0,
        minPct: Math.min(100, Math.max(1, +d.minPct || 50)),
      };
      toast("Rules saved.");
      break;
    case "saveLearner": {
      const name = d.name.trim();
      if (!name) return toast("Name is required.");
      if (!isAdmin()) d.centre = V.role;
      if (d.id && !isAdmin()) {
        const c0 = S.learners.find((l) => l.id === d.id);
        if (!c0 || c0.centre !== V.role)
          return toast("You can only edit learners from your own centre.");
      }
      if (!d.centre) return toast("Campus is required.");
      const roll = d.roll.trim();
      if (roll && S.learners.some((l) => l.roll === roll && l.id !== d.id))
        return toast("That roll number is already used by another learner.");
      const o = {
        name,
        phone: d.phone.trim(),
        email: d.email.trim(),
        centre: d.centre,
      };
      const miss = [!o.email && "email", !o.phone && "phone"]
        .filter(Boolean)
        .join(" and ");
      if (d.id) {
        const cur = S.learners.find((l) => l.id === d.id);
        Object.assign(cur, o, { roll: roll || cur.roll });
        V.editLearner = null;
        toast(
          "Learner updated." + (miss ? " Still missing " + miss + "." : ""),
          3400,
        );
      } else {
        S.learners.push({
          id: "l" + uid(),
          batchId: V.batchId,
          roll: roll || genRoll(V.batchId, d.centre),
          ...o,
        });
        toast("Learner added." + (miss ? " Missing " + miss + "." : ""), 3400);
      }
      break;
    }
    case "addClass": {
      if (parseTime(d.end) <= parseTime(d.start))
        return toast("End time must be after start time.");
      if (S.classes.some((c) => c.batchId === V.batchId && c.date === d.date))
        return toast("A class already exists on that date.");
      const id = "k" + uid();
      S.classes.push({
        id,
        batchId: V.batchId,
        date: d.date,
        start: parseTime(d.start),
        end: parseTime(d.end),
        topic: d.topic.trim(),
      });
      toast("Class added.");
      break;
    }
    case "addRecurring": {
      let n = 0;
      const end = new Date(d.to + "T00:00:00");
      for (
        let x = new Date(d.from + "T00:00:00");
        x <= end;
        x.setDate(x.getDate() + 1)
      ) {
        if (d["d" + x.getDay()] == null) continue;
        const ds = `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
        if (S.classes.some((c) => c.batchId === V.batchId && c.date === ds))
          continue;
        S.classes.push({
          id: "k" + uid(),
          batchId: V.batchId,
          date: ds,
          start: parseTime(d.start),
          end: parseTime(d.end),
          topic: "",
        });
        n++;
      }
      toast(`${n} class${n === 1 ? "" : "es"} added.`);
      break;
    }
    default:
      return;
  }
  save();
  render();
});

/* ---------- boot ---------- */
S = load();
if (!S || !S.settings) {
  S = seed();
  seedHistory();
  save();
}
V = {
  page: location.hash.slice(1) || "dashboard",
  role: null,
  user: null,
  loginErr: null,
  newCreds: null,
  courseId: "c1",
  batchId: "b1",
  classId: "",
  centre: "Noida",
  lcentre: "",
  editLearner: null,
  csvOut: null,
  lg: {
    courseId: "",
    batchId: "",
    from: "",
    to: "",
    centre: "",
    status: "",
    mode: "",
    q: "",
  },
};
V.classId = defClass("b1");
(async () => {
  if (!S.users || !S.users.length) {
    S.users = await seedUsers();
    save();
  }
  try {
    const id = sessionStorage.getItem(KEY + "-sess"),
      u = id && S.users.find((x) => x.id === id && x.active);
    if (u) {
      V.user = u;
      V.role = u.role === "admin" ? "admin" : u.centre;
      V.centre = u.role === "admin" ? S.centres[0] : u.centre;
    }
  } catch (e) {}
  render();
})();
