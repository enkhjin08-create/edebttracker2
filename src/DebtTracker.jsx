import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Plus,
  X,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Repeat,
  Check,
  ArrowUpCircle,
  ArrowDownCircle,
  Inbox,
  Lock,
  Delete,
  CalendarDays,
  Settings,
  Copy,
  PiggyBank,
  Landmark,
  Bell,
  ArrowLeft,
} from "lucide-react";
import { storage, touchProfile, listProfiles, getPremium, listPremium, setPremium, ADMIN_EMAIL } from "./storage.js";
import { auth } from "./firebase.js";
import {
  watchUser,
  signIn,
  signUp,
  resetPassword,
  signOutUser,
  resendVerification,
  refreshUser,
  authErrorMessage,
} from "./auth.js";

// ---------- Design tokens ----------
const COLORS = {
  paper: "#F5F1E8",
  paperDeep: "#ECE4D2",
  ink: "#2A2620",
  inkSoft: "#6B6356",
  line: "#DCD0B8",
  wine: "#7C3B3B",
  wineSoft: "#EFDDD9",
  forest: "#3D6B52",
  forestSoft: "#DCEAE0",
  ochre: "#B5812E",
  ochreSoft: "#F2E3C4",
  cream: "#FFFCF5",
};

const WEEKDAYS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

// ---------- Helpers ----------
function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function monthKeyOf(year, month) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function fmtAmount(n) {
  const num = Number(n) || 0;
  return num.toLocaleString("mn-MN", { maximumFractionDigits: 2 }) + "₮";
}

// Formats a raw numeric string with thousands separators: "3400000" -> "3,400,000" (keeps decimals).
function groupDigits(raw) {
  const str = String(raw ?? "");
  const [int, dec] = str.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return dec !== undefined ? `${grouped}.${dec}` : grouped;
}

// Money input: shows 3,400,000 while the stored value stays the raw digits.
function MoneyInput({ value, onChange, ...props }) {
  const ref = useRef(null);
  const caret = useRef(null);
  function handle(e) {
    const el = e.target;
    const before = el.value.slice(0, el.selectionStart).replace(/[^0-9.]/g, "").length;
    let raw = el.value.replace(/[^0-9.]/g, "");
    const firstDot = raw.indexOf(".");
    if (firstDot !== -1) raw = raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, "").slice(0, 2);
    caret.current = before;
    onChange(raw);
  }
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current === null || document.activeElement !== el) return;
    let count = 0;
    let pos = 0;
    const text = el.value;
    while (pos < text.length && count < caret.current) {
      if (/[0-9.]/.test(text[pos])) count++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  });
  return <input {...props} ref={ref} value={groupDigits(value)} onChange={handle} inputMode="decimal" />;
}

// What's new — newest first. Add an entry with a higher id to notify users again.
const UPDATES = [
  { id: 19, date: "2027-01-02", title: "Өдөр бүрийн төлбөр, хуримтлал", text: "Автоматаар татагддаг зээл, төлбөрийн өнгөрсөн өдрүүдийг нэг дор «төлсөн» болгох товч нэмлээ (нүүр хуудасны шар мэдэгдэл). Хадгаламжид «өдөр бүр хуримтлуулах дүн» оруулбал өнгөрсөн өдрүүдийг нэг товчоор нэмнэ." },
  { id: 18, date: "2027-01-02", title: "Хадгаламж шинэчлэгдлээ", text: "Одоо хэд хэдэн хадгаламжийн зорилго тавьж болно (гэр, аялал, нөөц сан...). Зорилго бүрд сард хуримтлуулах дүн оруулбал Төлөвлөгөө хэсэг сар бүрийн үлдэгдлээс хасч тооцно. Хуучин хадгаламж автоматаар нэг зорилго болж шилжсэн. Хуудас өргөн болсон." },
  { id: 17, date: "2026-12-29", title: "Премиум", text: "Хуанли, төлбөрийн бүртгэл үнэгүй хэвээр. Зээл, Төлөвлөгөө, Хадгаламж хэсэг 14 хоногийн туршилтын дараа (бүртгүүлснээс хойш) премиум (5,500₮/сар) болно." },
  { id: 16, date: "2026-12-28", title: "Төлөвлөгөө", text: "Зээл хуудсанд «Төлөвлөгөө» нэмэгдлээ: орлогын эх үүсвэрээ оруулбал сар бүр төлбөрөө төлөөд хэд үлдэх, дутах сар, хамгийн их үлдэх саруудыг харуулна." },
  { id: 15, date: "2026-12-23", title: "Утсанд апп шиг суулгах", text: "Тохиргоо → «Утсанд апп шиг суулгах» хэсэгт iPhone, Android-д нүүр дэлгэцэнд нэмэх заавар нэмэгдлээ." },
  { id: 14, date: "2026-12-22", title: "Зээлийн тайлан", text: "Зээл хаахдаа сүүлийн төлөлтөө оруулна. Хаасны дараа нийт төлсөн, хүүнд төлсөн, хэмнэсэн дүн, хугацаанаасаа хэр түрүүлж хаасан тайлан гарна. Хаасан зээл дээрээс \"Тайлан харах\"-аар дахин үзнэ." },
  { id: 13, date: "2026-12-10", title: "Зээл хаах", text: "Зээлээ төлж дуусахад \"Зээл хаах\" товч дарвал баяр хүргэнэ. Хаасан зээлийн үлдэгдэл 0 болж, хуанлиас ирээдүйн төлөлтүүд арилна. Хаасан зээл тусдаа жагсаалтад хадгалагдана." },
  { id: 12, date: "2026-12-07", title: "Зээлийн урьдчилсан төлөлт", text: "Зээл дээр хуваарьт төлбөрөөс илүү төлсөн дүнг огноотойгоор бүртгэнэ. Үлдэгдэл зээлээс шууд хасагдана." },
  { id: 11, date: "2026-12-03", title: "Өдөр бүрийн төлбөр", text: "Өдөр бүр төлдөг зээл, төлбөрийг нэмж болно. Эхлэх болон дуусах өдрөө сонгоно." },
  { id: 10, date: "2026-12-03", title: "Зээлийн зөвлөмж", text: "Зээлийн хуудас дээр аль зээлийг түрүүлж төлөх, хүү өндөр зээл, үлдсэн хүүгийн зардал, хугацаа хэтэрсэн төлбөр зэрэг зөвлөмж гарна." },
  { id: 9, date: "2026-12-03", title: "Зээлийн хугацаа, хүү, хүүтэйгээ нийт төлөх дүн", text: "Зээл бүрт хугацаа (сар), хүү (сарын/жилийн), өмнө төлсөн дүнг оруулна. Нийт хэдийг хүүтэйгээ төлөх, үлдсэн төлөлт хэд болохыг харуулна." },
  { id: 8, date: "2026-12-03", title: "Зээл бүртгэх хэсэг", text: "Нүүр хуудасны банкны дүрстэй товчоор орно. Авсан зээл, төлсөн, үлдэгдэл, мөн зээлийн мөнгийг юунд зарцуулсан бүртгэлтэй." },
  { id: 7, date: "2026-12-03", title: "Дуусах өдөртэй төлбөр", text: "Сар бүрийн болон 7 хоног бүрийн төлбөрт дуусах өдөр сонгож болно." },
  { id: 6, date: "2026-12-03", title: "7 хоног бүрийн төлбөр", text: "Жишээ нь ням гариг бүр цалин өгдөг бол гарагаа сонгоход сар бүрийн бүх ням гарагт хуанли дээр гарна." },
  { id: 5, date: "2026-12-03", title: "Сард 2 удаа төлөх төлбөр", text: "\"X удаа\" хэсэгт өдрүүдээ (жишээ нь 5,20) бичиж автоматаар үүсгэнэ. Нийт, төлсөн, үлдсэн дүн харагдана." },
  { id: 4, date: "2026-12-03", title: "Хуанлийн хажууд тухайн өдрийн төлбөр", text: "Өдөр дээр дарахад тэр өдрийн төлбөр хажууд гарна. Бүх бүртгэл тусдаа \"Бүх бүртгэл\" товчоор нээгдэнэ." },
  { id: 3, date: "2026-12-03", title: "Дүнгийн таслал", text: "Дүн оруулахад 3,400,000 гэж 3 оронтой таслалтай харагдана." },
  { id: 2, date: "2026-12-01", title: "Линк хуваалцахад зураг гарна", text: "Facebook дээр линкээ хуваалцахад app-ийн зураг, гарчигтай preview гарна." },
];
const LATEST_UPDATE_ID = UPDATES[0].id;

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// An entry's schedule can be:
//  - "once": a single dueDate
//  - "monthly": repeats every month forever on dueDay
//  - "custom": a fixed list of specific dates (e.g. a 4-payment installment)
const WEEKDAY_NAMES = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];

function getScheduleType(entry) {
  if (entry.scheduleType) return entry.scheduleType;
  return entry.isRecurring ? "monthly" : "once";
}

function scheduleLabel(entry) {
  const schedule = getScheduleType(entry);
  if (schedule === "monthly") return entry.endDate ? `сар бүр · ${entry.endDate} хүртэл` : "сар бүр";
  if (schedule === "daily") return `өдөр бүр${entry.startDate ? ` · ${entry.startDate}-с` : ""}${entry.endDate ? ` · ${entry.endDate} хүртэл` : ""}`;
  if (schedule === "weekly") return `7 хоног бүр ${WEEKDAY_NAMES[entry.weekday ?? 0]}${entry.endDate ? ` · ${entry.endDate} хүртэл` : ""}`;
  if (schedule === "custom") {
    const total = (entry.customDates || []).length;
    const paid = (entry.paidDates || []).length;
    return `${paid}/${total} төлсөн`;
  }
  return null;
}

function formatDateInput(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Quick-generate N equally-spaced monthly dates starting from startDateStr,
// used for installment-style debts (e.g. "4 удаа сар бүр адил дүнгээр").
function generateCustomDates(startDateStr, count) {
  const start = new Date(startDateStr + "T00:00:00");
  const dates = [];
  for (let i = 0; i < count; i++) {
    const totalMonth = start.getMonth() + i;
    const year = start.getFullYear() + Math.floor(totalMonth / 12);
    const month = ((totalMonth % 12) + 12) % 12;
    const numDays = daysInMonth(year, month);
    const day = Math.min(start.getDate(), numDays);
    dates.push(formatDateInput(new Date(year, month, day)));
  }
  return dates;
}

// Generate `count` dates on the given days of each month (e.g. [5, 20]), starting on/after startDateStr.
function generateDatesOnDays(startDateStr, days, count) {
  const start = new Date(startDateStr + "T00:00:00");
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const dates = [];
  let y = start.getFullYear();
  let m = start.getMonth();
  while (dates.length < count && dates.length < 500) {
    const nd = daysInMonth(y, m);
    for (const d of sorted) {
      const dt = new Date(y, m, Math.min(d, nd));
      if (dt >= start && dates.length < count) dates.push(formatDateInput(dt));
    }
    m++;
    if (m > 11) { m = 0; y++; }
  }
  return dates;
}

// Total / paid / remaining money for a fixed-payment (custom) loan.
function loanSummary(entry) {
  if (getScheduleType(entry) !== "custom") return null;
  const amt = Number(entry.amount) || 0;
  const total = (entry.customDates || []).length * amt;
  const paid = (entry.paidDates || []).length * amt;
  return { total, paid, remaining: total - paid };
}

// unpaid "owe" payments whose date is before today, looking back 3 months
function pastUnpaidGroups(entries) {
  const now = new Date();
  const todayStr = formatDateInput(now);
  const owe = entries.filter((e) => e.type === "owe");
  const groups = {};
  for (let back = 2; back >= 0; back--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - back, 1);
    getOccurrencesForMonth(owe, dt.getFullYear(), dt.getMonth()).forEach((o) => {
      if (o.isPaid) return;
      if (formatDateInput(new Date(dt.getFullYear(), dt.getMonth(), o.day)) >= todayStr) return;
      const g = groups[o.entry.id] || (groups[o.entry.id] = { entry: o.entry, keys: [], total: 0 });
      g.keys.push(o.occKey);
      g.total += Number(o.entry.amount) || 0;
    });
  }
  return Object.values(groups);
}

function getOccurrencesForMonth(entries, year, month) {
  const numDays = daysInMonth(year, month);
  const mKey = monthKeyOf(year, month);
  const occ = [];
  entries.forEach((e) => {
    const schedule = getScheduleType(e);
    if (schedule === "monthly") {
      const day = Math.min(e.dueDay, numDays);
      if (e.endDate && formatDateInput(new Date(year, month, day)) > e.endDate) return;
      occ.push({
        entry: e,
        day,
        occKey: mKey,
        isPaid: (e.paidMonths || []).includes(mKey),
      });
    } else if (schedule === "daily") {
      for (let d = 1; d <= numDays; d++) {
        const ds = formatDateInput(new Date(year, month, d));
        if (e.startDate && ds < e.startDate) continue;
        if (e.endDate && ds > e.endDate) continue;
        occ.push({ entry: e, day: d, occKey: ds, isPaid: (e.paidDates || []).includes(ds) });
      }
    } else if (schedule === "weekly") {
      for (let d = 1; d <= numDays; d++) {
        const dt = new Date(year, month, d);
        if (dt.getDay() === (e.weekday ?? 0)) {
          const ds = formatDateInput(dt);
          if (e.endDate && ds > e.endDate) continue;
          occ.push({ entry: e, day: d, occKey: ds, isPaid: (e.paidDates || []).includes(ds) });
        }
      }
    } else if (schedule === "custom") {
      (e.customDates || []).forEach((ds) => {
        const d = new Date(ds + "T00:00:00");
        if (d.getFullYear() === year && d.getMonth() === month) {
          occ.push({
            entry: e,
            day: d.getDate(),
            occKey: ds,
            isPaid: (e.paidDates || []).includes(ds),
          });
        }
      });
    } else if (e.dueDate) {
      const d = new Date(e.dueDate + "T00:00:00");
      if (d.getFullYear() === year && d.getMonth() === month) {
        occ.push({ entry: e, day: d.getDate(), occKey: e.id, isPaid: !!e.isPaid });
      }
    }
  });
  return occ.sort((a, b) => a.day - b.day);
}

// next due date (for sorting the master list), returns a Date or null
function nextDueDate(entry, fromDate) {
  const d = nextDueDateRaw(entry, fromDate);
  if (d && entry.endDate && formatDateInput(d) > entry.endDate) return null;
  return d;
}

function nextDueDateRaw(entry, fromDate) {
  const schedule = getScheduleType(entry);
  if (schedule === "monthly") {
    const y = fromDate.getFullYear();
    const m = fromDate.getMonth();
    const numDaysThis = daysInMonth(y, m);
    const dayThis = Math.min(entry.dueDay, numDaysThis);
    const mKeyThis = monthKeyOf(y, m);
    const paidThis = (entry.paidMonths || []).includes(mKeyThis);
    if (!paidThis) return new Date(y, m, dayThis);
    const nm = m === 11 ? 0 : m + 1;
    const ny = m === 11 ? y + 1 : y;
    const numDaysNext = daysInMonth(ny, nm);
    return new Date(ny, nm, Math.min(entry.dueDay, numDaysNext));
  }
  if (schedule === "daily") {
    let base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    if (entry.startDate && formatDateInput(base) < entry.startDate) base = new Date(entry.startDate + "T00:00:00");
    const paid = new Set(entry.paidDates || []);
    for (let i = 0; i < 400; i++) {
      const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      if (!paid.has(formatDateInput(dt))) return dt;
    }
    return base;
  }
  if (schedule === "weekly") {
    const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
    const diff = ((entry.weekday ?? 0) - base.getDay() + 7) % 7;
    return new Date(base.getFullYear(), base.getMonth(), base.getDate() + diff);
  }
  if (schedule === "custom") {
    const paidSet = new Set(entry.paidDates || []);
    const unpaid = (entry.customDates || []).filter((d) => !paidSet.has(d)).sort();
    if (unpaid.length === 0) return null;
    return new Date(unpaid[0] + "T00:00:00");
  }
  if (entry.dueDate) return new Date(entry.dueDate + "T00:00:00");
  return null;
}

// ---------- Small presentational pieces ----------
function StatCard({ label, amount, tone, icon }) {
  const toneColors = {
    wine: { bg: COLORS.wineSoft, fg: COLORS.wine },
    forest: { bg: COLORS.forestSoft, fg: COLORS.forest },
    ochre: { bg: COLORS.ochreSoft, fg: COLORS.ochre },
  }[tone];
  return (
    <div
      className="rounded-2xl p-4 flex items-center gap-3"
      style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
    >
      <div
        className="rounded-full p-2 flex items-center justify-center shrink-0"
        style={{ background: toneColors.bg, color: toneColors.fg }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs" style={{ color: COLORS.inkSoft }}>
          {label}
        </p>
        <p
          className="text-lg font-semibold truncate"
          style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.ink }}
        >
          {amount}
        </p>
      </div>
    </div>
  );
}

function MonthRing({ year, month, occurrences }) {
  const numDays = daysInMonth(year, month);
  const total = occurrences.length;
  const paid = occurrences.filter((o) => o.isPaid).length;
  const fraction = total > 0 ? paid / total : 0;
  const size = 168;
  const cx = size / 2;
  const cy = size / 2;
  const R = 58;
  const dotR = 50;
  const circumference = 2 * Math.PI * R;

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  function angleFor(day) {
    const frac = (day - 0.5) / numDays;
    return frac * 2 * Math.PI - Math.PI / 2;
  }

  return (
    <div className="flex items-center justify-center py-2">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={COLORS.line} strokeWidth="10" />
        <circle
          cx={cx}
          cy={cy}
          r={R}
          fill="none"
          stroke={COLORS.forest}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${circumference * fraction} ${circumference}`}
          transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: "stroke-dasharray 0.4s ease" }}
        />
        {occurrences.map((o, i) => {
          const a = angleFor(o.day);
          const x = cx + dotR * Math.cos(a);
          const y = cy + dotR * Math.sin(a);
          const color = o.entry.type === "owe" ? COLORS.wine : COLORS.forest;
          return (
            <circle
              key={o.entry.id + "-" + i}
              cx={x}
              cy={y}
              r={o.isPaid ? 3 : 4.5}
              fill={o.isPaid ? COLORS.cream : color}
              stroke={color}
              strokeWidth={o.isPaid ? 1.5 : 0}
            />
          );
        })}
        {isCurrentMonth &&
          (() => {
            const a = angleFor(today.getDate());
            const x1 = cx + (R + 7) * Math.cos(a);
            const y1 = cy + (R + 7) * Math.sin(a);
            const x2 = cx + (R - 7) * Math.cos(a);
            const y2 = cy + (R - 7) * Math.sin(a);
            return (
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={COLORS.ochre} strokeWidth="3" strokeLinecap="round" />
            );
          })()}
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          fontSize="20"
          fontWeight="600"
          fill={COLORS.ink}
          style={{ fontFamily: "'Space Grotesk', sans-serif" }}
        >
          {total > 0 ? Math.round(fraction * 100) + "%" : "—"}
        </text>
        <text x={cx} y={cy + 16} textAnchor="middle" fontSize="10" fill={COLORS.inkSoft}>
          {total > 0 ? `${paid}/${total} төлсөн` : "Төлбөр алга"}
        </text>
      </svg>
    </div>
  );
}

// ---------- Entry form modal ----------
function EntryModal({ initial, defaultDate, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || "");
  const [type, setType] = useState(initial?.type || "owe");
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "");
  const [scheduleType, setScheduleType] = useState(getScheduleType(initial || {}) || "once");
  const [endDate, setEndDate] = useState(initial?.endDate || "");
  const [startDate, setStartDate] = useState(initial?.startDate || defaultDate || formatDateInput(new Date()));
  const [weekday, setWeekday] = useState(initial?.weekday ?? 0);
  const [dueDay, setDueDay] = useState(initial?.dueDay ? String(initial.dueDay) : "1");
  const [dueDate, setDueDate] = useState(initial?.dueDate || defaultDate || "");
  const [customDates, setCustomDates] = useState(initial?.customDates || []);
  const [customCount, setCustomCount] = useState("4");
  const [customDays, setCustomDays] = useState("");
  const [customStart, setCustomStart] = useState(initial?.customDates?.[0] || defaultDate || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [error, setError] = useState("");

  function handleGenerateCustomDates() {
    const count = Number(customCount);
    if (!customStart) {
      setError("Эхний өдрөө сонгоно уу.");
      return;
    }
    if (!count || count < 1 || count > 36) {
      setError("Удаа тоог 1-36 хооронд оруулна уу.");
      return;
    }
    setError("");
    const days = customDays
      .split(/[^0-9]+/)
      .map(Number)
      .filter((n) => n >= 1 && n <= 31);
    setCustomDates(days.length ? generateDatesOnDays(customStart, days, count) : generateCustomDates(customStart, count));
  }

  function updateCustomDate(index, value) {
    setCustomDates((prev) => prev.map((d, i) => (i === index ? value : d)));
  }

  function removeCustomDate(index) {
    setCustomDates((prev) => prev.filter((_, i) => i !== index));
  }

  function addBlankCustomDate() {
    const last = customDates[customDates.length - 1];
    setCustomDates((prev) => [...prev, last || formatDateInput(new Date())]);
  }

  function handleSubmit() {
    if (!name.trim()) {
      setError("Нэрээ оруулна уу.");
      return;
    }
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError("Дүнгээ зөв оруулна уу.");
      return;
    }
    if (scheduleType === "monthly") {
      const d = Number(dueDay);
      if (!d || d < 1 || d > 31) {
        setError("Сарын өдрийг 1-31 хооронд оруулна уу.");
        return;
      }
    } else if (scheduleType === "custom") {
      const cleaned = customDates.filter((d) => !!d);
      if (cleaned.length === 0) {
        setError("Дор хаяж нэг өдөр нэмнэ үү.");
        return;
      }
    } else if (!dueDate) {
      setError("Огноогоо сонгоно уу.");
      return;
    }

    const cleanedCustomDates = [...new Set(customDates.filter((d) => !!d))].sort();

    onSave({
      id: initial?.id || genId(),
      name: name.trim(),
      type,
      amount: amt,
      scheduleType,
      isRecurring: scheduleType === "monthly",
      dueDay: scheduleType === "monthly" ? Number(dueDay) : null,
      weekday: scheduleType === "weekly" ? weekday : null,
      startDate: scheduleType === "daily" ? startDate : null,
      endDate: (scheduleType === "monthly" || scheduleType === "weekly" || scheduleType === "daily") && endDate ? endDate : null,
      dueDate: scheduleType === "once" ? dueDate : null,
      customDates: scheduleType === "custom" ? cleanedCustomDates : [],
      notes: notes.trim(),
      isPaid: initial?.isPaid || false,
      paidMonths: initial?.paidMonths || [],
      paidDates: initial?.paidDates || [],
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(38,32,24,0.45)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 max-h-[90vh] overflow-y-auto"
        style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2
            className="text-lg font-semibold"
            style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
          >
            {initial ? "Засах" : "Шинээр нэмэх"}
          </h2>
          <button onClick={onClose} aria-label="Хаах" style={{ color: COLORS.inkSoft }}>
            <X size={20} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
              Нэр (хүн / байгууллага / зориулалт)
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Жишээ: Хаан банк зээл, Сараа гуайд өгсэн мөнгө"
              className="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setType("owe")}
              className="flex-1 rounded-lg py-2 text-sm flex items-center justify-center gap-1.5"
              style={{
                background: type === "owe" ? COLORS.wineSoft : COLORS.paper,
                color: type === "owe" ? COLORS.wine : COLORS.inkSoft,
                border: `1px solid ${type === "owe" ? COLORS.wine : COLORS.line}`,
              }}
            >
              <ArrowUpCircle size={15} /> Би төлнө
            </button>
            <button
              onClick={() => setType("receivable")}
              className="flex-1 rounded-lg py-2 text-sm flex items-center justify-center gap-1.5"
              style={{
                background: type === "receivable" ? COLORS.forestSoft : COLORS.paper,
                color: type === "receivable" ? COLORS.forest : COLORS.inkSoft,
                border: `1px solid ${type === "receivable" ? COLORS.forest : COLORS.line}`,
              }}
            >
              <ArrowDownCircle size={15} /> Надад төлнө
            </button>
          </div>

          <div>
            <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
              Дүн (₮)
            </label>
            <MoneyInput
              value={amount}
              onChange={setAmount}
              placeholder="0"
              className="w-full rounded-lg px-3 py-2 text-sm outline-none"
              style={{
                border: `1px solid ${COLORS.line}`,
                background: COLORS.paper,
                color: COLORS.ink,
                fontFamily: "'IBM Plex Mono', monospace",
              }}
            />
          </div>

          <div>
            <label className="text-xs block mb-1.5" style={{ color: COLORS.inkSoft }}>
              Хэрхэн давтагддаг вэ?
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => setScheduleType("once")}
                className="rounded-lg py-2 text-xs"
                style={{
                  background: scheduleType === "once" ? COLORS.paperDeep : COLORS.paper,
                  color: scheduleType === "once" ? COLORS.ink : COLORS.inkSoft,
                  border: `1px solid ${scheduleType === "once" ? COLORS.ink : COLORS.line}`,
                }}
              >
                Нэг удаа
              </button>
              <button
                onClick={() => setScheduleType("monthly")}
                className="rounded-lg py-2 text-xs flex items-center justify-center gap-1"
                style={{
                  background: scheduleType === "monthly" ? COLORS.ochreSoft : COLORS.paper,
                  color: scheduleType === "monthly" ? COLORS.ochre : COLORS.inkSoft,
                  border: `1px solid ${scheduleType === "monthly" ? COLORS.ochre : COLORS.line}`,
                }}
              >
                <Repeat size={12} /> Сар бүр
              </button>
              <button
                onClick={() => setScheduleType("daily")}
                className="rounded-lg py-2 text-xs flex items-center justify-center gap-1"
                style={{
                  background: scheduleType === "daily" ? COLORS.ochreSoft : COLORS.paper,
                  color: scheduleType === "daily" ? COLORS.ochre : COLORS.inkSoft,
                  border: `1px solid ${scheduleType === "daily" ? COLORS.ochre : COLORS.line}`,
                }}
              >
                Өдөр бүр
              </button>
              <button
                onClick={() => setScheduleType("weekly")}
                className="rounded-lg py-2 text-xs flex items-center justify-center gap-1"
                style={{
                  background: scheduleType === "weekly" ? COLORS.wineSoft : COLORS.paper,
                  color: scheduleType === "weekly" ? COLORS.wine : COLORS.inkSoft,
                  border: `1px solid ${scheduleType === "weekly" ? COLORS.wine : COLORS.line}`,
                }}
              >
                7 хоног
              </button>
              <button
                onClick={() => setScheduleType("custom")}
                className="rounded-lg py-2 text-xs flex items-center justify-center gap-1"
                style={{
                  background: scheduleType === "custom" ? COLORS.forestSoft : COLORS.paper,
                  color: scheduleType === "custom" ? COLORS.forest : COLORS.inkSoft,
                  border: `1px solid ${scheduleType === "custom" ? COLORS.forest : COLORS.line}`,
                }}
              >
                <CalendarDays size={12} /> X удаа
              </button>
            </div>
          </div>

          {scheduleType === "monthly" && (
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
                Сарын аль өдөр төлөгддөг вэ?
              </label>
              <input
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value.replace(/[^0-9]/g, ""))}
                inputMode="numeric"
                placeholder="1-31"
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
              />
            </div>
          )}

          {(scheduleType === "monthly" || scheduleType === "weekly" || scheduleType === "daily") && (
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
                Дуусах өдөр (заавал биш)
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="flex-1 rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
                />
                {endDate && (
                  <button onClick={() => setEndDate("")} className="text-xs px-2" style={{ color: COLORS.inkSoft }}>
                    Арилгах
                  </button>
                )}
              </div>
            </div>
          )}

          {scheduleType === "daily" && (
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
                Эхлэх өдөр
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
              />
              <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>
                Өдөр бүр төлөх дүнгээ дээр оруулна. Өдөр бүрийг хуанли дээр ✓ гэж тэмдэглэнэ.
              </p>
            </div>
          )}

          {scheduleType === "weekly" && (
            <div>
              <label className="text-xs block mb-1.5" style={{ color: COLORS.inkSoft }}>
                7 хоногийн аль гаригт вэ?
              </label>
              <div className="grid grid-cols-7 gap-1">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button
                    key={d}
                    onClick={() => setWeekday(d)}
                    className="rounded-lg py-2 text-xs"
                    style={{
                      background: weekday === d ? COLORS.ink : COLORS.paper,
                      color: weekday === d ? COLORS.cream : COLORS.inkSoft,
                      border: `1px solid ${weekday === d ? COLORS.ink : COLORS.line}`,
                    }}
                  >
                    {WEEKDAY_NAMES[d].slice(0, 2)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {scheduleType === "once" && (
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
                Төлөх огноо
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
              />
            </div>
          )}

          {scheduleType === "custom" && (
            <div
              className="rounded-lg p-3"
              style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}` }}
            >
              <p className="text-xs mb-2" style={{ color: COLORS.inkSoft }}>
                Жишээ: 4 удаа сар бүр адил дүнгээр төлөх. Эхний өдөр, нийт удаа тоогоо оруулаад автоматаар үүсгэ.
                Сард 2 удаа бол "өдөр" талбарт 5,20 гэж бичнэ (удаа = нийт төлөлтийн тоо, жишээ нь 6 сар × 2 = 12).
                Дараа нь өдрүүдийг өөрчилж/устгаж болно.
              </p>
              <div className="flex gap-2 mb-2">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="flex-1 rounded-lg px-2 py-1.5 text-xs outline-none"
                  style={{ border: `1px solid ${COLORS.line}`, background: COLORS.cream, color: COLORS.ink }}
                />
                <input
                  value={customCount}
                  onChange={(e) => setCustomCount(e.target.value.replace(/[^0-9]/g, ""))}
                  inputMode="numeric"
                  placeholder="удаа"
                  className="w-16 rounded-lg px-2 py-1.5 text-xs outline-none text-center"
                  style={{ border: `1px solid ${COLORS.line}`, background: COLORS.cream, color: COLORS.ink }}
                />
                <input
                  value={customDays}
                  onChange={(e) => setCustomDays(e.target.value.replace(/[^0-9, ]/g, ""))}
                  placeholder="өдөр: 5,20"
                  className="w-20 rounded-lg px-2 py-1.5 text-xs outline-none text-center"
                  style={{ border: `1px solid ${COLORS.line}`, background: COLORS.cream, color: COLORS.ink }}
                />
                <button
                  onClick={handleGenerateCustomDates}
                  className="rounded-lg px-3 text-xs shrink-0"
                  style={{ background: COLORS.ink, color: COLORS.cream }}
                >
                  Үүсгэх
                </button>
              </div>

              {customDates.length > 0 && (
                <div className="space-y-1.5 mt-2">
                  {customDates.map((d, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span
                        className="text-xs w-5 shrink-0"
                        style={{ color: COLORS.inkSoft, fontFamily: "'IBM Plex Mono', monospace" }}
                      >
                        {i + 1}.
                      </span>
                      <input
                        type="date"
                        value={d}
                        onChange={(e) => updateCustomDate(i, e.target.value)}
                        className="flex-1 rounded-lg px-2 py-1.5 text-xs outline-none"
                        style={{ border: `1px solid ${COLORS.line}`, background: COLORS.cream, color: COLORS.ink }}
                      />
                      <button
                        onClick={() => removeCustomDate(i)}
                        aria-label="Устгах"
                        style={{ color: COLORS.inkSoft }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={addBlankCustomDate}
                className="text-xs flex items-center gap-1 mt-2"
                style={{ color: COLORS.inkSoft }}
              >
                <Plus size={12} /> Өдөр нэмэх
              </button>
            </div>
          )}

          <div>
            <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
              Тэмдэглэл (заавал биш)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full rounded-lg px-3 py-2 text-sm outline-none resize-none"
              style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }}
            />
          </div>

          {error && (
            <p className="text-xs" style={{ color: COLORS.wine }}>
              {error}
            </p>
          )}

          <button
            onClick={handleSubmit}
            className="w-full rounded-lg py-2.5 text-sm font-medium mt-1"
            style={{ background: COLORS.ink, color: COLORS.cream }}
          >
            Хадгалах
          </button>
        </div>
      </div>
    </div>
  );
}


// ---------- Sign in / sign up ----------
function AuthScreen() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup" | "reset"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function switchMode(next) {
    setMode(next);
    setError("");
    setInfo("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim();
    if (!mail) {
      setError("Имэйлээ оруулна уу.");
      return;
    }
    if (mode !== "reset" && !password) {
      setError("Нууц үгээ оруулна уу.");
      return;
    }
    setBusy(true);
    setError("");
    setInfo("");
    try {
      if (mode === "signin") {
        await signIn(mail, password);
      } else if (mode === "signup") {
        await signUp(mail, password);
      } else {
        await resetPassword(mail);
        setInfo("Нууц үг сэргээх холбоосыг имэйл рүү чинь илгээлээ. Spam хавтсаа бас шалгаарай.");
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const titles = {
    signin: "Нэвтрэх",
    signup: "Бүртгүүлэх",
    reset: "Нууц үг сэргээх",
  };
  const submitLabels = {
    signin: busy ? "Нэвтэрч байна..." : "Нэвтрэх",
    signup: busy ? "Бүртгэж байна..." : "Бүртгүүлэх",
    reset: busy ? "Илгээж байна..." : "Сэргээх холбоос илгээх",
  };

  const inputStyle = {
    border: `1px solid ${COLORS.line}`,
    background: COLORS.paper,
    color: COLORS.ink,
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: COLORS.paper, fontFamily: "'Inter', sans-serif" }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=Inter:wght@400;500;600&display=swap');`}</style>
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
      >
        <div className="flex justify-center mb-4">
          <img src="/icons/icon-192.png" alt="" width="56" height="56" style={{ borderRadius: 14 }} />
        </div>
        <h1
          className="text-lg font-semibold text-center mb-1"
          style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
        >
          {titles[mode]}
        </h1>
        <p className="text-xs text-center mb-5" style={{ color: COLORS.inkSoft }}>
          {mode === "signup"
            ? "Өөрийн зээл, төлбөрийн хуанлиа үүсгээрэй. Өгөгдөл чинь зөвхөн чамд харагдана."
            : mode === "reset"
            ? "Бүртгэлтэй имэйлээ оруулбал нууц үг шинээр тохируулах холбоос очно."
            : "Зээл, төлбөрийн хуанлиа үргэлжлүүлэхийн тулд нэвтэрнэ үү."}
        </p>

        <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
          Имэйл
        </label>
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@gmail.com"
          className="w-full rounded-lg px-3 py-2 text-sm outline-none mb-3"
          style={inputStyle}
        />

        {mode !== "reset" && (
          <>
            <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>
              Нууц үг {mode === "signup" && "(дор хаяж 6 тэмдэгт)"}
            </label>
            <input
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg px-3 py-2 text-sm outline-none mb-3"
              style={inputStyle}
            />
          </>
        )}

        {error && (
          <p className="text-xs mb-3" style={{ color: COLORS.wine }}>
            {error}
          </p>
        )}
        {info && (
          <p className="text-xs mb-3" style={{ color: COLORS.forest }}>
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-lg py-2.5 text-sm font-medium"
          style={{ background: COLORS.ink, color: COLORS.cream, opacity: busy ? 0.6 : 1 }}
        >
          {submitLabels[mode]}
        </button>

        <div className="mt-4 flex flex-col items-center gap-1.5 text-xs" style={{ color: COLORS.inkSoft }}>
          {mode === "signin" && (
            <>
              <button type="button" onClick={() => switchMode("reset")} className="underline">
                Нууц үгээ мартсан уу?
              </button>
              <button type="button" onClick={() => switchMode("signup")} className="underline">
                Бүртгэл байхгүй юу? Бүртгүүлэх
              </button>
            </>
          )}
          {mode === "signup" && (
            <button type="button" onClick={() => switchMode("signin")} className="underline">
              Бүртгэлтэй юу? Нэвтрэх
            </button>
          )}
          {mode === "reset" && (
            <button type="button" onClick={() => switchMode("signin")} className="underline">
              Нэвтрэх рүү буцах
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

// ---------- PIN lock screen ----------
function PinLock({ onUnlock, onCreate, pin: correctPin, title = "Санхүүгийн дэвтэр", subtitle }) {
  // onCreate => first-time setup: type a new code twice. Otherwise: check against `pin`.
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [firstPin, setFirstPin] = useState(null);

  function fail() {
    setShake(true);
    setTimeout(() => {
      setShake(false);
      setPin("");
      setFirstPin(null);
    }, 500);
  }

  function press(d) {
    if (pin.length >= 4 || shake) return;
    const next = pin + d;
    setPin(next);
    if (next.length !== 4) return;
    if (onCreate) {
      if (firstPin === null) {
        setTimeout(() => {
          setFirstPin(next);
          setPin("");
        }, 150);
      } else if (next === firstPin) {
        setTimeout(() => onCreate(next), 150);
      } else {
        fail();
      }
    } else if (next === correctPin) {
      setTimeout(() => onUnlock(), 150);
    } else {
      fail();
    }
  }

  function backspace() {
    if (shake) return;
    setPin((p) => p.slice(0, -1));
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-6 px-6"
      style={{ background: COLORS.paper, fontFamily: "'Inter', sans-serif" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600;700&family=IBM+Plex+Mono:wght@500&display=swap');
        @keyframes shakeKeys {
          10%, 90% { transform: translateX(-4px); }
          20%, 80% { transform: translateX(6px); }
          30%, 50%, 70% { transform: translateX(-8px); }
          40%, 60% { transform: translateX(8px); }
        }
        .pin-shake { animation: shakeKeys 0.5s; }
      `}</style>

      <div className="rounded-full p-4" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
        <Lock size={22} color={COLORS.ink} />
      </div>

      <div className="text-center">
        <h1
          className="text-lg font-semibold mb-1"
          style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
        >
          {title}
        </h1>
        <p className="text-xs" style={{ color: shake ? COLORS.wine : COLORS.inkSoft }}>
          {shake
            ? (onCreate ? "Код таарсангүй, эхнээс нь оруулна уу" : "Код буруу байна, дахин оролдоорой")
            : (onCreate && firstPin !== null
                ? "Кодоо дахин оруулж баталгаажуулна уу"
                : (subtitle || "Нэвтрэх кодоо оруулна уу"))}
        </p>
      </div>

      <div className={`flex gap-3 ${shake ? "pin-shake" : ""}`}>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-full"
            style={{
              width: 14,
              height: 14,
              background: i < pin.length ? (shake ? COLORS.wine : COLORS.ink) : COLORS.line,
              transition: "background 0.15s",
            }}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 w-full max-w-xs">
        {keys.map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            className="rounded-2xl py-4 text-lg font-medium"
            style={{
              background: COLORS.cream,
              border: `1px solid ${COLORS.line}`,
              color: COLORS.ink,
              fontFamily: "'IBM Plex Mono', monospace",
            }}
          >
            {d}
          </button>
        ))}
        <div />
        <button
          onClick={() => press("0")}
          className="rounded-2xl py-4 text-lg font-medium"
          style={{
            background: COLORS.cream,
            border: `1px solid ${COLORS.line}`,
            color: COLORS.ink,
            fontFamily: "'IBM Plex Mono', monospace",
          }}
        >
          0
        </button>
        <button
          onClick={backspace}
          aria-label="Арилгах"
          className="rounded-2xl py-4 flex items-center justify-center"
          style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
        >
          <Delete size={18} />
        </button>
      </div>
    </div>
  );
}


// ---------- Savings section ----------
function fmtSavings(n) {
  const num = Number(n) || 0;
  return Math.round(num).toLocaleString("mn-MN") + "₮";
}

// savings-data v2 = { goals: [{ id, title, goal, start, monthly, entries }] }.
// Older data was a single goal { goal, start, entries, title } — wrap it as one goal.
function normalizeSavings(raw) {
  if (raw && Array.isArray(raw.goals)) {
    return { goals: raw.goals.map((g) => ({ ...g, entries: g.entries || [], start: Number(g.start) || 0, monthly: Number(g.monthly) || 0 })) };
  }
  if (!raw) return { goals: [] };
  const entries = raw.entries || [];
  const has = Number(raw.goal) > 0 || entries.length > 0 || Number(raw.start) > 0;
  if (!has) return { goals: [] };
  return {
    goals: [{ id: "legacy", title: raw.title || "Талбайн урьдчилгааны хадгаламж", goal: Number(raw.goal) || 0, start: Number(raw.start) || 0, monthly: 0, entries }],
  };
}

function savingsStats(g) {
  const entries = g.entries || [];
  const totalAdded = entries.reduce((s, en) => s + (Number(en.amount) || 0), 0);
  const current = (Number(g.start) || 0) + totalAdded;
  const goal = Number(g.goal) || 0;
  const remaining = Math.max(goal - current, 0);
  const pct = goal > 0 ? Math.min((current / goal) * 100, 100) : 0;
  const oldest = entries[entries.length - 1];
  const days = oldest ? Math.max(1, Math.ceil((Date.now() - new Date(oldest.date).getTime()) / 86400000)) : 0;
  const avgDaily = days > 0 ? totalAdded / days : 0;
  const daysToGoal = avgDaily > 0 && remaining > 0 ? Math.ceil(remaining / avgDaily) : null;
  return { current, goal, remaining, pct, avgDaily, projected: daysToGoal ? new Date(Date.now() + daysToGoal * 86400000) : null };
}

// planned saving for month index i (0 = this month), summed over goals that are not yet full
function savingsForMonth(savings, i) {
  return (savings.goals || []).reduce((sum, g) => {
    const m = Number(g.monthly) || 0;
    if (!m) return sum;
    const rem = savingsStats(g).remaining;
    return sum + Math.max(0, Math.min(m, rem - i * m));
  }, 0);
}

// ---------- Loans ----------
// Loan figures, modelled on a bank's loan screen:
//  - principalPaid / principalLeft come from the "paid principal" you copy from the bank (prePaid)
//  - upcoming = installments still to pay (this month onward, not ticked yet) x installment amount
function loanRepayment(loan, entry) {
  const principal = Number(loan.principal) || 0;
  if (loan.closed) return { principalPaid: principal, principalLeft: 0, upcomingCount: 0, upcomingTotal: 0, linked: !!entry };
  const prepaid = (loan.prepayments || []).reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
  const principalPaid = Math.min(principal, (Number(loan.prePaid) || 0) + prepaid);
  const principalLeft = Math.max(0, principal - principalPaid);
  const out = { principalPaid, principalLeft, upcomingCount: null, upcomingTotal: null, linked: !!entry };
  if (!entry) return out;
  const amt = Number(entry.amount) || 0;
  const sched = getScheduleType(entry);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const isoStart = formatDateInput(monthStart);
  let count = null;
  if (sched === "custom") {
    const paid = new Set(entry.paidDates || []);
    count = (entry.customDates || []).filter((d) => d >= isoStart && !paid.has(d)).length;
  } else if (sched === "monthly" && entry.endDate) {
    const end = new Date(entry.endDate + "T00:00:00");
    const paid = new Set(entry.paidMonths || []);
    count = 0;
    for (let y = monthStart.getFullYear(), m = monthStart.getMonth(); y < end.getFullYear() || (y === end.getFullYear() && m <= end.getMonth()); ) {
      const dt = new Date(y, m, Math.min(entry.dueDay, daysInMonth(y, m)));
      if (dt <= end && !paid.has(monthKeyOf(y, m))) count++;
      m++;
      if (m > 11) { m = 0; y++; }
    }
  } else if (sched === "daily" && entry.endDate) {
    const end = new Date(entry.endDate + "T00:00:00");
    const paid = new Set(entry.paidDates || []);
    count = 0;
    for (let d = new Date(monthStart); d <= end; d.setDate(d.getDate() + 1)) {
      const ds = formatDateInput(d);
      if ((!entry.startDate || ds >= entry.startDate) && !paid.has(ds)) count++;
    }
  } else if (sched === "weekly" && entry.endDate) {
    const end = new Date(entry.endDate + "T00:00:00");
    const paid = new Set(entry.paidDates || []);
    count = 0;
    for (let d = new Date(monthStart); d <= end; d.setDate(d.getDate() + 1)) {
      if (d.getDay() === (entry.weekday ?? 0) && !paid.has(formatDateInput(d))) count++;
    }
  } else if (sched === "once") {
    count = entry.isPaid ? 0 : 1;
  }
  if (count !== null) {
    out.upcomingCount = count;
    out.upcomingTotal = count * amt;
  }
  return out;
}

// Rough estimate of what has already been paid: every installment due between the loan date and today.
function estimatePastPayments(startStr, entry, toEnd = false) {
  if (!entry || !startStr) return null;
  if (toEnd && (["monthly", "weekly", "daily"].includes(getScheduleType(entry))) && !entry.endDate) return null;
  const amt = Number(entry.amount) || 0;
  const sched = getScheduleType(entry);
  const start = new Date(startStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endD = entry.endDate ? new Date(entry.endDate + "T00:00:00") : null;
  const last = toEnd ? endD : endD && endD < today ? endD : today;
  let count = 0;
  if (sched === "custom") {
    count = (entry.customDates || []).filter((d) => d >= startStr && (toEnd || new Date(d + "T00:00:00") <= today)).length;
  } else if (sched === "monthly") {
    for (let y = start.getFullYear(), m = start.getMonth(); new Date(y, m, 1) <= last; ) {
      const dt = new Date(y, m, Math.min(entry.dueDay, daysInMonth(y, m)));
      if (dt >= start && dt <= last) count++;
      m++;
      if (m > 11) { m = 0; y++; }
    }
  } else if (sched === "daily") {
    // counted from the loan date (the entry's own start date only says when calendar tracking began)
    for (let d = new Date(start); d <= last; d.setDate(d.getDate() + 1)) count++;
  } else if (sched === "weekly") {
    for (let d = new Date(start); d <= last; d.setDate(d.getDate() + 1)) if (d.getDay() === (entry.weekday ?? 0)) count++;
  } else {
    return null;
  }
  return { count, total: count * amt, amt };
}

// End date of a loan = start date + term in months (empty when no term given).
function loanEndDate(dateStr, months) {
  const n = Number(months);
  if (!dateStr || !n) return "";
  const d = new Date(dateStr + "T00:00:00");
  const m = d.getMonth() + n;
  const y = d.getFullYear() + Math.floor(m / 12);
  const mm = ((m % 12) + 12) % 12;
  return formatDateInput(new Date(y, mm, Math.min(d.getDate(), daysInMonth(y, mm))));
}

// The linked payment entry, with the loan's term used as its end date when it has none of its own.
function entryWithTerm(loan, entry) {
  if (!entry) return entry;
  const end = loanEndDate(loan.date, loan.termMonths);
  return !entry.endDate && end ? { ...entry, endDate: end } : entry;
}

// Rule-based tips from the loans' rates, balances, payments and spending.
function buildLoanAdvice(loans, entries) {
  const tips = [];
  const todayD = new Date();
  const annual = (l) =>
    l.interestRate === "" || l.interestRate == null ? null : Number(l.interestRate) * (l.interestUnit === "year" ? 1 : 12);
  const rows = loans.map((l) => {
    const entry = entryWithTerm(l, entries.find((e) => e.id === l.entryId));
    return { l, entry, t: loanRepayment(l, entry), rate: annual(l) };
  });
  const active = rows.filter((r) => r.t.principalLeft > 0);
  if (active.length === 0) return tips;

  // 1. Which to pay down first (avalanche: highest rate first)
  const withRate = active.filter((r) => r.rate !== null).sort((a, b) => b.rate - a.rate);
  const refi = " Хүү өндөр тул хямд хүүтэй банкны зээлээр дарж солих (refinance) боломж байгаа эсэхийг лавла.";
  const merged = new Set();
  if (withRate.length >= 2 && withRate[0].rate > withRate[1].rate) {
    const top = withRate[0];
    tips.push({
      tone: "forest",
      title: "Эхлээд энийг түрүүлж төл",
      text: `«${top.l.lender}» — жилийн ${top.rate.toFixed(1)}% хүүтэй, бусдаасаа хамгийн өндөр. Илүү мөнгө гарвал эхлээд үүнд хийвэл хүүгийн зардал хамгийн их хэмнэгдэнэ. Бусдыг заавал төлөх доод төлбөрөөр нь үргэлжлүүл.${top.rate >= 24 ? refi : ""}`,
    });
    if (top.rate >= 24) merged.add(top.l.id);
  } else if (withRate.length === 1 && active.length === 1) {
    const r = withRate[0];
    tips.push({
      tone: "forest",
      title: "Илүү төлвөл хэмнэнэ",
      text: `«${r.l.lender}» (жилийн ${r.rate.toFixed(1)}%) — илүү мөнгө гарвал үндсэн зээлд нь урьдчилж төлөх тусам хүүгийн зардал буурна.${r.rate >= 24 ? refi : ""}`,
    });
    if (r.rate >= 24) merged.add(r.l.id);
  }
  if (active.length >= 2 && withRate.length >= 2 && withRate[0].rate === withRate[1].rate) {
    const small = [...active].sort((a, b) => a.t.principalLeft - b.t.principalLeft)[0];
    tips.push({
      tone: "forest",
      title: "Хүү ижил байна",
      text: `Хүү ижил тул хамгийн бага үлдэгдэлтэй «${small.l.lender}» (${fmtAmount(small.t.principalLeft)})-ийг эхлээд хаавал сар бүрийн ачаалал хурдан буурна.`,
    });
  }

  // 2. Very high rates
  withRate.filter((r) => r.rate >= 24 && !merged.has(r.l.id)).forEach((r) => {
    tips.push({
      tone: "wine",
      title: "Хүү өндөр байна",
      text: `«${r.l.lender}» жилийн ${r.rate.toFixed(1)}% байна. Хямд хүүтэй банкны зээлээр дарж солих (refinance) боломж байгаа эсэхийг лавла.`,
    });
  });

  // 3. Remaining interest cost
  const interestLeft = active
    .filter((r) => r.t.upcomingTotal !== null)
    .reduce((sum, r) => sum + Math.max(0, r.t.upcomingTotal - r.t.principalLeft), 0);
  if (interestLeft > 0) {
    tips.push({
      tone: "ochre",
      title: "Үлдсэн хүүгийн зардал",
      text: `Хуваарийн дагуу бүгдийг төлбөл дахиад ойролцоогоор ${fmtAmount(interestLeft)} хүү төлнө. Урьдчилж төлөх бүр үүнийг бууруулна.`,
    });
  }

  // 4. Overdue installments this month
  const occ = getOccurrencesForMonth(entries, todayD.getFullYear(), todayD.getMonth());
  active.forEach((r) => {
    if (!r.entry) return;
    const late = occ.filter((o) => o.entry.id === r.entry.id && o.day < todayD.getDate() && !o.isPaid);
    if (late.length > 0) {
      tips.push({
        tone: "wine",
        title: "Хугацаа хэтэрсэн төлбөр",
        text: `«${r.l.lender}» — энэ сарын ${late.length} төлөлт төлөгдөөгүй байна (${fmtAmount(late.length * r.entry.amount)}). Хоцролтын торгууль нэмэгдэхээс өмнө төл. Төлсөн бол хуанли дээр ✓ тэмдэглээрэй.`,
      });
    }
  });

  // 5. Unspent loan money vs. a costly loan
  rows.forEach((r) => {
    const spent = (r.l.expenses || []).reduce((sum, x) => sum + (Number(x.amount) || 0), 0);
    const unspent = r.l.principal - spent;
    if (spent > 0 && unspent > r.l.principal * 0.1 && r.rate !== null && r.rate >= 12) {
      tips.push({
        tone: "ochre",
        title: "Зарцуулаагүй мөнгө байна",
        text: `«${r.l.lender}»-ээс авсан ${fmtAmount(unspent)} зарцуулагдаагүй байна. Хүүтэй мөнгийг ашиглахгүй хадгалах нь зардал — шаардлагагүй бол зээлдээ буцааж төлөх нь хүүг хэмнэнэ.`,
      });
    }
  });

  // 6. Missing info
  const missing = rows.filter((r) => r.rate === null || !r.l.entryId);
  if (missing.length > 0) {
    tips.push({
      tone: "ochre",
      title: "Мэдээлэл дутуу",
      text: `${missing.map((r) => "«" + r.l.lender + "»").join(", ")} — хүү эсвэл төлбөр холбоогүй байна. Нөхвөл зөвлөмж илүү нарийн болно.`,
    });
  }

  // 7. Always: check early-repayment terms
  tips.push({
    tone: "ink",
    title: "Урьдчилж төлөхөөс өмнө",
    text: "Банкны гэрээнд хугацаанаас өмнө төлөх шимтгэл/торгууль байдаг эсэхийг шалга. Мөн урьдчилж төлсөн дүн нь үндсэн зээлд очих эсэх, сарын төлбөр буурах уу хугацаа богиносох уу гэдгийг банкнаас асуу.",
  });
  return tips;
}

// Monthly and yearly interest from whichever one was entered (yearly = monthly x 12).
function interestRates(loan) {
  if (loan.interestRate === "" || loan.interestRate == null) return null;
  const r = Number(loan.interestRate) || 0;
  const month = loan.interestUnit === "year" ? r / 12 : r;
  const year = loan.interestUnit === "year" ? r : r * 12;
  const f = (n) => String(Number(n.toFixed(2)));
  return { month: f(month), year: f(year) };
}

// How many scheduled installments were ticked as paid on the linked payment entry.
function paidInstallments(entry) {
  if (!entry) return { count: 0, amt: 0 };
  const amt = Number(entry.amount) || 0;
  const sched = getScheduleType(entry);
  let count = 0;
  if (sched === "monthly") count = (entry.paidMonths || []).length;
  else if (sched === "once") count = entry.isPaid ? 1 : 0;
  else count = (entry.paidDates || []).length;
  return { count, amt };
}

// Snapshot of a loan's life, taken when it is closed (so it stays correct even if the calendar entry changes later).
function buildLoanReport(loan, entry, finalAmount, closedDate) {
  const inst = paidInstallments(entry);
  const prepaySum = (loan.prepayments || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const before = Number(loan.prePaid) || 0;
  const final = Number(finalAmount) || 0;
  const scheduled = inst.count * inst.amt;
  const totalPaid = before + scheduled + prepaySum + final;
  const principal = Number(loan.principal) || 0;
  const sched = estimatePastPayments(loan.date, entryWithTerm(loan, entry), true);
  const days = Math.max(0, Math.round((new Date(closedDate + "T00:00:00") - new Date(loan.date + "T00:00:00")) / 86400000));
  const endPlanned = loanEndDate(loan.date, loan.termMonths);
  const daysEarly = endPlanned ? Math.round((new Date(endPlanned + "T00:00:00") - new Date(closedDate + "T00:00:00")) / 86400000) : null;
  return {
    principal,
    days,
    beforeTracking: before,
    installments: inst.count,
    installmentAmt: inst.amt,
    scheduled,
    prepayCount: (loan.prepayments || []).length,
    prepaySum,
    finalPayment: final,
    totalPaid,
    interestPaid: totalPaid - principal,
    plannedTotal: sched ? sched.total : null,
    saved: sched ? sched.total - totalPaid : null,
    daysEarly,
  };
}

// ---------- Repayment plan: income sources vs. payments, month by month ----------
function incomeForMonth(items, year, month, safe) {
  const numDays = daysInMonth(year, month);
  let sum = 0;
  items.forEach((it) => {
    const amt = (Number(it.amount) || 0) * (it.approx && safe ? 0.7 : 1);
    if (it.freq === "monthly") {
      const day = Math.min(Number(it.day) || 1, numDays);
      const ds = formatDateInput(new Date(year, month, day));
      if (it.endDate && ds > it.endDate) return;
      sum += amt;
    } else if (it.freq === "weekly") {
      for (let d = 1; d <= numDays; d++) {
        const dt = new Date(year, month, d);
        if (dt.getDay() === (it.weekday ?? 0)) {
          if (it.endDate && formatDateInput(dt) > it.endDate) continue;
          sum += amt;
        }
      }
    } else if (it.date) {
      const d = new Date(it.date + "T00:00:00");
      if (d.getFullYear() === year && d.getMonth() === month) sum += amt;
    }
  });
  return sum;
}

function PlanSection({ entries, onBack }) {
  const emptyRef = useRef(null);
  if (emptyRef.current === null) emptyRef.current = [];
  const [items, setItems] = useState(emptyRef.current);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [loans, setLoans] = useState([]);
  const [savings, setSavings] = useState({ goals: [] });
  const [withSavings, setWithSavings] = useState(true);
  const [safe, setSafe] = useState(true);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await storage.get("income-data");
        if (!cancelled && res && res.value) setItems(JSON.parse(res.value));
      } catch (e) { /* none yet */ }
      try {
        const res = await storage.get("loans-data");
        if (!cancelled && res && res.value) setLoans(JSON.parse(res.value));
      } catch (e) { /* none yet */ }
      try {
        const res = await storage.get("savings-data");
        if (!cancelled && res && res.value) setSavings(normalizeSavings(JSON.parse(res.value)));
      } catch (e) { /* none yet */ }
      if (!cancelled) setLoaded(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loaded || items === emptyRef.current) return;
    (async () => {
      try {
        await storage.set("income-data", JSON.stringify(items));
        setSaveError(false);
      } catch (e) { setSaveError(true); }
    })();
  }, [items, loaded]);

  const payEntries = useMemo(() => entries.filter((e) => e.type === "owe"), [entries]);
  const today = new Date();
  const months = useMemo(() => {
    return Array.from({ length: 12 }).map((_, i) => {
      const dt = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const y = dt.getFullYear(), m = dt.getMonth();
      const pay = getOccurrencesForMonth(payEntries, y, m).reduce((a, o) => a + (Number(o.entry.amount) || 0), 0);
      const inc = incomeForMonth(items, y, m, safe);
      const save = withSavings ? savingsForMonth(savings, i) : 0;
      return { y, m, pay, inc, save, left: inc - pay - save };
    });
  }, [items, payEntries, safe, savings, withSavings]);
  const hasSavingsPlan = savingsForMonth(savings, 0) > 0;

  // when do the payments end? (scan 5 years)
  const lastPayMonth = useMemo(() => {
    let last = null, open = false;
    for (let i = 0; i < 60; i++) {
      const dt = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const pay = getOccurrencesForMonth(payEntries, dt.getFullYear(), dt.getMonth()).length;
      if (pay > 0) last = dt;
      if (i === 59 && pay > 0) open = true;
    }
    return { last, open };
  }, [payEntries]);

  const hasIncome = items.length > 0;
  const shortMonths = months.filter((x) => x.left < 0);
  const best = months.reduce((a, b) => (b.left > a.left ? b : a), months[0]);
  const topLoan = loans
    .filter((l) => !l.closed && interestRates(l))
    .sort((a, b) => Number(interestRates(b).year) - Number(interestRates(a).year))[0];
  const maxBar = Math.max(1, ...months.map((x) => Math.max(x.inc, x.pay)));
  const monthName = (x) => `${x.y}-${String(x.m + 1).padStart(2, "0")}`;

  function save() {
    const amount = Number(form.amount);
    if (!form.name.trim()) return setError("Нэрээ оруулна уу.");
    if (!amount || amount <= 0) return setError("Дүнгээ оруулна уу.");
    if (form.freq === "once" && !form.date) return setError("Огноогоо сонгоно уу.");
    const it = { id: form.id || genId(), name: form.name.trim(), amount, freq: form.freq, day: Number(form.day) || 1, weekday: Number(form.weekday), date: form.date, endDate: form.endDate || "", approx: !!form.approx };
    setItems((prev) => (form.id ? prev.map((x) => (x.id === form.id ? it : x)) : [...prev, it]));
    setForm(null); setError("");
    setToast("✓ Хадгаллаа — доорх тоонууд шинэчлэгдлээ");
    setTimeout(() => setToast(""), 2500);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const freqLabel = (it) =>
    it.freq === "monthly" ? `сар бүр · ${it.day}-ны өдөр` : it.freq === "weekly" ? `7 хоног бүр ${WEEKDAY_NAMES[it.weekday ?? 0]}` : `нэг удаа · ${it.date}`;
  const inputStyle = { border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink, minWidth: 0, maxWidth: "100%", boxSizing: "border-box", WebkitAppearance: "none", appearance: "none", minHeight: 40 };

  return (
    <div className="min-h-screen max-w-3xl mx-auto px-4 py-6 md:py-10" style={{ background: COLORS.paper, color: COLORS.ink }}>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-sm flex items-center gap-1" style={{ color: COLORS.inkSoft }}>
          <ArrowLeft size={16} /> Буцах
        </button>
        <button onClick={() => setForm({ name: "", amount: "", freq: "monthly", day: "1", weekday: 0, date: formatDateInput(new Date()), endDate: "", approx: false })} className="text-xs flex items-center gap-1 rounded-full px-3 py-1.5" style={{ background: COLORS.ink, color: COLORS.cream }}>
          <Plus size={13} /> Орлого нэмэх
        </button>
      </div>
      {toast && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-sm" style={{ background: COLORS.forest, color: COLORS.cream }}>{toast}</div>}
      <h1 className="text-xl font-semibold mb-1" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Төлөвлөгөө</h1>
      <p className="text-xs mb-4" style={{ color: COLORS.inkSoft }}>Орлогын эх үүсвэрээ оруулбал сар бүр төлбөрөө төлөөд хэд үлдэхийг харуулна.</p>
      {saveError && <p className="text-xs mb-2" style={{ color: COLORS.wine }}>Хадгалж чадсангүй. Сүлжээгээ шалгаарай.</p>}

      <h2 className="text-sm font-semibold mb-2">Орлогын эх үүсвэр</h2>
      {items.length === 0 ? (
        <p className="text-sm rounded-xl p-4 mb-4" style={{ background: COLORS.cream, border: `1px dashed ${COLORS.line}`, color: COLORS.inkSoft }}>
          Одоогоор орлого бүртгээгүй байна. «Орлого нэмэх» дарж цалин, дэлгүүрийн орлого зэргийг оруулна уу.
        </p>
      ) : (
        <div className="space-y-2 mb-3">
          {items.map((it) => (
            <div key={it.id} className="rounded-xl p-3 flex items-center justify-between gap-2" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{it.name}{it.approx && <span className="text-xs ml-1" style={{ color: COLORS.ochre }}>≈ ойролцоо</span>}</p>
                <p className="text-xs" style={{ color: COLORS.inkSoft }}>{freqLabel(it)}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm" style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.forest }}>+{fmtAmount(it.amount)}</p>
                <button onClick={() => setForm({ ...it, amount: String(it.amount), day: String(it.day) })} className="text-xs mr-3" style={{ color: COLORS.inkSoft }}>Засах</button>
                <button onClick={() => window.confirm(`«${it.name}» устгах уу?`) && setItems((p) => p.filter((x) => x.id !== it.id))} className="text-xs" style={{ color: COLORS.wine }}>Устгах</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {items.some((i) => i.approx) && (
        <label className="flex items-center gap-2 text-xs mb-4" style={{ color: COLORS.inkSoft }}>
          <input type="checkbox" checked={safe} onChange={(e) => setSafe(e.target.checked)} />
          Найдвартай тооцох: «ойролцоо» орлогыг 70%-аар авна
        </label>
      )}

      {hasSavingsPlan && (
        <label className="flex items-center gap-2 text-xs mb-4" style={{ color: COLORS.inkSoft }}>
          <input type="checkbox" checked={withSavings} onChange={(e) => setWithSavings(e.target.checked)} />
          Хадгаламжийн сарын төлөвлөгөөг (сард {fmtAmount(Math.round(savingsForMonth(savings, 0)))}) хасч тооцох
        </label>
      )}

      {hasIncome && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl p-3" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
              <p className="text-xs" style={{ color: COLORS.inkSoft }}>Дараагийн 12 сарын дундаж үлдэх</p>
              <p className="text-lg font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace", color: months.reduce((a, x) => a + x.left, 0) >= 0 ? COLORS.forest : COLORS.wine }}>
                {fmtAmount(Math.round(months.reduce((a, x) => a + x.left, 0) / 12))}
              </p>
            </div>
            <div className="rounded-xl p-3" style={{ background: shortMonths.length ? COLORS.wineSoft : COLORS.forestSoft, border: `1px solid ${COLORS.line}` }}>
              <p className="text-xs" style={{ color: COLORS.inkSoft }}>Дутах сар</p>
              <p className="text-lg font-semibold" style={{ color: shortMonths.length ? COLORS.wine : COLORS.forest }}>{shortMonths.length ? `${shortMonths.length} сар` : "Байхгүй 👍"}</p>
            </div>
            <div className="rounded-xl p-3" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
              <p className="text-xs" style={{ color: COLORS.inkSoft }}>Сүүлийн төлбөр</p>
              <p className="text-lg font-semibold">
                {lastPayMonth.last ? (lastPayMonth.open ? "5+ жил" : monthName({ y: lastPayMonth.last.getFullYear(), m: lastPayMonth.last.getMonth() })) : "—"}
              </p>
            </div>
          </div>

          {shortMonths.length > 0 && (
            <div className="rounded-xl p-3 mb-3 text-sm" style={{ background: COLORS.wineSoft, color: COLORS.wine }}>
              ⚠️ {shortMonths.length === months.length ? "Ирэх 12 сар бүгд" : `${shortMonths.length} сар`} орлого төлбөрөөсөө бага байна. Хамгийн их дутах нь {monthName(shortMonths.reduce((a, b) => (b.left < a.left ? b : a)))} ({fmtAmount(-Math.min(...shortMonths.map((x) => x.left)))}), дунджаар сард {fmtAmount(Math.round(shortMonths.reduce((a, x) => a - x.left, 0) / shortMonths.length))}. Төлбөрийн өдрийг шилжүүлэх эсвэл нэмэлт орлого олох хэрэгтэй.
            </div>
          )}
          {best && best.left > 0 && (
            <div className="rounded-xl p-3 mb-4 text-sm" style={{ background: COLORS.forestSoft, color: COLORS.forest }}>
              💡 Хамгийн их үлдэх сар: {monthName(best)} — {fmtAmount(best.left)}.{" "}
              {topLoan ? `Үүнийг хамгийн өндөр хүүтэй «${topLoan.lender}» (жилийн ${interestRates(topLoan).year}%) зээлд урьдчилж төлвөл хүү хэмнэнэ.` : "Үүнийг зээлдээ урьдчилж төлвөл хүү хэмнэнэ."}
            </div>
          )}

          <h2 className="text-sm font-semibold mb-2">Сар бүрийн хуваарь</h2>
          <div className="space-y-2">
            {months.map((x) => (
              <div key={monthName(x)} className="rounded-xl p-3" style={{ background: COLORS.cream, border: `1px solid ${x.left < 0 ? COLORS.wine : COLORS.line}` }}>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="font-medium">{monthName(x)}</span>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: x.left < 0 ? COLORS.wine : COLORS.forest }}>
                    {x.left < 0 ? "−" : "+"}{fmtAmount(Math.abs(x.left))}
                  </span>
                </div>
                <div className="h-1.5 rounded-full mb-1" style={{ background: COLORS.paperDeep }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${(x.inc / maxBar) * 100}%`, background: COLORS.forest }} />
                </div>
                <div className="h-1.5 rounded-full" style={{ background: COLORS.paperDeep }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${(x.pay / maxBar) * 100}%`, background: COLORS.wine }} />
                </div>
                <div className="flex justify-between text-xs mt-1.5" style={{ color: COLORS.inkSoft }}>
                  <span>Орлого {fmtAmount(Math.round(x.inc))}</span>
                  <span>Төлбөр {fmtAmount(x.pay)}</span>
                  {x.save > 0 && <span>Хуримтлал {fmtAmount(Math.round(x.save))}</span>}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs mt-3" style={{ color: COLORS.inkSoft }}>Төлбөр гэдэгт хуанли дээрх «Би өгөх» бүх төлбөр (төлсөн, төлөөгүй) орно.{hasSavingsPlan && withSavings ? " Хуримтлал нь Хадгаламж хэсэгт сард хуримтлуулахаар төлөвлөсөн дүн." : ""}</p>
        </>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" style={{ background: "rgba(38,32,24,0.45)" }} onClick={() => setForm(null)}>
          <div className="w-full md:max-w-sm rounded-t-2xl md:rounded-2xl p-4 space-y-3 max-h-[90vh] overflow-y-auto overflow-x-hidden box-border" style={{ background: COLORS.paper }} onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">{form.id ? "Орлого засах" : "Орлого нэмэх"}</h2>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Нэр (цалин, дэлгүүрийн орлого...)" className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} />
            <MoneyInput value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} placeholder="Дүн ₮" className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} />
            {(() => {
              const a = Number(form.amount) || 0;
              const mult = form.freq === "weekly" ? 52 / 12 : form.freq === "monthly" ? 1 : 0;
              return mult && a ? <p className="text-xs" style={{ color: COLORS.forest }}>≈ сард {fmtAmount(Math.round(a * mult))}</p> : null;
            })()}
            <p className="text-xs" style={{ color: COLORS.inkSoft }}>Борлуулалт биш, бараа болон бүүстийг хассан үлдэх ашгаа оруулна. Хэцүү бол сарын ойролцоо дүнгээр «Сар бүр» сонгоно.</p>
            <div className="flex gap-2">
              {[["monthly", "Сар бүр"], ["weekly", "7 хоног бүр"], ["once", "Нэг удаа"]].map(([k, l]) => (
                <button key={k} onClick={() => setForm({ ...form, freq: k })} className="flex-1 min-w-0 rounded-full py-1.5 text-xs whitespace-nowrap" style={{ background: form.freq === k ? COLORS.ink : COLORS.cream, color: form.freq === k ? COLORS.cream : COLORS.ink, border: `1px solid ${COLORS.line}` }}>{l}</button>
              ))}
            </div>
            {form.freq === "monthly" && (
              <div><label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Сарын хэддэх өдөр</label>
                <input type="number" min="1" max="31" value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} /></div>
            )}
            {form.freq === "weekly" && (
              <div><label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Гараг</label>
                <select value={form.weekday} onChange={(e) => setForm({ ...form, weekday: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle}>
                  {WEEKDAY_NAMES.map((n, i) => <option key={i} value={i}>{n}</option>)}
                </select></div>
            )}
            {form.freq === "once" && (
              <div><label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Огноо</label>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} /></div>
            )}
            {form.freq !== "once" && (
              <div><label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Дуусах огноо (заавал биш)</label>
                <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={inputStyle} /></div>
            )}
            <label className="flex items-center gap-2 text-xs" style={{ color: COLORS.inkSoft }}>
              <input type="checkbox" checked={!!form.approx} onChange={(e) => setForm({ ...form, approx: e.target.checked })} />
              Ойролцоо дүн (сар бүр хэлбэлздэг, жишээ нь дэлгүүрийн орлого)
            </label>
            {error && <p className="text-xs" style={{ color: COLORS.wine }}>{error}</p>}
            <div className="flex gap-2">
              <button onClick={() => { setForm(null); setError(""); }} className="flex-1 rounded-lg py-2.5 text-sm" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>Болих</button>
              <button onClick={save} className="flex-1 rounded-lg py-2.5 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream }}>Хадгалах</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LoansSection({ entries, onBack, onUpdateEntry, onOpenPlan }) {
  const emptyRef = useRef(null);
  if (emptyRef.current === null) emptyRef.current = [];
  const [loans, setLoans] = useState(emptyRef.current);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [form, setForm] = useState(null); // {id?, lender, principal, date, entryId, purpose}
  const [error, setError] = useState("");
  const [expenseFor, setExpenseFor] = useState(null); // loan id
  const [showAllTips, setShowAllTips] = useState(false);
  const [celebrate, setCelebrate] = useState(null); // loan whose report/celebration is shown
  const [closing, setClosing] = useState(null); // {loan, amount, date} — close dialog
  const [showClosed, setShowClosed] = useState(false);
  const [prepayFor, setPrepayFor] = useState(null); // loan id
  const [prep, setPrep] = useState({ amount: "", note: "", date: formatDateInput(new Date()) });
  const [exp, setExp] = useState({ amount: "", note: "", date: formatDateInput(new Date()) });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await storage.get("loans-data");
        if (!cancelled && res && res.value) setLoans(JSON.parse(res.value));
      } catch (e) {
        // none yet
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!loaded || loans === emptyRef.current) return;
    (async () => {
      try {
        await storage.set("loans-data", JSON.stringify(loans));
        setSaveError(false);
      } catch (e) {
        setSaveError(true);
      }
    })();
  }, [loans, loaded]);

  const payEntries = entries.filter((e) => e.type === "owe");
  const card = { background: COLORS.cream, border: `1px solid ${COLORS.line}` };
  const input = { border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink };

  function saveLoan() {
    const principal = Number(form.principal);
    if (!form.lender.trim()) return setError("Хаанаас авсан/нэрээ оруулна уу.");
    if (!principal || principal <= 0) return setError("Зээлийн дүнгээ оруулна уу.");
    if (!form.date) return setError("Авсан огноогоо сонгоно уу.");
    setError("");
    const loan = {
      id: form.id || genId(),
      lender: form.lender.trim(),
      principal,
      date: form.date,
      entryId: form.entryId || "",
      purpose: form.purpose.trim(),
      prePaid: Number(form.prePaid) || 0,
      termMonths: Number(form.termMonths) || 0,
      interestRate: form.interestRate === "" || form.interestRate == null ? "" : Number(form.interestRate) || 0,
      interestUnit: form.interestUnit || "month",
      expenses: form.expenses || [],
      prepayments: form.prepayments || [],
    };
    setLoans((prev) => (prev.some((l) => l.id === loan.id) ? prev.map((l) => (l.id === loan.id ? loan : l)) : [...prev, loan]));
    setForm(null);
  }

  function addExpense(loanId) {
    const amt = Number(exp.amount);
    if (!amt || amt <= 0) return;
    const item = { id: genId(), amount: amt, note: exp.note.trim() || "Зарцуулалт", date: exp.date };
    setLoans((prev) => prev.map((l) => (l.id === loanId ? { ...l, expenses: [item, ...(l.expenses || [])] } : l)));
    setExp({ amount: "", note: "", date: formatDateInput(new Date()) });
  }

  function closeLoan(loan) {
    setClosing({ loan, amount: "", date: formatDateInput(new Date()) });
  }

  function confirmClose() {
    const { loan, amount, date } = closing;
    const closedDate = date || formatDateInput(new Date());
    const entry = entries.find((e) => e.id === loan.entryId);
    const report = buildLoanReport(loan, entry, amount, closedDate);
    let backup = null;
    if (entry && onUpdateEntry) {
      const sched = getScheduleType(entry);
      if (sched === "custom") {
        backup = { customDates: entry.customDates || [] };
        onUpdateEntry(entry.id, { customDates: (entry.customDates || []).filter((d) => d <= closedDate) });
      } else if (sched === "monthly" || sched === "weekly" || sched === "daily") {
        backup = { endDate: entry.endDate || null };
        if (!entry.endDate || entry.endDate > closedDate) onUpdateEntry(entry.id, { endDate: closedDate });
      }
    }
    const closedLoan = { ...loan, closed: true, closedDate, entryBackup: backup, finalPayment: Number(amount) || 0, report };
    setLoans((prev) => prev.map((l) => (l.id === loan.id ? closedLoan : l)));
    setClosing(null);
    setCelebrate({ ...closedLoan, _fresh: true });
  }

  function reopenLoan(id) {
    const loan = loans.find((l) => l.id === id);
    if (loan && loan.entryBackup && loan.entryId && onUpdateEntry) onUpdateEntry(loan.entryId, loan.entryBackup);
    setLoans((prev) => prev.map((l) => (l.id === id ? { ...l, closed: false, closedDate: "", entryBackup: null, finalPayment: 0, report: null } : l)));
  }

  function addPrepayment(loanId) {
    const amt = Number(prep.amount);
    if (!amt || amt <= 0) return;
    const item = { id: genId(), amount: amt, note: prep.note.trim() || "Урьдчилсан төлөлт", date: prep.date };
    setLoans((prev) => prev.map((l) => (l.id === loanId ? { ...l, prepayments: [item, ...(l.prepayments || [])] } : l)));
    setPrep({ amount: "", note: "", date: formatDateInput(new Date()) });
  }

  function removePrepayment(loanId, id) {
    setLoans((prev) => prev.map((l) => (l.id === loanId ? { ...l, prepayments: (l.prepayments || []).filter((x) => x.id !== id) } : l)));
  }

  function removeExpense(loanId, id) {
    setLoans((prev) => prev.map((l) => (l.id === loanId ? { ...l, expenses: (l.expenses || []).filter((x) => x.id !== id) } : l)));
  }

  const sum = (arr) => arr.reduce((s, x) => s + (Number(x) || 0), 0);
  const totals = loans.map((l) => loanRepayment(l, entryWithTerm(l, entries.find((e) => e.id === l.entryId))));
  const openLoans = loans.filter((l) => !l.closed);
  const closedLoans = loans.filter((l) => l.closed);
  const openTotals = loans.map((l, i) => (l.closed ? null : totals[i])).filter(Boolean);

  return (
    <div className="min-h-screen max-w-5xl mx-auto px-4 py-6 md:py-10" style={{ background: COLORS.paper, color: COLORS.ink }}>
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-sm flex items-center gap-1" style={{ color: COLORS.inkSoft }}>
          <ArrowLeft size={16} /> Буцах
        </button>
        {onOpenPlan && (
          <button onClick={onOpenPlan} className="text-xs flex items-center gap-1 rounded-full px-3 py-1.5 mr-2 ml-auto" style={{ background: COLORS.forestSoft, color: COLORS.forest, border: `1px solid ${COLORS.forest}` }}>
            📈 Төлөвлөгөө
          </button>
        )}
        <button
          onClick={() => setForm({ lender: "", principal: "", date: formatDateInput(new Date()), entryId: "", purpose: "", prePaid: "", termMonths: "", interestRate: "", interestUnit: "month", expenses: [] })}
          className="text-xs flex items-center gap-1 rounded-full px-3 py-1.5"
          style={{ background: COLORS.ink, color: COLORS.cream }}
        >
          <Plus size={13} /> Зээл нэмэх
        </button>
      </div>
      <h1 className="text-xl font-semibold mb-1" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Миний зээлүүд</h1>
      {saveError && <p className="text-xs mb-2" style={{ color: COLORS.wine }}>Хадгалж чадсангүй. Сүлжээгээ шалгаарай.</p>}

      {openLoans.length > 0 && (
        <div className="grid grid-cols-3 gap-2 my-3">
          {[
            ["Авсан нийт", sum(openLoans.map((l) => l.principal))],
            ["Төлсөн үндсэн", sum(openTotals.map((t) => t.principalPaid))],
            ["Үлдэгдэл зээл", sum(openTotals.map((t) => t.principalLeft))],
          ].map(([l, v]) => (
            <div key={l} className="rounded-xl p-3 text-center" style={card}>
              <div className="text-sm font-semibold" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{fmtAmount(v)}</div>
              <div className="text-xs" style={{ color: COLORS.inkSoft }}>{l}</div>
            </div>
          ))}
        </div>
      )}

      {loans.length > 0 && (() => {
        const tips = buildLoanAdvice(openLoans, entries);
        if (tips.length === 0) return null;
        const toneColor = { forest: COLORS.forest, wine: COLORS.wine, ochre: COLORS.ochre, ink: COLORS.inkSoft };
        return (
          <div className="rounded-2xl p-4 my-3" style={card}>
            <p className="text-sm font-medium mb-2">Зөвлөмж</p>
            <div className="space-y-2.5">
              {(showAllTips ? tips : tips.slice(0, 3)).map((tp, i) => (
                <div key={i} className="pl-3" style={{ borderLeft: `3px solid ${toneColor[tp.tone]}` }}>
                  <p className="text-xs font-medium" style={{ color: toneColor[tp.tone] }}>{tp.title}</p>
                  <p className="text-xs" style={{ color: COLORS.ink }}>{tp.text}</p>
                </div>
              ))}
            </div>
            {tips.length > 3 && (
              <button onClick={() => setShowAllTips((v) => !v)} className="text-xs mt-3 font-medium" style={{ color: COLORS.ink }}>
                {showAllTips ? "Хураах ▲" : `Дэлгэрэнгүй (+${tips.length - 3}) ▼`}
              </button>
            )}
            <p className="text-xs mt-3" style={{ color: COLORS.inkSoft }}>
              Таны оруулсан мэдээлэлд суурилсан ерөнхий зөвлөмж бөгөөд санхүүгийн албан ёсны зөвлөгөө биш.
            </p>
          </div>
        );
      })()}

      {loaded && loans.length === 0 && (
        <p className="text-sm text-center py-10" style={{ color: COLORS.inkSoft }}>
          Зээл бүртгээгүй байна. "Зээл нэмэх" дарж эхлээрэй.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start mt-3">
        {loans.map((l, i) => {
          if (l.closed) return null;
          const t = totals[i];
          const entry = entryWithTerm(l, entries.find((e) => e.id === l.entryId));
          const spent = sum((l.expenses || []).map((x) => x.amount));
          const pct = l.principal > 0 ? Math.min(100, Math.round((t.principalPaid / l.principal) * 100)) : 0;
          return (
            <div key={l.id} className="rounded-2xl p-4 min-w-0" style={card}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">{l.lender}</p>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>
                    {l.date} · {l.purpose || "зориулалт оруулаагүй"}
                    {l.termMonths ? ` · ${l.termMonths} сар (${loanEndDate(l.date, l.termMonths)} хүртэл)` : ""}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0" style={{ color: COLORS.inkSoft }}>
                  <button aria-label="Засах" onClick={() => setForm({ ...l, principal: String(l.principal), prePaid: l.prePaid ? String(l.prePaid) : "", termMonths: l.termMonths ? String(l.termMonths) : "", interestRate: l.interestRate === "" || l.interestRate == null ? "" : String(l.interestRate), interestUnit: l.interestUnit || "month" })}><Pencil size={14} /></button>
                  <button
                    aria-label="Устгах"
                    onClick={() => window.confirm("Энэ зээлийг устгах уу?") && setLoans((p) => p.filter((x) => x.id !== l.id))}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm mt-3" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                <span style={{ color: COLORS.inkSoft }}>Зээлийн дүн</span><span className="text-right">{fmtAmount(l.principal)}</span>
                {interestRates(l) && (
                  <>
                    <span style={{ color: COLORS.inkSoft }}>Хүү</span>
                    <span className="text-right">сарын {interestRates(l).month}%<br />жилийн {interestRates(l).year}%</span>
                  </>
                )}
                <span style={{ color: COLORS.inkSoft }}>Төлсөн дүн{(l.prepayments || []).length > 0 ? " (урьдчилсан орсон)" : ""}</span><span className="text-right">{fmtAmount(t.principalPaid)}</span>
                <span className="font-semibold">Үлдэгдэл зээл</span><span className="text-right font-semibold">{fmtAmount(t.principalLeft)}</span>
                {(() => {
                  const all = estimatePastPayments(l.date, entry, true);
                  if (!all) return null;
                  const interest = all.total - l.principal;
                  return (
                    <>
                      <span style={{ color: COLORS.inkSoft }}>Хүүтэйгээ нийт төлөх</span>
                      <span className="text-right">{fmtAmount(all.total)}</span>
                      <span style={{ color: COLORS.inkSoft }}>Үүнээс хүү</span>
                      <span className="text-right">{interest > 0 ? fmtAmount(interest) : "—"}</span>
                    </>
                  );
                })()}
                {t.upcomingCount !== null && (
                  <>
                    <span style={{ color: COLORS.inkSoft }}>Үлдсэн төлөлт</span>
                    <span className="text-right">{t.upcomingCount} × {fmtAmount(entry.amount)}</span>
                    <span style={{ color: COLORS.inkSoft }}>Төлөх нийт</span>
                    <span className="text-right">{fmtAmount(t.upcomingTotal)}</span>
                  </>
                )}
              </div>
              <div className="h-2 rounded-full mt-2 overflow-hidden" style={{ background: COLORS.line }}>
                <div style={{ width: `${pct}%`, height: "100%", background: COLORS.forest }} />
              </div>
              <p className="text-xs mt-1.5" style={{ color: COLORS.inkSoft }}>
                {entry
                  ? `Төлөлт: ${entry.name} (${fmtAmount(entry.amount)}${scheduleLabel(entry) ? " · " + scheduleLabel(entry) : ""})`
                  : "Төлөлт холбоогүй — засаад хуанлийн төлбөрөө сонгоно уу."}
                {entry && t.upcomingCount === null && " · Дуусах өдөргүй тул үлдсэн төлөлтийн тоог тооцож чадсангүй."}
              </p>

              <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Урьдчилсан төлөлт</p>
                  <p className="text-xs" style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.inkSoft }}>
                    {fmtAmount((l.prepayments || []).reduce((a, x) => a + (Number(x.amount) || 0), 0))} нийт
                  </p>
                </div>
                {(l.prepayments || []).map((x) => (
                  <div key={x.id} className="flex items-center justify-between text-xs py-1">
                    <span className="truncate">{x.date} · {x.note}</span>
                    <span className="flex items-center gap-2 shrink-0" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {fmtAmount(x.amount)}
                      <button aria-label="Устгах" onClick={() => removePrepayment(l.id, x.id)} style={{ color: COLORS.inkSoft }}><X size={12} /></button>
                    </span>
                  </div>
                ))}
                {prepayFor === l.id ? (
                  <div className="flex gap-1.5 mt-2">
                    <input type="date" value={prep.date} onChange={(e) => setPrep({ ...prep, date: e.target.value })} className="w-32 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <input value={prep.note} onChange={(e) => setPrep({ ...prep, note: e.target.value })} placeholder="тайлбар" className="flex-1 min-w-0 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <MoneyInput value={prep.amount} onChange={(v) => setPrep({ ...prep, amount: v })} placeholder="дүн" className="w-24 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <button onClick={() => addPrepayment(l.id)} className="rounded-lg px-2.5 text-xs" style={{ background: COLORS.ink, color: COLORS.cream }}>+</button>
                  </div>
                ) : (
                  <button onClick={() => setPrepayFor(l.id)} className="text-xs flex items-center gap-1 mt-2" style={{ color: COLORS.inkSoft }}>
                    <Plus size={12} /> Урьдчилсан төлөлт нэмэх
                  </button>
                )}
                <p className="text-xs mt-1.5" style={{ color: COLORS.inkSoft }}>
                  Хуваарьт төлбөрөөс илүү төлсөн дүн. Үлдэгдэл зээлээс шууд хасагдана.
                </p>
              </div>

              <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Зарцуулалт</p>
                  <p className="text-xs" style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.inkSoft }}>
                    {fmtAmount(spent)} зарсан · {fmtAmount(l.principal - spent)} үлдсэн
                  </p>
                </div>
                {(l.expenses || []).map((x) => (
                  <div key={x.id} className="flex items-center justify-between text-xs py-1">
                    <span className="truncate">{x.date} · {x.note}</span>
                    <span className="flex items-center gap-2 shrink-0" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      {fmtAmount(x.amount)}
                      <button aria-label="Устгах" onClick={() => removeExpense(l.id, x.id)} style={{ color: COLORS.inkSoft }}><X size={12} /></button>
                    </span>
                  </div>
                ))}
                {expenseFor === l.id ? (
                  <div className="flex gap-1.5 mt-2">
                    <input type="date" value={exp.date} onChange={(e) => setExp({ ...exp, date: e.target.value })} className="w-32 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <input value={exp.note} onChange={(e) => setExp({ ...exp, note: e.target.value })} placeholder="юунд" className="flex-1 min-w-0 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <MoneyInput value={exp.amount} onChange={(v) => setExp({ ...exp, amount: v })} placeholder="дүн" className="w-20 rounded-lg px-2 py-1.5 text-xs outline-none" style={input} />
                    <button onClick={() => addExpense(l.id)} className="rounded-lg px-2.5 text-xs" style={{ background: COLORS.ink, color: COLORS.cream }}>+</button>
                  </div>
                ) : (
                  <button onClick={() => setExpenseFor(l.id)} className="text-xs flex items-center gap-1 mt-2" style={{ color: COLORS.inkSoft }}>
                    <Plus size={12} /> Зарцуулалт нэмэх
                  </button>
                )}
              </div>

              <button
                onClick={() => closeLoan(l)}
                className="w-full mt-3 rounded-xl py-2.5 text-sm font-medium"
                style={{ background: COLORS.forestSoft, color: COLORS.forest, border: `1px solid ${COLORS.forest}` }}
              >
                ✓ Зээл хаах
              </button>
            </div>
          );
        })}
      </div>

      {closedLoans.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setShowClosed((v) => !v)} className="text-sm font-medium flex items-center gap-1.5" style={{ color: COLORS.ink }}>
            🎉 Хаасан зээлүүд ({closedLoans.length}) {showClosed ? "▲" : "▼"}
          </button>
          {showClosed && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
              {closedLoans.map((l) => (
                <div key={l.id} className="rounded-2xl p-4" style={{ ...card, borderColor: COLORS.forest }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{l.lender}</p>
                      <p className="text-xs" style={{ color: COLORS.inkSoft }}>
                        {l.date} → {l.closedDate || "—"} · {fmtAmount(l.principal)}
                      </p>
                    </div>
                    <span className="text-xs rounded-full px-2 py-0.5 shrink-0" style={{ background: COLORS.forestSoft, color: COLORS.forest }}>Хаагдсан</span>
                  </div>
                  <p className="text-xs mt-1" style={{ color: COLORS.inkSoft, fontFamily: "'IBM Plex Mono', monospace" }}>Үлдэгдэл: {fmtAmount(0)}</p>
                  <div className="flex gap-4 mt-2">
                    <button onClick={() => setCelebrate({ ...l, _fresh: false })} className="text-xs font-medium" style={{ color: COLORS.forest }}>
                      📊 Тайлан харах
                    </button>
                    <button onClick={() => reopenLoan(l.id)} className="text-xs" style={{ color: COLORS.inkSoft }}>
                      Дахин нээх
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {closing && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" style={{ background: "rgba(38,32,24,0.45)" }} onClick={() => setClosing(null)}>
          <div className="w-full md:max-w-sm rounded-t-2xl md:rounded-2xl p-4 space-y-3" style={{ background: COLORS.paper }} onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">«{closing.loan.lender}» зээл хаах</h2>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Сүүлийн төлөлт хэдийг төлсөн бэ? (₮)</label>
              <MoneyInput value={closing.amount} onChange={(v) => setClosing({ ...closing, amount: v })} placeholder="0" className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }} />
              <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>
                Зээлийг хаахдаа нэг дор төлсөн сүүлийн дүн. Тайланд нийт төлсөн дүнд орно. Хоосон орхиж болно.
              </p>
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Хаасан огноо</label>
              <input type="date" value={closing.date} onChange={(e) => setClosing({ ...closing, date: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={{ border: `1px solid ${COLORS.line}`, background: COLORS.paper, color: COLORS.ink }} />
            </div>
            <p className="text-xs" style={{ color: COLORS.inkSoft }}>Хаахад үлдэгдэл 0 болж, хуанлиас ирээдүйн төлөлтүүд арилна.</p>
            <div className="flex gap-2">
              <button onClick={() => setClosing(null)} className="flex-1 rounded-lg py-2.5 text-sm" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>Болих</button>
              <button onClick={confirmClose} className="flex-1 rounded-lg py-2.5 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream }}>✓ Зээл хаах</button>
            </div>
          </div>
        </div>
      )}

      {celebrate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 overflow-hidden" style={{ background: "rgba(38,32,24,0.55)" }} onClick={() => setCelebrate(null)}>
          <style>{`
            @keyframes confettiFall { 0% { transform: translateY(-20vh) rotate(0deg); opacity: 1; } 100% { transform: translateY(110vh) rotate(720deg); opacity: 0.9; } }
            @keyframes popIn { 0% { transform: scale(0.7); opacity: 0; } 70% { transform: scale(1.05); } 100% { transform: scale(1); opacity: 1; } }
          `}</style>
          {celebrate._fresh && Array.from({ length: 36 }).map((_, i) => (
            <span
              key={i}
              style={{
                position: "absolute",
                top: 0,
                left: `${(i * 97) % 100}%`,
                width: 8 + (i % 3) * 3,
                height: 12 + (i % 4) * 3,
                borderRadius: 2,
                background: [COLORS.wine, COLORS.forest, COLORS.ochre, COLORS.ink, "#E8B4B8", "#9CC5A1"][i % 6],
                animation: `confettiFall ${2.6 + (i % 5) * 0.5}s linear ${(i % 9) * 0.18}s infinite`,
              }}
            />
          ))}
          <div className="relative rounded-3xl p-6 text-center max-w-sm w-full max-h-[90vh] overflow-y-auto" style={{ background: COLORS.paper, animation: "popIn 0.45s ease-out" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 56, lineHeight: 1 }}>{celebrate._fresh ? "🎉" : "📊"}</div>
            <h2 className="text-xl font-semibold mt-3" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
              {celebrate._fresh ? "Баяр хүргэе!" : "Зээлийн тайлан"}
            </h2>
            <p className="text-sm mt-2">
              {celebrate._fresh
                ? `«${celebrate.lender}» зээлээ амжилттай төлж дууслаа. Зээлийн дарамтаас нэг алхам чөлөөлөгдлөө! 💪`
                : `«${celebrate.lender}» · ${celebrate.date} → ${celebrate.closedDate || "—"}`}
            </p>
            {(() => {
              const r = celebrate.report || buildLoanReport(celebrate, entries.find((e) => e.id === celebrate.entryId), celebrate.finalPayment, celebrate.closedDate || formatDateInput(new Date()));
              const days = r.days;
              const dur = days >= 30 ? `${Math.floor(days / 30)} сар ${days % 30} хоног` : `${days} хоног`;
              const Row = ({ k, v, bold, hint }) => (
                <div className="flex justify-between gap-3">
                  <span style={{ color: bold ? COLORS.ink : COLORS.inkSoft, fontWeight: bold ? 600 : 400 }}>{k}{hint ? <span className="block text-[10px]" style={{ color: COLORS.inkSoft }}>{hint}</span> : null}</span>
                  <span className="text-right shrink-0" style={{ fontWeight: bold ? 600 : 400 }}>{v}</span>
                </div>
              );
              return (
                <div className="rounded-xl p-3 mt-4 text-xs space-y-1.5 text-left" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, fontFamily: "'IBM Plex Mono', monospace" }}>
                  <Row k="Авсан зээл" v={fmtAmount(r.principal)} />
                  <Row k="Зээлтэй явсан" v={dur} />
                  {r.beforeTracking > 0 && <Row k="Бүртгэхээс өмнө төлсөн" v={fmtAmount(r.beforeTracking)} />}
                  <Row k={`Хуваарьт төлөлт (${r.installments} удаа)`} v={fmtAmount(r.scheduled)} hint={r.installments > 0 ? `${r.installments} × ${fmtAmount(r.installmentAmt)}` : null} />
                  {r.prepayCount > 0 && <Row k={`Урьдчилсан төлөлт (${r.prepayCount} удаа)`} v={fmtAmount(r.prepaySum)} />}
                  {r.finalPayment > 0 && <Row k="Сүүлийн төлөлт" v={fmtAmount(r.finalPayment)} />}
                  <div style={{ borderTop: `1px solid ${COLORS.line}` }} />
                  <Row k="Нийт төлсөн" v={fmtAmount(r.totalPaid)} bold />
                  <Row k="Үүнээс хүүнд" v={r.interestPaid > 0 ? fmtAmount(r.interestPaid) : "—"} hint="ойролцоо: нийт төлсөн − авсан зээл" />
                  {r.plannedTotal !== null && <Row k="Хуваарийн дагуу төлөх байсан" v={fmtAmount(r.plannedTotal)} />}
                  {r.saved !== null && r.saved > 0 && <Row k="Хэмнэсэн дүн 🎯" v={fmtAmount(r.saved)} bold />}
                  {r.daysEarly !== null && r.daysEarly > 0 && <Row k="Хугацаанаасаа түрүүлж" v={r.daysEarly >= 30 ? `${Math.floor(r.daysEarly / 30)} сар ${r.daysEarly % 30} хоног` : `${r.daysEarly} хоног`} bold />}
                </div>
              );
            })()}
            <button onClick={() => setCelebrate(null)} className="w-full mt-4 rounded-xl py-2.5 text-sm font-medium" style={{ background: COLORS.ink, color: COLORS.cream }}>
              {celebrate._fresh ? "Баярлалаа 🙌" : "Хаах"}
            </button>
          </div>
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" style={{ background: "rgba(38,32,24,0.45)" }} onClick={() => setForm(null)}>
          <div className="w-full md:max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-4 space-y-3" style={{ background: COLORS.paper }} onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold">{form.id ? "Зээл засах" : "Шинэ зээл"}</h2>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Хаанаас авсан (банк / хүн)</label>
              <input value={form.lender} onChange={(e) => setForm({ ...form, lender: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Авсан дүн (₮)</label>
                <MoneyInput value={form.principal} onChange={(v) => setForm({ ...form, principal: v })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
              </div>
              <div className="flex-1">
                <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Авсан огноо</label>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
              </div>
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Аль төлбөр нь энэ зээлийн төлөлт вэ?</label>
              <select value={form.entryId} onChange={(e) => setForm({ ...form, entryId: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input}>
                <option value="">— сонгоогүй —</option>
                {payEntries.map((e) => (
                  <option key={e.id} value={e.id}>{e.name} · {fmtAmount(e.amount)}</option>
                ))}
              </select>
              <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>
                Эхлээд хуанли дээр төлбөрөө ("Би төлнө") бүртгэнэ. Тэнд ✓ тэмдэглэх бүрт энд төлсөн дүн нэмэгдэнэ.
              </p>
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Зээлийн хугацаа (сараар, заавал биш)</label>
              <input value={form.termMonths} onChange={(e) => setForm({ ...form, termMonths: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) })} inputMode="numeric" placeholder="жишээ: 24" className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
              {loanEndDate(form.date, form.termMonths) && (
                <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>
                  Зээл дуусах огноо: {loanEndDate(form.date, form.termMonths)}
                </p>
              )}
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Зээлийн хүү (%, заавал биш)</label>
              <div className="flex gap-2">
                <input value={form.interestRate} onChange={(e) => setForm({ ...form, interestRate: e.target.value.replace(/[^0-9.]/g, "") })} inputMode="decimal" placeholder="жишээ: 1.8" className="flex-1 rounded-lg px-3 py-2 text-sm outline-none" style={input} />
                <select value={form.interestUnit || "month"} onChange={(e) => setForm({ ...form, interestUnit: e.target.value })} className="rounded-lg px-2 py-2 text-sm outline-none" style={input}>
                  <option value="month">сарын</option>
                  <option value="year">жилийн</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Төлсөн дүн — банкны "Төлсөн дүн" (₮, заавал биш)</label>
              <MoneyInput value={form.prePaid} onChange={(v) => setForm({ ...form, prePaid: v })} placeholder="0" className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
              {(() => {
                const est = estimatePastPayments(form.date, entryWithTerm(form, entries.find((e) => e.id === form.entryId)));
                if (!est) return null;
                return (
                  <div className="rounded-lg p-2 mt-1.5 text-xs flex items-center justify-between gap-2" style={{ background: COLORS.cream, border: `1px dashed ${COLORS.line}`, color: COLORS.inkSoft }}>
                    <span>
                      Одоог хүртэл {est.count} төлөлт × {fmtAmount(est.amt)} ≈ <b style={{ color: COLORS.ink }}>{fmtAmount(est.total)}</b> төлсөн байх магадлалтай
                      (хүү орсон нийт төлөлт тул банкны "Төлсөн дүн"-гээс их байж болно).
                    </span>
                    <button onClick={() => setForm({ ...form, prePaid: String(est.total) })} className="rounded-lg px-2 py-1 shrink-0" style={{ background: COLORS.ink, color: COLORS.cream }}>
                      Ашиглах
                    </button>
                  </div>
                );
              })()}
              <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>
                Банкны зээлийн цонхон дээрх "Төлсөн дүн"-г хуулна (хүү оролцоогүй, зөвхөн зээлийн үндсэн төлөгдсөн хэсэг). Үлдэгдэл зээл = зээлийн дүн − төлсөн дүн. Банк шинэчлэгдэх үед энийг засна.
              </p>
            </div>
            <div>
              <label className="text-xs block mb-1" style={{ color: COLORS.inkSoft }}>Зориулалт (заавал биш)</label>
              <input value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full rounded-lg px-3 py-2 text-sm outline-none" style={input} />
            </div>
            {error && <p className="text-xs" style={{ color: COLORS.wine }}>{error}</p>}
            <div className="flex gap-2">
              <button onClick={() => setForm(null)} className="flex-1 rounded-lg py-2.5 text-sm" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>Болих</button>
              <button onClick={saveLoan} className="flex-1 rounded-lg py-2.5 text-sm font-medium" style={{ background: COLORS.ink, color: COLORS.cream }}>Хадгалах</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SavingsSection({ onBack }) {
  const defaultDataRef = useRef(null);
  if (defaultDataRef.current === null) defaultDataRef.current = { goals: [] };
  const [data, setData] = useState(defaultDataRef.current);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [openId, setOpenId] = useState(null); // null = goal list
  const [form, setForm] = useState(null); // {id?, title, goal, start, monthly}
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await storage.getOrMigrate("savings-data");
        if (!cancelled && res && res.value) {
          setData(normalizeSavings(JSON.parse(res.value)));
        }
      } catch (e) {
        // no saved data yet
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    // never save the untouched default: it would hide the user's real/legacy data
    if (!loaded || data === defaultDataRef.current) return;
    (async () => {
      try {
        await storage.set("savings-data", JSON.stringify(data));
        setSaveError(false);
      } catch (e) {
        setSaveError(true);
      }
    })();
  }, [data, loaded]);

  const goals = data.goals;
  const open = goals.find((g) => g.id === openId) || null;
  const card = { background: COLORS.cream, border: `1px solid ${COLORS.line}` };
  const inputSt = { background: COLORS.paper, border: `1px solid ${COLORS.line}`, color: COLORS.ink };

  function patchGoal(id, fn) {
    setData((d) => ({ ...d, goals: d.goals.map((g) => (g.id === id ? fn(g) : g)) }));
  }

  function addEntry() {
    const val = parseFloat(amount);
    if (!val || val <= 0) {
      setError("Дүнгээ зөв оруулна уу");
      return;
    }
    setError("");
    const entry = { id: genId(), amount: val, note: note || "Хуримтлал", date: new Date().toISOString() };
    patchGoal(open.id, (g) => ({ ...g, entries: [entry, ...g.entries] }));
    setAmount("");
    setNote("");
  }

  function removeEntry(id) {
    patchGoal(open.id, (g) => ({ ...g, entries: g.entries.filter((en) => en.id !== id) }));
  }

  function saveGoal() {
    const title = form.title.trim();
    const goal = parseFloat(form.goal);
    if (!title) return setError("Зорилгын нэрээ оруулна уу");
    if (!goal || goal <= 0) return setError("Зорилгын дүнгээ оруулна уу");
    const start = Math.max(0, parseFloat(form.start) || 0);
    const daily = Math.max(0, parseFloat(form.daily) || 0);
    const monthly = daily > 0 ? Math.round((daily * 365) / 12) : Math.max(0, parseFloat(form.monthly) || 0);
    const yesterday = formatDateInput(new Date(Date.now() - 86400000));
    setError("");
    if (form.id) {
      patchGoal(form.id, (g) => ({ ...g, title, goal, start, monthly, daily, lastDaily: daily > 0 ? (g.daily > 0 && g.lastDaily ? g.lastDaily : yesterday) : "" }));
    } else {
      const g = { id: genId(), title, goal, start, monthly, daily, lastDaily: daily > 0 ? yesterday : "", entries: [], created: new Date().toISOString() };
      setData((d) => ({ ...d, goals: [...d.goals, g] }));
      setOpenId(g.id);
    }
    setForm(null);
  }

  // add one entry per day since the last credited day, up to and including today
  function missedDays(g) {
    if (!(g.daily > 0) || !g.lastDaily) return [];
    const out = [];
    const end = formatDateInput(new Date());
    for (let d = new Date(g.lastDaily + "T00:00:00"), i = 0; i < 400; i++) {
      d.setDate(d.getDate() + 1);
      const ds = formatDateInput(d);
      if (ds > end) break;
      out.push(ds);
    }
    return out;
  }

  function addMissedDays(g) {
    const days = missedDays(g);
    if (!days.length) return;
    const items = days.map((ds) => ({ id: genId(), amount: g.daily, note: "Өдрийн хуримтлал", date: ds + "T12:00:00.000Z" }));
    patchGoal(g.id, (x) => ({ ...x, entries: [...items.reverse(), ...x.entries], lastDaily: days[days.length - 1] }));
  }

  function deleteGoal(g) {
    if (!window.confirm(`«${g.title}» зорилгыг бүх хуримтлалын түүхтэй нь устгах уу?`)) return;
    setData((d) => ({ ...d, goals: d.goals.filter((x) => x.id !== g.id) }));
    setOpenId(null);
  }

  const wrapStyle = { background: COLORS.paper, minHeight: "100vh", fontFamily: "'Inter', sans-serif" };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ ...wrapStyle, color: COLORS.inkSoft }}>
        Уншиж байна...
      </div>
    );
  }

  const stats = (g) => savingsStats(g);
  const total = goals.reduce((s, g) => s + stats(g).current, 0);
  const totalMonthly = goals.reduce((s, g) => s + (stats(g).remaining > 0 ? g.monthly || 0 : 0), 0);

  const goalForm = form && (
    <div className="rounded-2xl p-4 mb-4 space-y-3" style={card}>
      <h3 className="text-sm font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>
        {form.id ? "Зорилго засах" : "Шинэ зорилго"}
      </h3>
      <div>
        <label className="text-xs" style={{ color: COLORS.inkSoft }}>Зорилгын нэр</label>
        <input
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Жишээ: Гэрийн урьдчилгаа, Аялал"
          className="w-full rounded-lg px-3 py-2 text-sm mt-1"
          style={inputSt}
        />
        {!form.id && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {["Гэрийн урьдчилгаа", "Аялал", "Нөөц сан", "Хурим", "Машин"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setForm({ ...form, title: t })}
                className="rounded-full px-3 py-1 text-xs"
                style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs" style={{ color: COLORS.inkSoft }}>Зорилгын дүн ₮</label>
          <MoneyInput value={form.goal} onChange={(v) => setForm({ ...form, goal: v })} placeholder="50,000,000" className="w-full rounded-lg px-3 py-2 text-sm mt-1" style={inputSt} />
        </div>
        <div>
          <label className="text-xs" style={{ color: COLORS.inkSoft }}>Одоо байгаа дүн ₮</label>
          <MoneyInput value={form.start} onChange={(v) => setForm({ ...form, start: v })} placeholder="0" className="w-full rounded-lg px-3 py-2 text-sm mt-1" style={inputSt} />
        </div>
      </div>
      <div>
        <label className="text-xs" style={{ color: COLORS.inkSoft }}>Өдөр бүр хуримтлуулах дүн ₮ (заавал биш)</label>
        <MoneyInput value={form.daily} onChange={(v) => setForm({ ...form, daily: v })} placeholder="20,000" className="w-full rounded-lg px-3 py-2 text-sm mt-1" style={inputSt} />
        <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>Оруулбал өдөр бүр орж ирээд «өнгөрсөн өдрүүдийг нэмэх» товч гарна. Сарын дүнг өөрөө тооцно.</p>
      </div>
      {!(parseFloat(form.daily) > 0) && (
      <div>
        <label className="text-xs" style={{ color: COLORS.inkSoft }}>Сард хуримтлуулах дүн ₮ (заавал биш)</label>
        <MoneyInput value={form.monthly} onChange={(v) => setForm({ ...form, monthly: v })} placeholder="1,000,000" className="w-full rounded-lg px-3 py-2 text-sm mt-1" style={inputSt} />
        {(() => {
          const g = parseFloat(form.goal) || 0, s = parseFloat(form.start) || 0, m = parseFloat(form.monthly) || 0;
          if (!(g > s) || !m) return <p className="text-xs mt-1" style={{ color: COLORS.inkSoft }}>Оруулбал Төлөвлөгөө хэсэгт сар бүрийн үлдэгдлээс хасч тооцно.</p>;
          const n = Math.ceil((g - s) / m);
          const d = new Date(); d.setMonth(d.getMonth() + n);
          return <p className="text-xs mt-1" style={{ color: COLORS.forest }}>≈ {n} сарын дараа ({formatDateInput(d).slice(0, 7)}) зорилгодоо хүрнэ.</p>;
        })()}
      </div>
      )}
      {error && <p className="text-xs" style={{ color: COLORS.wine }}>{error}</p>}
      <div className="flex gap-2">
        <button onClick={saveGoal} className="flex-1 rounded-lg py-2 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream }}>Хадгалах</button>
        <button onClick={() => { setForm(null); setError(""); }} className="flex-1 rounded-lg py-2 text-sm" style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}`, color: COLORS.ink }}>Болих</button>
      </div>
    </div>
  );

  const newGoalForm = () => ({ title: "", goal: "", start: "", monthly: "", daily: "" });

  return (
    <div style={wrapStyle}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap');
        * { box-sizing: border-box; }
        button:focus-visible, input:focus-visible { outline: 2px solid ${COLORS.ochre}; outline-offset: 1px; }
      `}</style>

      <div className="max-w-3xl mx-auto px-4 py-6 md:py-10 pb-24">
        <header className="mb-6 flex items-center gap-3">
          <button
            onClick={open ? () => { setOpenId(null); setForm(null); setError(""); } : onBack}
            aria-label="Буцах"
            className="rounded-full p-2 shrink-0"
            style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            <p className="text-xs uppercase mb-1" style={{ fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.08em", color: COLORS.inkSoft }}>
              {open ? "Хадгаламжийн зорилго" : "Хадгаламж"}
            </p>
            <h1 className="text-xl md:text-2xl font-semibold truncate" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>
              {open ? open.title : "Миний хуримтлал"}
            </h1>
          </div>
        </header>

        {saveError && (
          <p className="text-xs mb-4" style={{ color: COLORS.wine }}>Хадгалахад алдаа гарлаа. Сүлжээгээ шалгаад дахин оролдоорой.</p>
        )}

        {!open && (
          <>
            {goals.length === 0 && !form && (
              <div className="rounded-2xl p-6 text-center mb-4" style={{ ...card, borderStyle: "dashed" }}>
                <div className="mx-auto mb-3 flex items-center justify-center rounded-full" style={{ width: 48, height: 48, background: COLORS.forestSoft, color: COLORS.forest }}>
                  <PiggyBank size={22} />
                </div>
                <h2 className="text-base font-semibold mb-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>
                  Эхний зорилгоо тавья
                </h2>
                <p className="text-sm mb-4" style={{ color: COLORS.inkSoft }}>
                  Юунд хуримтлуулж байгаагаа нэрлээд, хэдэн төгрөг хэрэгтэйг бичнэ. Хуримтлал нэмэх тусам явц, хүрэх огноо харагдана.
                </p>
                <button onClick={() => { setError(""); setForm(newGoalForm()); }} className="rounded-lg px-5 py-2.5 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream }}>
                  + Зорилго тавих
                </button>
              </div>
            )}

            {goals.length > 0 && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-2xl p-3" style={card}>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>Нийт хуримтлал</p>
                  <p className="text-lg font-semibold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.forest }}>{fmtSavings(total)}</p>
                </div>
                <div className="rounded-2xl p-3" style={card}>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>Сард хуримтлуулахаар төлөвлөсөн</p>
                  <p className="text-lg font-semibold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>{totalMonthly > 0 ? fmtSavings(totalMonthly) : "—"}</p>
                </div>
              </div>
            )}

            {goalForm}

            {goals.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                {goals.map((g) => {
                  const s = stats(g);
                  const done = s.goal > 0 && s.current >= s.goal;
                  return (
                    <button
                      key={g.id}
                      onClick={() => { setOpenId(g.id); setForm(null); setError(""); }}
                      className="rounded-2xl p-4 text-left"
                      style={card}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="text-sm font-semibold truncate" style={{ color: COLORS.ink }}>{g.title}</p>
                        {done && <span className="text-xs shrink-0" style={{ color: COLORS.forest }}>✓ Биелсэн</span>}
                      </div>
                      <p className="text-lg font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.forest }}>{fmtSavings(s.current)}</p>
                      <p className="text-xs mb-2" style={{ color: COLORS.inkSoft }}>Зорилго: {fmtSavings(g.goal)}</p>
                      <div className="rounded-full overflow-hidden" style={{ background: COLORS.paperDeep, height: 8 }}>
                        <div style={{ background: COLORS.forest, height: "100%", width: `${s.pct}%`, transition: "width 0.3s" }} />
                      </div>
                      <p className="text-xs mt-2" style={{ color: COLORS.inkSoft }}>
                        {s.pct.toFixed(1)}% · {g.monthly > 0 ? `сард ${fmtSavings(g.monthly)}` : "сарын төлөвлөгөөгүй"}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {goals.length > 0 && !form && (
              <button onClick={() => { setError(""); setForm(newGoalForm()); }} className="w-full rounded-2xl py-3 text-sm" style={{ border: `1px dashed ${COLORS.line}`, color: COLORS.inkSoft, background: "transparent" }}>
                + Шинэ зорилго нэмэх
              </button>
            )}
          </>
        )}

        {open && (() => {
          const s = stats(open);
          const planDate = (() => {
            if (!open.monthly || s.remaining <= 0) return null;
            const d = new Date(); d.setMonth(d.getMonth() + Math.ceil(s.remaining / open.monthly));
            return d;
          })();
          return (
            <>
              {goalForm}
              <div className="rounded-2xl p-4 mb-4" style={card}>
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="text-2xl font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.forest }}>{fmtSavings(s.current)}</p>
                    <p className="text-xs mt-0.5" style={{ color: COLORS.inkSoft }}>Зорилго: {fmtSavings(open.goal)}</p>
                  </div>
                  <div className="flex gap-3 shrink-0">
                    <button
                      onClick={() => { setError(""); setForm({ id: open.id, title: open.title, goal: String(open.goal), start: String(open.start || 0), monthly: open.monthly && !(open.daily > 0) ? String(open.monthly) : "", daily: open.daily ? String(open.daily) : "" }); }}
                      className="text-xs" style={{ color: COLORS.inkSoft, textDecoration: "underline" }}
                    >
                      Засах
                    </button>
                    <button onClick={() => deleteGoal(open)} className="text-xs" style={{ color: COLORS.wine, textDecoration: "underline" }}>Устгах</button>
                  </div>
                </div>
                <div className="rounded-full overflow-hidden" style={{ background: COLORS.paperDeep, height: 12 }}>
                  <div style={{ background: COLORS.forest, height: "100%", width: `${s.pct}%`, transition: "width 0.3s" }} />
                </div>
                <p className="text-xs mt-2" style={{ color: COLORS.inkSoft }}>
                  {s.remaining > 0 ? `${s.pct.toFixed(1)}% дүүрсэн · дутуу ${fmtSavings(s.remaining)}` : "🎉 Зорилгодоо хүрлээ!"}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                <div className="rounded-2xl p-3" style={card}>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>Өдрийн дундаж</p>
                  <p className="text-base font-semibold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>{s.avgDaily > 0 ? fmtSavings(s.avgDaily) : "—"}</p>
                </div>
                <div className="rounded-2xl p-3" style={card}>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>Таамаг огноо (түүхээр)</p>
                  <p className="text-base font-semibold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>{s.projected ? s.projected.toLocaleDateString("sv-SE") : "—"}</p>
                </div>
                <div className="rounded-2xl p-3 col-span-2 sm:col-span-1" style={card}>
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>Төлөвлөгөөгөөр {open.monthly > 0 ? `(сард ${fmtSavings(open.monthly)})` : ""}</p>
                  <p className="text-base font-semibold mt-1" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>{planDate ? formatDateInput(planDate).slice(0, 7) : "—"}</p>
                </div>
              </div>

              {(() => {
                const n = missedDays(open).length;
                if (!n || s.remaining <= 0) return null;
                return (
                  <button onClick={() => addMissedDays(open)} className="w-full rounded-2xl p-3 mb-4 text-sm text-left" style={{ background: COLORS.forestSoft, color: COLORS.forest, border: `1px solid ${COLORS.line}` }}>
                    ✅ Өдөр бүрийн {fmtSavings(open.daily)} — {n} өдрийн хуримтлал ({fmtSavings(n * open.daily)}) нэмэх
                  </button>
                );
              })()}

              <div className="rounded-2xl p-4 mb-4" style={card}>
                <h3 className="text-sm font-semibold mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>Хуримтлал нэмэх</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <MoneyInput placeholder="Дүн (жишээ: 45,000)" value={amount} onChange={setAmount} className="w-full rounded-lg px-3 py-2 text-sm" style={inputSt} />
                  <input type="text" placeholder="Тэмдэглэл (сонголтоор)" value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-lg px-3 py-2 text-sm" style={inputSt} />
                </div>
                {error && !form && <p className="text-xs mt-2" style={{ color: COLORS.wine }}>{error}</p>}
                <button onClick={addEntry} className="rounded-lg px-4 py-2 text-sm font-medium mt-2" style={{ background: COLORS.forest, color: COLORS.cream }}>+ Нэмэх</button>
              </div>

              <div className="rounded-2xl p-4" style={card}>
                <h3 className="text-sm font-semibold mb-3" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>Түүх ({open.entries.length})</h3>
                {open.entries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-6" style={{ color: COLORS.inkSoft }}>
                    <Inbox size={22} />
                    <p className="text-xs mt-2">Одоогоор бичлэг алга. Эхний хуримтлалаа дээрээс нэмээрэй.</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {open.entries.map((en) => (
                      <div key={en.id} className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                        <div>
                          <p className="text-sm" style={{ color: COLORS.ink }}>{en.note}</p>
                          <p className="text-xs" style={{ color: COLORS.inkSoft }}>{new Date(en.date).toLocaleDateString("sv-SE")}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-medium" style={{ color: COLORS.forest }}>+{fmtSavings(en.amount)}</span>
                          <button onClick={() => removeEntry(en.id)} aria-label="Устгах" style={{ color: COLORS.wine }}><Trash2 size={14} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}

// ---------- Settings modal ----------
// ---------- Premium ----------
const PREMIUM_PRICE = "5,500₮ / сар";
const PAY_NOTE = "QPay-ээр төлбөр төлмөгц эрх автоматаар нээгдэнэ.";
const TRIAL_DAYS = 14;
const DAY_MS = 86400000;

function trialEndOf(user) {
  const created = user && user.createdAt ? user.createdAt : Date.now();
  return created + TRIAL_DAYS * DAY_MS;
}

function QPayBox({ onPaid }) {
  const [state, setState] = useState("idle"); // idle | loading | waiting | paid | error
  const [inv, setInv] = useState(null);
  const [errMsg, setErrMsg] = useState("");
  async function authed(path, opts = {}) {
    const token = await auth.currentUser.getIdToken();
    return fetch(path, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
  }
  async function start() {
    setState("loading");
    try {
      const res = await authed("/.netlify/functions/qpay-create", { method: "POST" });
      if (!res.ok) {
        let d = "";
        try { const j = await res.json(); d = [j.error, j.detail].filter(Boolean).join(": "); } catch (e) { /* not json */ }
        throw new Error(res.status === 404 ? "Функц олдсонгүй (Netlify дээр дахин deploy хийгээгүй байж магадгүй)" : `${res.status} ${d}`.trim());
      }
      setInv(await res.json());
      setState("waiting");
    } catch (e) {
      setErrMsg(String(e && e.message || ""));
      setState("error");
    }
  }
  useEffect(() => {
    if (state !== "waiting" || !inv) return;
    let stop = false;
    const tick = async () => {
      try {
        const res = await authed(`/.netlify/functions/qpay-status?ref=${encodeURIComponent(inv.ref)}`);
        const j = await res.json();
        if (!stop && j.status === "paid") { setState("paid"); onPaid(); return; }
      } catch (e) { /* keep polling */ }
      if (!stop) timer = setTimeout(tick, 4000);
    };
    let timer = setTimeout(tick, 4000);
    return () => { stop = true; clearTimeout(timer); };
  }, [state, inv]);
  if (state === "paid") return <p className="text-sm mt-4" style={{ color: COLORS.forest }}>✓ Төлбөр баталгаажлаа. Баярлалаа!</p>;
  return (
    <div className="mt-4">
      {state === "idle" || state === "error" || state === "loading" ? (
        <>
          <button onClick={start} disabled={state === "loading"} className="w-full rounded-xl py-2.5 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream, opacity: state === "loading" ? 0.6 : 1 }}>
            {state === "loading" ? "Нэхэмжлэх үүсгэж байна..." : "QPay-ээр төлөх"}
          </button>
          {state === "error" && (
            <div className="mt-2">
              <p className="text-xs" style={{ color: COLORS.wine }}>QPay холбогдож чадсангүй. Дахин оролдоно уу.</p>
              {errMsg && <p className="text-[11px] mt-1 break-words" style={{ color: COLORS.inkSoft }}>Тайлбар: {errMsg}</p>}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {inv.qr_image && <img alt="QPay QR" className="mx-auto rounded-lg" style={{ width: 200, height: 200 }} src={`data:image/png;base64,${inv.qr_image}`} />}
          <p className="text-xs" style={{ color: COLORS.inkSoft }}>QR-ыг банкны апп-аараа уншуулна. Төлбөр төлөгдмөгц энэ хуудас өөрөө шинэчлэгдэнэ.</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {(inv.urls || []).slice(0, 8).map((u) => (
              <a key={u.name} href={u.link} className="text-xs rounded-full px-3 py-1.5" style={{ background: COLORS.paper, border: `1px solid ${COLORS.line}`, color: COLORS.ink }}>{u.name}</a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PremiumGate({ user, onBack, trialEnd, premiumUntil, onPaid, status }) {
  const fmtD = (t) => new Date(t).toLocaleDateString("sv-SE");
  const mail = `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent("Премиум авах")}&body=${encodeURIComponent("Миний бүртгэлтэй имэйл: " + (user.email || ""))}`;
  return (
    <div className="min-h-screen max-w-md mx-auto px-4 py-6" style={{ background: COLORS.paper, color: COLORS.ink }}>
      <button onClick={onBack} className="text-sm flex items-center gap-1 mb-6" style={{ color: COLORS.inkSoft }}>
        <ArrowLeft size={16} /> Буцах
      </button>
      <div className="rounded-2xl p-5 text-center" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
        <div style={{ fontSize: 44 }}>⭐</div>
        <h1 className="text-xl font-semibold mt-2" style={{ fontFamily: "'Space Grotesk', sans-serif" }}>Премиум</h1>
        <p className="text-sm mt-2" style={{ color: COLORS.inkSoft }}>
          {status ? `${status}. Төлбөр төлөхөд премиум 30 хоногоор нэмэгдэнэ.` : <>{premiumUntil > 0 ? `Таны премиум ${fmtD(premiumUntil)}-д дууссан.` : `Туршилтын хугацаа ${fmtD(trialEnd)}-д дууссан.`} Үргэлжлүүлэн ашиглахын тулд премиум авна уу.</>}
        </p>
        <ul className="text-sm text-left mt-4 space-y-1.5 mx-auto inline-block">
          <li>✓ Зээлийн бүртгэл, хүү, хугацаа, зөвлөмж</li>
          <li>✓ Орлого, сар бүрийн төлөвлөгөө</li>
          <li>✓ Зээл хаах тайлан</li>
          <li>✓ Хадгаламж</li>
        </ul>
        <p className="text-2xl font-semibold mt-4" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{PREMIUM_PRICE}</p>
        <p className="text-xs mt-3" style={{ color: COLORS.inkSoft }}>{PAY_NOTE}</p>
        <QPayBox onPaid={onPaid} />
        <a href={mail} className="block mt-3 rounded-xl py-2.5 text-sm" style={{ border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}>
          Эсвэл имэйлээр холбогдох
        </a>
        <p className="text-xs mt-3" style={{ color: COLORS.inkSoft }}>Төлбөр автоматаар баталгаажна. Хуанли болон төлбөрийн бүртгэл үнэгүй хэвээр.</p>
      </div>
    </div>
  );
}

function AdminPanel({ onBack }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [prem, setPrem] = useState({});
  useEffect(() => {
    listProfiles()
      .then((r) => setRows(r.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0))))
      .catch(() => setErr("Уншиж чадсангүй. Firestore rules-д profiles хэсгийг Publish хийсэн эсэхээ шалгаарай."));
    listPremium().then(setPrem).catch(() => {});
  }, []);
  async function extend(uid, days) {
    const base = Math.max(Date.now(), prem[uid] || 0);
    const until = days > 0 ? base + days * DAY_MS : 0;
    try {
      await setPremium(uid, until);
      setPrem((p) => ({ ...p, [uid]: until }));
    } catch (e) {
      setErr("Премиум хадгалж чадсангүй. Firestore rules-д premium хэсгийг Publish хийсэн эсэхээ шалгаарай.");
    }
  }
  const now = Date.now();
  const day = 86400000;
  const count = (ms) => (rows || []).filter((r) => now - (r.lastSeen || 0) < ms).length;
  const trialOver = (r) => (r.createdAt || 0) + TRIAL_DAYS * DAY_MS <= now;
  const mustPay = (rows || []).filter((r) => r.email !== ADMIN_EMAIL && trialOver(r) && (prem[r.uid] || 0) <= now).length;
  const fmt = (t) => (t ? new Date(t).toLocaleString("sv-SE").slice(0, 16) : "—");
  const card = { background: COLORS.paper, border: `1px solid ${COLORS.line}` };
  return (
    <div className="min-h-screen p-4 max-w-2xl mx-auto" style={{ background: COLORS.paper, color: COLORS.ink }}>
      <button onClick={onBack} className="text-sm mb-4" style={{ color: COLORS.inkSoft }}>← Буцах</button>
      <h1 className="text-xl font-semibold mb-4">Админ — хэрэглэгчид</h1>
      {err && <p className="text-sm" style={{ color: COLORS.wine }}>{err}</p>}
      {!rows && !err && <p className="text-sm">Ачаалж байна...</p>}
      {rows && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">
            {[["Нийт", rows.length], ["Сүүлийн 7 хоног", count(7 * day)], ["Сүүлийн 24 цаг", count(day)], ["Төлөх ёстой", mustPay]].map(([l, v]) => (
              <div key={l} className="rounded-xl p-3 text-center" style={card}>
                <div className="text-2xl font-semibold">{v}</div>
                <div className="text-xs" style={{ color: COLORS.inkSoft }}>{l}</div>
              </div>
            ))}
          </div>
          <div className="rounded-xl overflow-hidden" style={card}>
            {rows.map((r) => (
              <div key={r.uid} className="flex justify-between gap-2 px-3 py-2 text-sm" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                <span className="min-w-0">
                  <span className="block truncate">{r.email}</span>
                  <span className="block text-xs" style={{ color: COLORS.inkSoft }}>{fmt(r.lastSeen)}</span>
                </span>
                <span className="text-xs shrink-0 text-right">
                  <span className="block" style={{ color: (prem[r.uid] || 0) > Date.now() ? COLORS.forest : COLORS.inkSoft }}>
                    {(prem[r.uid] || 0) > Date.now() ? `⭐ ${new Date(prem[r.uid]).toLocaleDateString("sv-SE")} хүртэл` : r.email === ADMIN_EMAIL ? "Админ" : trialOver(r) ? "Туршилт дууссан" : `Туршилт ${Math.max(1, Math.ceil(((r.createdAt || 0) + TRIAL_DAYS * DAY_MS - now) / DAY_MS))} өдөр`}
                  </span>
                  <button onClick={() => extend(r.uid, 30)} className="underline mr-2" style={{ color: COLORS.forest }}>+1 сар</button>
                  {(prem[r.uid] || 0) > 0 && <button onClick={() => extend(r.uid, 0)} className="underline" style={{ color: COLORS.wine }}>Цуцлах</button>}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs mt-3" style={{ color: COLORS.inkSoft }}>
            Хэрэглэгч шинэ хувилбараар нэг удаа нэвтэрсний дараа жагсаалтад орно.
          </p>
        </>
      )}
    </div>
  );
}

function InstallGuide({ rowStyle }) {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const standalone = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(isIOS ? "ios" : "android");
  const [prompt, setPrompt] = useState(null);
  useEffect(() => {
    const h = (e) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  const steps = {
    ios: [
      "Заавал Safari хөтчөөр debttrackere.netlify.app-г нээнэ (Facebook/Messenger доторх хөтөч биш).",
      "Доод талын «Хуваалцах» товч (дөрвөлжин дээр сум ⬆️)-ыг дарна.",
      "Жагсаалтыг доош гүйлгээд «Add to Home Screen» (Нүүр дэлгэцэнд нэмэх)-ийг сонгоно.",
      "Баруун дээд буланд «Add» дарна. Нүүр дэлгэц дээр апп икон гарна."
    ],
    android: [
      "Chrome хөтчөөр debttrackere.netlify.app-г нээнэ.",
      "Баруун дээд буланд гурван цэг ⋮ цэсийг дарна.",
      "«Install app» эсвэл «Add to Home screen» (Нүүр дэлгэцэнд нэмэх)-ийг сонгоно.",
      "«Install» / «Add» дарна. Нүүр дэлгэц дээр апп икон гарна."
    ],
  };
  if (standalone) return null;
  return (
    <div className="mb-2">
      <button onClick={() => setOpen(!open)} className="w-full rounded-lg py-2.5 text-sm" style={{ ...rowStyle, color: COLORS.ink }}>
        📱 Утсанд апп шиг суулгах
      </button>
      {open && (
        <div className="rounded-lg p-3 mt-1 text-xs space-y-2" style={rowStyle}>
          {prompt && (
            <button onClick={async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null); }} className="w-full rounded-lg py-2 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream }}>
              Одоо суулгах
            </button>
          )}
          <div className="flex gap-2">
            {[["ios", "iPhone"], ["android", "Android"]].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)} className="flex-1 rounded-full py-1" style={{ background: tab === k ? COLORS.ink : COLORS.cream, color: tab === k ? COLORS.cream : COLORS.ink, border: `1px solid ${COLORS.line}` }}>{l}</button>
            ))}
          </div>
          <ol className="space-y-1.5 list-decimal pl-4" style={{ color: COLORS.ink }}>
            {steps[tab].map((t, i) => <li key={i}>{t}</li>)}
          </ol>
          <p style={{ color: COLORS.inkSoft }}>Суулгасны дараа апп тусдаа цонхоор, хаягийн мөргүй нээгдэнэ.</p>
        </div>
      )}
    </div>
  );
}

function SettingsModal({ user, premiumLabel, onOpenPremium, isAdmin, onOpenAdmin, entryCount, onClose, onSignOut, onResetSavingsPin, onResendVerification, onMigrateLegacy }) {
  const [confirmingPin, setConfirmingPin] = useState(false);
  const [confirmingMigrate, setConfirmingMigrate] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrateMsg, setMigrateMsg] = useState("");
  const [sent, setSent] = useState(false);

  async function handleResend() {
    try {
      await onResendVerification();
      setSent(true);
    } catch (e) {
      setSent(false);
    }
  }

  async function runMigrate() {
    setMigrating(true);
    setMigrateMsg("");
    setConfirmingMigrate(false);
    try {
      const r = await onMigrateLegacy();
      if (r.status === "ok") setMigrateMsg(`Шилжүүлж дууслаа (${r.count} бичлэг).`);
      else if (r.status === "denied")
        setMigrateMsg(`Хуучин өгөгдлийг унших эрхгүй байна. Нэвтэрсэн имэйл: ${user.email} — энэ нь enkhjin08@gmail.com байх ёстой. Мөн Firestore rules-ээ Publish хийсэн эсэхээ шалгаарай.`);
      else setMigrateMsg("Хуучин өгөгдөл олдсонгүй.");
    } catch (e) {
      setMigrateMsg("Шилжүүлэхэд алдаа гарлаа. Дахин оролдоорой.");
    } finally {
      setMigrating(false);
    }
  }

  const rowStyle = { background: COLORS.paper, border: `1px solid ${COLORS.line}` };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(38,32,24,0.45)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-5"
        style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold" style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}>
            Тохиргоо
          </h2>
          <button onClick={onClose} aria-label="Хаах" style={{ color: COLORS.inkSoft }}>
            <X size={20} />
          </button>
        </div>

        <p className="text-xs mb-1" style={{ color: COLORS.inkSoft }}>Нэвтэрсэн бүртгэл</p>
        <div className="rounded-lg px-3 py-2 mb-1" style={rowStyle}>
          <span className="text-sm break-all" style={{ color: COLORS.ink }}>{user.email}</span>
        </div>
        {!user.emailVerified && (
          <p className="text-xs mb-3" style={{ color: COLORS.ochre }}>
            Имэйл баталгаажаагүй.{" "}
            <button onClick={handleResend} className="underline">
              {sent ? "Илгээлээ" : "Дахин илгээх"}
            </button>
          </p>
        )}
        <div className="mb-4" />

        {premiumLabel && !isAdmin && (
          <button onClick={onOpenPremium} className="w-full rounded-lg py-2.5 text-sm mb-2" style={{ ...rowStyle, color: COLORS.forest }}>
            ⭐ {premiumLabel} · Премиум авах
          </button>
        )}
        <InstallGuide rowStyle={rowStyle} />

        {isAdmin && (
          <button
            onClick={onOpenAdmin}
            className="w-full rounded-lg py-2.5 text-sm mb-2"
            style={{ ...rowStyle, color: COLORS.ink }}
          >
            Админ — хэрэглэгчид
          </button>
        )}

        {!confirmingMigrate ? (
          <button
            onClick={() => (entryCount > 0 ? setConfirmingMigrate(true) : runMigrate())}
            disabled={migrating}
            className="w-full rounded-lg py-2.5 text-sm mb-2"
            style={{ ...rowStyle, color: COLORS.ink, opacity: migrating ? 0.6 : 1 }}
          >
            {migrating ? "Шилжүүлж байна..." : "Хуучин өгөгдлөө шилжүүлэх"}
          </button>
        ) : (
          <div className="mb-2 space-y-2">
            <p className="text-xs" style={{ color: COLORS.wine }}>
              Одоогийн {entryCount} бичлэг хуучин өгөгдлөөр солигдоно. Үргэлжлүүлэх үү?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmingMigrate(false)}
                className="flex-1 rounded-lg py-2 text-sm"
                style={{ ...rowStyle, color: COLORS.ink }}
              >
                Болих
              </button>
              <button
                onClick={runMigrate}
                className="flex-1 rounded-lg py-2 text-sm font-medium"
                style={{ background: COLORS.ink, color: COLORS.cream }}
              >
                Тийм
              </button>
            </div>
          </div>
        )}
        {migrateMsg && (
          <p className="text-xs mb-2" style={{ color: COLORS.inkSoft }}>{migrateMsg}</p>
        )}

        {!confirmingPin ? (
          <button
            onClick={() => setConfirmingPin(true)}
            className="w-full rounded-lg py-2.5 text-sm mb-2"
            style={{ ...rowStyle, color: COLORS.ink }}
          >
            Хадгаламжийн кодыг солих
          </button>
        ) : (
          <div className="mb-2 space-y-2">
            <p className="text-xs" style={{ color: COLORS.inkSoft }}>
              Хадгаламжийн хуучин код устаж, дараагийн удаа нээхэд шинэ код үүсгэнэ. Үргэлжлүүлэх үү?
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmingPin(false)}
                className="flex-1 rounded-lg py-2 text-sm"
                style={{ ...rowStyle, color: COLORS.ink }}
              >
                Болих
              </button>
              <button
                onClick={() => {
                  onResetSavingsPin();
                  setConfirmingPin(false);
                }}
                className="flex-1 rounded-lg py-2 text-sm font-medium"
                style={{ background: COLORS.ink, color: COLORS.cream }}
              >
                Тийм
              </button>
            </div>
          </div>
        )}

        <button
          onClick={onSignOut}
          className="w-full rounded-lg py-2.5 text-sm font-medium"
          style={{ ...rowStyle, color: COLORS.wine }}
        >
          Гарах
        </button>
      </div>
    </div>
  );
}

// ---------- Main App ----------
export default function DebtTracker() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState("debts"); // "debts" | "savings"
  const [savingsUnlocked, setSavingsUnlocked] = useState(false);
  const [savingsPin, setSavingsPin] = useState(undefined); // undefined = loading, null = not set yet
  const [showSettings, setShowSettings] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [seenUpdate, setSeenUpdate] = useState(null); // null = not loaded yet
  const [entries, setEntries] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null); // uid whose data is currently in `entries`
  const [saveError, setSaveError] = useState(false);
  const emptyEntriesRef = useRef([]);
  const loaded = !!user && loadedFor === user.uid;

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [modalState, setModalState] = useState(null); // { initial, defaultDate } | null

  // auth state
  useEffect(() => {
    return watchUser((u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  const uid = user ? user.uid : null;
  const isAdmin = !!user && user.emailVerified && user.email === ADMIN_EMAIL;

  useEffect(() => {
    if (uid) touchProfile().catch(() => {});
  }, [uid]);

  const [premiumUntil, setPremiumUntil] = useState(null); // null = loading
  useEffect(() => {
    setPremiumUntil(null);
    if (!uid) return;
    let cancelled = false;
    getPremium().then((r) => { if (!cancelled) setPremiumUntil(r.until); });
    return () => { cancelled = true; };
  }, [uid]);
  const trialEnd = trialEndOf(user);
  const hasPremium = isAdmin || (premiumUntil || 0) > Date.now() || Date.now() < trialEnd;
  const premiumLabel = isAdmin ? "Админ" : (premiumUntil || 0) > Date.now() ? `Премиум ${new Date(premiumUntil).toLocaleDateString("sv-SE")} хүртэл` : Date.now() < trialEnd ? `Туршилт ${Math.max(1, Math.ceil((trialEnd - Date.now()) / DAY_MS))} өдөр үлдсэн` : "Үнэгүй";

  useEffect(() => {
    setSeenUpdate(null);
    setShowUpdates(false);
    if (!uid) return;
    let cancelled = false;
    (async () => {
      let seen = 0;
      try {
        const res = await storage.get("seen-update");
        seen = Number(JSON.parse(res.value)) || 0;
      } catch (e) {
        // never opened yet
      }
      if (!cancelled) setSeenUpdate(seen);
    })();
    return () => { cancelled = true; };
  }, [uid]);

  function closeUpdates() {
    setShowUpdates(false);
    setSeenUpdate((v) => (v === null ? v : Math.max(v, LATEST_UPDATE_ID)));
  }

  function openUpdates() {
    setShowUpdates(true);
    if (seenUpdate !== null && seenUpdate < LATEST_UPDATE_ID) {
      storage.set("seen-update", JSON.stringify(LATEST_UPDATE_ID)).catch(() => {});
    }
  }

  // load this user's entries (and reset everything when the account changes)
  useEffect(() => {
    setView("debts");
    setSavingsUnlocked(false);
    setSavingsPin(undefined);
    setShowSettings(false);
    const fresh = [];
    emptyEntriesRef.current = fresh;
    setEntries(fresh);
    setLoadedFor(null);
    if (!uid) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await storage.getOrMigrate("debt-entries");
        if (!cancelled && res && res.value) {
          setEntries(JSON.parse(res.value));
        }
      } catch (e) {
        // no saved data yet for this account
      } finally {
        if (!cancelled) setLoadedFor(uid);
      }
    })();
    return () => { cancelled = true; };
  }, [uid]);

  // save (only once this account's data has been loaded, so we never write another user's entries)
  useEffect(() => {
    if (!uid || loadedFor !== uid) return;
    // never save the untouched empty list: it would hide the user's real/legacy data
    if (entries === emptyEntriesRef.current) return;
    (async () => {
      try {
        await storage.set("debt-entries", JSON.stringify(entries));
        setSaveError(false);
      } catch (e) {
        setSaveError(true);
      }
    })();
  }, [entries, loadedFor, uid]);

  // savings code is per account; load it when the savings page is opened
  useEffect(() => {
    if (view !== "savings" || !uid) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await storage.get("savings-pin");
        if (!cancelled) setSavingsPin(res.value);
      } catch (e) {
        if (!cancelled) setSavingsPin(e && e.code === "kv/not-found" ? null : undefined);
      }
    })();
    return () => { cancelled = true; };
  }, [view, uid]);

  async function createSavingsPin(code) {
    try {
      await storage.set("savings-pin", code);
      setSavingsPin(code);
      setSavingsUnlocked(true);
    } catch (e) {
      setSaveError(true);
    }
  }

  async function resetSavingsPin() {
    try {
      await storage.delete("savings-pin");
      setSavingsPin(undefined);
      setSavingsUnlocked(false);
    } catch (e) {
      setSaveError(true);
    }
  }

  // Copies the old shared data (pre-accounts) into this account. Only the verified owner email can read it.
  async function handleMigrateLegacy() {
    try { await refreshUser(); } catch (e) {}
    const { found, denied } = await storage.readLegacy(["debt-entries", "savings-data"]);
    if (found["debt-entries"]) {
      setEntries(JSON.parse(found["debt-entries"]));
    }
    if (found["savings-data"]) {
      await storage.set("savings-data", found["savings-data"]);
    }
    if (found["debt-entries"] || found["savings-data"]) {
      return { status: "ok", count: found["debt-entries"] ? JSON.parse(found["debt-entries"]).length : 0 };
    }
    return { status: denied ? "denied" : "none" };
  }

  async function handleResendVerification() {
    await resendVerification();
  }

  async function handleRefreshUser() {
    const fresh = await refreshUser();
    if (fresh) setUser(fresh);
  }

  const occurrencesThisViewMonth = useMemo(
    () => getOccurrencesForMonth(entries, viewYear, viewMonth),
    [entries, viewYear, viewMonth]
  );

  const occurrencesRealMonth = useMemo(
    () => getOccurrencesForMonth(entries, today.getFullYear(), today.getMonth()),
    [entries]
  );

  const oweTotalThisMonth = occurrencesThisViewMonth
    .filter((o) => o.entry.type === "owe" && !o.isPaid)
    .reduce((s, o) => s + o.entry.amount, 0);

  const receivableTotalThisMonth = occurrencesThisViewMonth
    .filter((o) => o.entry.type === "receivable" && !o.isPaid)
    .reduce((s, o) => s + o.entry.amount, 0);

  const overdueOccurrences = occurrencesRealMonth.filter(
    (o) => o.day < today.getDate() && !o.isPaid
  );
  const overdueTotal = overdueOccurrences
    .filter((o) => o.entry.type === "owe")
    .reduce((s, o) => s + o.entry.amount, 0);

  const numDaysView = daysInMonth(viewYear, viewMonth);
  const firstDayWeekday = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Monday=0

  const pastGroups = useMemo(() => pastUnpaidGroups(entries), [entries]);
  const [catchUp, setCatchUp] = useState(null); // { [entryId]: boolean } while the dialog is open

  function applyCatchUp() {
    const chosen = pastGroups.filter((g) => catchUp[g.entry.id]);
    setEntries((prev) =>
      prev.map((e) => {
        const g = chosen.find((x) => x.entry.id === e.id);
        if (!g) return e;
        const schedule = getScheduleType(e);
        if (schedule === "monthly") return { ...e, paidMonths: Array.from(new Set([...(e.paidMonths || []), ...g.keys])) };
        if (schedule === "custom" || schedule === "weekly" || schedule === "daily")
          return { ...e, paidDates: Array.from(new Set([...(e.paidDates || []), ...g.keys])) };
        return { ...e, isPaid: true };
      })
    );
    setCatchUp(null);
  }

  function togglePaid(occ) {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.id !== occ.entry.id) return e;
        const schedule = getScheduleType(e);
        if (schedule === "monthly") {
          const set = new Set(e.paidMonths || []);
          if (set.has(occ.occKey)) set.delete(occ.occKey);
          else set.add(occ.occKey);
          return { ...e, paidMonths: Array.from(set) };
        }
        if (schedule === "custom" || schedule === "weekly" || schedule === "daily") {
          const set = new Set(e.paidDates || []);
          if (set.has(occ.occKey)) set.delete(occ.occKey);
          else set.add(occ.occKey);
          return { ...e, paidDates: Array.from(set) };
        }
        return { ...e, isPaid: !e.isPaid };
      })
    );
  }

  function saveEntry(entry) {
    setEntries((prev) => {
      const exists = prev.some((e) => e.id === entry.id);
      return exists ? prev.map((e) => (e.id === entry.id ? entry : e)) : [...prev, entry];
    });
    setModalState(null);
  }

  function deleteEntry(id) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function goToMonth(delta) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
    setSelectedDay(null);
  }

  const dayOccurrences = selectedDay
    ? occurrencesThisViewMonth.filter((o) => o.day === selectedDay)
    : [];

  const sortedAllEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const da = nextDueDate(a, today);
      const db = nextDueDate(b, today);
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return da - db;
    });
  }, [entries]);

  const loadingScreen = (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: COLORS.paper, color: COLORS.inkSoft, fontFamily: "'Inter', sans-serif" }}
    >
      Уншиж байна...
    </div>
  );

  if (!authReady) return loadingScreen;

  if (!user) return <AuthScreen />;

  if (view === "premium") {
    return <PremiumGate user={user} trialEnd={trialEnd} premiumUntil={premiumUntil || 0} status={premiumLabel} onPaid={() => getPremium().then((r) => setPremiumUntil(r.until))} onBack={() => setView("debts")} />;
  }

  if ((view === "plan" || view === "loans" || view === "savings") && !isAdmin) {
    if (premiumUntil === null) return loadingScreen;
    if (!hasPremium) return <PremiumGate user={user} trialEnd={trialEnd} premiumUntil={premiumUntil} onPaid={() => getPremium().then((r) => setPremiumUntil(r.until))} onBack={() => setView("debts")} />;
  }

  if (view === "plan") {
    return <PlanSection entries={entries} onBack={() => setView("loans")} />;
  }

  if (view === "loans") {
    return (
      <LoansSection
        entries={entries}
        onBack={() => setView("debts")}
        onOpenPlan={() => setView("plan")}
        onUpdateEntry={(id, patch) => setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)))}
      />
    );
  }

  if (view === "admin" && isAdmin) {
    return <AdminPanel onBack={() => setView("debts")} />;
  }

  if (view === "savings") {
    if (!savingsUnlocked) {
      if (savingsPin === undefined) return loadingScreen;
      if (savingsPin === null) {
        return (
          <PinLock
            title="Хадгаламж"
            subtitle="Хадгаламжид зориулсан 4 оронтой код үүсгэнэ үү"
            onCreate={createSavingsPin}
          />
        );
      }
      return (
        <PinLock
          pin={savingsPin}
          title="Хадгаламж"
          subtitle="Хадгаламжийн кодоо оруулна уу"
          onUnlock={() => setSavingsUnlocked(true)}
        />
      );
    }
    return <SavingsSection onBack={() => setView("debts")} />;
  }

  if (!loaded) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: COLORS.paper, color: COLORS.inkSoft, fontFamily: "'Inter', sans-serif" }}
      >
        Уншиж байна...
      </div>
    );
  }

  return (
    <div style={{ background: COLORS.paper, minHeight: "100vh", fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@500;600&display=swap');
        * { box-sizing: border-box; }
        button:focus-visible, input:focus-visible, textarea:focus-visible {
          outline: 2px solid ${COLORS.ochre};
          outline-offset: 1px;
        }
      `}</style>

      <div className="max-w-5xl mx-auto px-4 py-6 md:py-10 pb-24">
        <header className="mb-6 flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div>
            <p
              className="text-xs uppercase mb-1"
              style={{ fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.08em", color: COLORS.inkSoft }}
            >
              Санхүүгийн дэвтэр
            </p>
            <h1
              className="text-2xl md:text-3xl font-semibold"
              style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
            >
              Зээл, төлбөрийн хуанли
            </h1>
          </div>
          <div className="flex items-center gap-2 md:mt-1 flex-wrap">
            <button
              onClick={openUpdates}
              aria-label="Шинэчлэлтүүд"
              className="rounded-full p-2 md:p-2 px-3 relative flex items-center gap-1.5"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
            >
              <Bell size={16} /><span className="text-xs md:hidden">Шинэ</span>
              {seenUpdate !== null && seenUpdate < LATEST_UPDATE_ID && (
                <span
                  className="absolute -top-0.5 -right-0.5 rounded-full text-[10px] leading-none flex items-center justify-center"
                  style={{ background: COLORS.wine, color: COLORS.cream, minWidth: 16, height: 16, padding: "0 4px" }}
                >
                  {UPDATES.filter((u) => u.id > seenUpdate).length}
                </span>
              )}
            </button>
            <button
              onClick={() => setView("loans")}
              aria-label="Зээлүүд"
              className="rounded-full p-2 px-3 md:px-2 flex items-center gap-1.5"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
            >
              <Landmark size={16} /><span className="text-xs md:hidden">Зээл</span>
            </button>
            <button
              onClick={() => setView("savings")}
              aria-label="Хадгаламж"
              className="rounded-full p-2 px-3 md:px-2 flex items-center gap-1.5"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
            >
              <PiggyBank size={16} /><span className="text-xs md:hidden">Хадгаламж</span>
            </button>
            <button
              onClick={() => setShowSettings(true)}
              aria-label="Тохиргоо"
              className="rounded-full p-2 px-3 md:px-2 flex items-center gap-1.5"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.inkSoft }}
            >
              <Settings size={16} /><span className="text-xs md:hidden">Тохиргоо</span>
            </button>
          </div>
        </header>
        {!isAdmin && premiumUntil !== null && (
          <button
            onClick={() => setView("premium")}
            className="w-full text-left text-xs rounded-xl px-3 py-2 mb-3"
            style={{ background: hasPremium ? COLORS.forestSoft : COLORS.wineSoft, color: hasPremium ? COLORS.forest : COLORS.wine, border: `1px solid ${COLORS.line}` }}
          >
            ⭐ {premiumLabel}{hasPremium ? " · Авах / сунгах →" : " — Зээл, Төлөвлөгөө, Хадгаламж түгжигдсэн · Авах →"}
          </button>
        )}

        {pastGroups.length > 0 && (
          <button
            onClick={() => setCatchUp(Object.fromEntries(pastGroups.map((g) => [g.entry.id, true])))}
            className="w-full text-left text-xs rounded-xl px-3 py-2 mb-3"
            style={{ background: COLORS.ochreSoft || COLORS.cream, color: COLORS.ink, border: `1px solid ${COLORS.ochre}` }}
          >
            ✅ {pastGroups.reduce((a, g) => a + g.keys.length, 0)} өнгөрсөн төлбөр тэмдэглэгдээгүй байна · Автоматаар татагдсан бол нэг дор «төлсөн» болгох →
          </button>
        )}

        {!user.emailVerified && (
          <div
            className="rounded-xl px-3 py-2 mb-4 text-xs flex flex-wrap items-center gap-x-3 gap-y-1"
            style={{ background: COLORS.ochreSoft, color: COLORS.ochre }}
          >
            <span>Имэйлээ баталгаажуулна уу — ирсэн имэйл доторх холбоос дээр дарна.</span>
            <button onClick={handleResendVerification} className="underline">Дахин илгээх</button>
            <button onClick={handleRefreshUser} className="underline">Баталгаажууллаа</button>
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <h2
            className="text-sm font-medium"
            style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
          >
            {viewYear} оны {viewMonth + 1}-р сарын төлбөрүүд
          </h2>
          <div className="flex items-center gap-1">
            <button
              onClick={() => goToMonth(-1)}
              aria-label="Өмнөх сар"
              className="p-1 rounded-full"
              style={{ color: COLORS.inkSoft }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => goToMonth(1)}
              aria-label="Дараах сар"
              className="p-1 rounded-full"
              style={{ color: COLORS.inkSoft }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <StatCard
            label="Би төлөх"
            amount={fmtAmount(oweTotalThisMonth)}
            tone="wine"
            icon={<ArrowUpCircle size={18} />}
          />
          <StatCard
            label="Надад төлөгдөх"
            amount={fmtAmount(receivableTotalThisMonth)}
            tone="forest"
            icon={<ArrowDownCircle size={18} />}
          />
          <StatCard
            label="Хугацаа хэтэрсэн (өнөөдрөөс)"
            amount={overdueOccurrences.length > 0 ? fmtAmount(overdueTotal) : "Байхгүй"}
            tone="ochre"
            icon={<AlertTriangle size={18} />}
          />
        </div>

        {saveError && (
          <p className="text-xs mb-4" style={{ color: COLORS.wine }}>
            Хадгалахад алдаа гарлаа. Сүлжээгээ шалгаад дахин оролдоорой.
          </p>
        )}

        <div className="flex flex-col md:flex-row gap-6">
          {/* Calendar column */}
          <div className="flex-1 min-w-0">
            <div
              className="rounded-2xl p-4"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
            >
              <div className="flex items-center justify-between mb-1">
                <button
                  onClick={() => goToMonth(-1)}
                  aria-label="Өмнөх сар"
                  className="p-1.5 rounded-full"
                  style={{ color: COLORS.inkSoft }}
                >
                  <ChevronLeft size={18} />
                </button>
                <h2
                  className="text-base font-semibold"
                  style={{ fontFamily: "'Space Grotesk', sans-serif", color: COLORS.ink }}
                >
                  {viewYear} оны {viewMonth + 1}-р сар
                </h2>
                <button
                  onClick={() => goToMonth(1)}
                  aria-label="Дараах сар"
                  className="p-1.5 rounded-full"
                  style={{ color: COLORS.inkSoft }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>

              <MonthRing year={viewYear} month={viewMonth} occurrences={occurrencesThisViewMonth} />

              <div className="grid grid-cols-7 gap-1 mt-2 text-center">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="text-xs py-1" style={{ color: COLORS.inkSoft }}>
                    {w}
                  </div>
                ))}
                {Array.from({ length: firstDayWeekday }).map((_, i) => (
                  <div key={"blank" + i} />
                ))}
                {Array.from({ length: numDaysView }).map((_, i) => {
                  const day = i + 1;
                  const dayOcc = occurrencesThisViewMonth.filter((o) => o.day === day);
                  const isToday =
                    viewYear === today.getFullYear() &&
                    viewMonth === today.getMonth() &&
                    day === today.getDate();
                  const isSelected = selectedDay === day;
                  const hasOwe = dayOcc.some((o) => o.entry.type === "owe" && !o.isPaid);
                  const hasReceivable = dayOcc.some((o) => o.entry.type === "receivable" && !o.isPaid);
                  return (
                    <button
                      key={day}
                      onClick={() => setSelectedDay(isSelected ? null : day)}
                      className="rounded-lg py-1.5 flex flex-col items-center gap-0.5 relative"
                      style={{
                        background: isSelected ? COLORS.paperDeep : "transparent",
                        border: isToday ? `1.5px solid ${COLORS.ochre}` : "1px solid transparent",
                      }}
                    >
                      <span className="text-xs" style={{ color: COLORS.ink }}>
                        {day}
                      </span>
                      <span className="flex gap-0.5 h-1.5">
                        {hasOwe && (
                          <span
                            className="block rounded-full"
                            style={{ width: 5, height: 5, background: COLORS.wine }}
                          />
                        )}
                        {hasReceivable && (
                          <span
                            className="block rounded-full"
                            style={{ width: 5, height: 5, background: COLORS.forest }}
                          />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Day column + all-entries button */}
          <div className="md:w-80 shrink-0">
{selectedDay && (
              <div
                className="rounded-2xl p-4"
                style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium" style={{ color: COLORS.ink }}>
                    {viewMonth + 1}-р сарын {selectedDay}-ны төлбөрүүд
                  </h3>
                  <button
                    onClick={() =>
                      setModalState({
                        initial: null,
                        defaultDate: `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                          selectedDay
                        ).padStart(2, "0")}`,
                      })
                    }
                    className="text-xs flex items-center gap-1 rounded-full px-2.5 py-1"
                    style={{ background: COLORS.paper, color: COLORS.inkSoft, border: `1px solid ${COLORS.line}` }}
                  >
                    <Plus size={13} /> Нэмэх
                  </button>
                </div>
                {dayOccurrences.length === 0 ? (
                  <p className="text-xs" style={{ color: COLORS.inkSoft }}>
                    Энэ өдөр төлбөр бүртгэгдээгүй байна.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {dayOccurrences.map((o) => (
                      <li
                        key={o.entry.id}
                        className="flex items-center gap-2 rounded-lg p-2"
                        style={{ background: COLORS.paper }}
                      >
                        <button
                          onClick={() => togglePaid(o)}
                          aria-label="Төлсөн эсэхийг тэмдэглэх"
                          className="rounded-full p-1 shrink-0"
                          style={{
                            background: o.isPaid ? COLORS.forest : "transparent",
                            border: `1.5px solid ${o.isPaid ? COLORS.forest : COLORS.line}`,
                          }}
                        >
                          <Check size={12} color={o.isPaid ? COLORS.cream : "transparent"} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-sm truncate"
                            style={{
                              color: COLORS.ink,
                              textDecoration: o.isPaid ? "line-through" : "none",
                            }}
                          >
                            {o.entry.name}
                          </p>
                          <p
                            className="text-xs"
                            style={{
                              fontFamily: "'IBM Plex Mono', monospace",
                              color: o.entry.type === "owe" ? COLORS.wine : COLORS.forest,
                            }}
                          >
                            {fmtAmount(o.entry.amount)} {scheduleLabel(o.entry) && `· ${scheduleLabel(o.entry)}`}
                            {loanSummary(o.entry) && ` · үлдсэн ${fmtAmount(loanSummary(o.entry).remaining)}`}
                          </p>
                        </div>
                        <button
                          onClick={() => setModalState({ initial: o.entry, defaultDate: null })}
                          aria-label="Засах"
                          style={{ color: COLORS.inkSoft }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => deleteEntry(o.entry.id)}
                          aria-label="Устгах"
                          style={{ color: COLORS.inkSoft }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {!selectedDay && (
              <div className="rounded-2xl p-4 text-sm text-center" style={{ background: COLORS.cream, border: `1px dashed ${COLORS.line}`, color: COLORS.inkSoft }}>
                Календарь дээрх өдөр дээр дарж тухайн өдрийн төлбөрийг харна уу.
              </div>
            )}
            <button
              onClick={() => setShowAll(true)}
              className="w-full mt-3 rounded-xl py-2.5 text-sm"
              style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}`, color: COLORS.ink }}
            >
              Бүх бүртгэл ({sortedAllEntries.length})
            </button>
          </div>

          {showAll && (
          <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center p-0 md:p-6" style={{ background: "rgba(42,38,32,0.5)" }} onClick={() => setShowAll(false)}>
          <div className="w-full md:max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-4" style={{ background: COLORS.paper }} onClick={(ev) => ev.stopPropagation()}>
            <button onClick={() => setShowAll(false)} className="text-xs mb-2" style={{ color: COLORS.inkSoft }}>✕ Хаах</button>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium" style={{ color: COLORS.ink }}>
                Бүх бүртгэл
              </h3>
              <button
                onClick={() => setModalState({ initial: null, defaultDate: null })}
                className="text-xs flex items-center gap-1 rounded-full px-2.5 py-1"
                style={{ background: COLORS.ink, color: COLORS.cream }}
              >
                <Plus size={13} /> Нэмэх
              </button>
            </div>

            {sortedAllEntries.length === 0 ? (
              <div
                className="rounded-2xl p-6 flex flex-col items-center text-center gap-2"
                style={{ background: COLORS.cream, border: `1px dashed ${COLORS.line}` }}
              >
                <Inbox size={22} color={COLORS.inkSoft} />
                <p className="text-sm" style={{ color: COLORS.inkSoft }}>
                  Одоогоор бүртгэл байхгүй байна. Эхний зээл, төлбөрөө нэмээрэй.
                </p>
              </div>
            ) : (
              <ul className="space-y-2 max-h-[420px] md:max-h-[640px] overflow-y-auto pr-1">
                {sortedAllEntries.map((e) => {
                  const nd = nextDueDate(e, today);
                  const isOverdue = nd && nd < new Date(today.getFullYear(), today.getMonth(), today.getDate());
                  return (
                    <li
                      key={e.id}
                      className="rounded-xl p-3"
                      style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}
                    >
                      <div className="flex items-start gap-2">
                        <div className="mt-0.5 shrink-0">
                          {e.type === "owe" ? (
                            <ArrowUpCircle size={16} color={COLORS.wine} />
                          ) : (
                            <ArrowDownCircle size={16} color={COLORS.forest} />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate" style={{ color: COLORS.ink }}>
                            {e.name}
                          </p>
                          <p
                            className="text-xs"
                            style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.inkSoft }}
                          >
                            {fmtAmount(e.amount)}
                            {e.isRecurring ? ` · ${scheduleLabel(e)}` : ""}
                            {getScheduleType(e) === "weekly" || getScheduleType(e) === "daily" ? ` · ${scheduleLabel(e)}` : ""}
                            {scheduleLabel(e) && getScheduleType(e) === "custom" ? ` · ${scheduleLabel(e)}` : ""}
                          </p>
                          {loanSummary(e) && (
                            <p className="text-xs" style={{ fontFamily: "'IBM Plex Mono', monospace", color: COLORS.inkSoft }}>
                              Нийт {fmtAmount(loanSummary(e).total)} · Төлсөн {fmtAmount(loanSummary(e).paid)} ·{" "}
                              <b style={{ color: COLORS.ink }}>Үлдсэн {fmtAmount(loanSummary(e).remaining)}</b>
                            </p>
                          )}
                          {nd && (
                            <p
                              className="text-xs mt-0.5"
                              style={{ color: isOverdue ? COLORS.wine : COLORS.inkSoft }}
                            >
                              {isOverdue ? "Хэтэрсэн: " : "Дараагийн: "}
                              {nd.toLocaleDateString("sv-SE")}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col gap-1.5 items-center shrink-0">
                          <button onClick={() => setModalState({ initial: e, defaultDate: null })} style={{ color: COLORS.inkSoft }}>
                            <Pencil size={13} />
                          </button>
                          <button onClick={() => deleteEntry(e.id)} style={{ color: COLORS.inkSoft }}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          </div>
          )}
        </div>
      </div>

      <button
        onClick={() => setModalState({ initial: null, defaultDate: null })}
        className="fixed bottom-5 right-5 rounded-full p-4 shadow-lg md:hidden"
        style={{ background: COLORS.ink, color: COLORS.cream }}
        aria-label="Шинэ бүртгэл нэмэх"
      >
        <Plus size={20} />
      </button>

      {catchUp && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" style={{ background: "rgba(38,32,24,0.45)" }} onClick={() => setCatchUp(null)}>
          <div className="w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-4 max-h-[90vh] overflow-y-auto" style={{ background: COLORS.paper }} onClick={(e) => e.stopPropagation()}>
            <h2 className="font-semibold mb-1">Өнгөрсөн төлбөрүүдийг тэмдэглэх</h2>
            <p className="text-xs mb-3" style={{ color: COLORS.inkSoft }}>Сүүлийн 3 сарын, өнөөдрөөс өмнөх төлөөгүй төлбөрүүд. Автоматаар татагддаг зүйлээ сонгоод «Төлсөн» болго.</p>
            <div className="space-y-2 mb-3">
              {pastGroups.map((g) => (
                <label key={g.entry.id} className="flex items-center gap-3 rounded-xl p-3 cursor-pointer" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>
                  <input type="checkbox" checked={!!catchUp[g.entry.id]} onChange={(e) => setCatchUp({ ...catchUp, [g.entry.id]: e.target.checked })} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium truncate">{g.entry.name}</span>
                    <span className="block text-xs" style={{ color: COLORS.inkSoft }}>{g.keys.length} удаагийн төлбөр</span>
                  </span>
                  <span className="text-sm" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>{fmtAmount(g.total)}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setCatchUp(null)} className="flex-1 rounded-lg py-2.5 text-sm" style={{ background: COLORS.cream, border: `1px solid ${COLORS.line}` }}>Болих</button>
              <button onClick={applyCatchUp} disabled={!Object.values(catchUp).some(Boolean)} className="flex-1 rounded-lg py-2.5 text-sm font-medium" style={{ background: COLORS.forest, color: COLORS.cream, opacity: Object.values(catchUp).some(Boolean) ? 1 : 0.5 }}>Төлсөн гэж тэмдэглэх</button>
            </div>
          </div>
        </div>
      )}

      {modalState && (
        <EntryModal
          initial={modalState.initial}
          defaultDate={modalState.defaultDate}
          onSave={saveEntry}
          onClose={() => setModalState(null)}
        />
      )}

      {showUpdates && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" style={{ background: "rgba(38,32,24,0.45)" }} onClick={closeUpdates}>
          <div className="w-full md:max-w-md max-h-[85vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-4" style={{ background: COLORS.paper }} onClick={(ev) => ev.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">Шинэчлэлтүүд</h2>
              <button onClick={closeUpdates} aria-label="Хаах" style={{ color: COLORS.inkSoft }}><X size={18} /></button>
            </div>
            <div className="space-y-3">
              {UPDATES.map((u) => {
                const isNew = seenUpdate !== null && u.id > seenUpdate;
                return (
                  <div key={u.id} className="rounded-xl p-3" style={{ background: COLORS.cream, border: `1px solid ${isNew ? COLORS.wine : COLORS.line}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{u.title}</p>
                      {isNew && <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: COLORS.wine, color: COLORS.cream }}>Шинэ</span>}
                    </div>
                    <p className="text-xs mt-1" style={{ color: COLORS.ink }}>{u.text}</p>
                    <p className="text-[11px] mt-1.5" style={{ color: COLORS.inkSoft }}>{u.date}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <SettingsModal
          user={user}
          premiumLabel={premiumLabel}
          onOpenPremium={() => { setShowSettings(false); setView("premium"); }}
          isAdmin={isAdmin}
          onOpenAdmin={() => { setShowSettings(false); setView("admin"); }}
          onClose={() => setShowSettings(false)}
          entryCount={entries.length}
          onMigrateLegacy={handleMigrateLegacy}
          onResendVerification={handleResendVerification}
          onResetSavingsPin={resetSavingsPin}
          onSignOut={() => {
            setShowSettings(false);
            signOutUser();
          }}
        />
      )}
    </div>
  );
}
