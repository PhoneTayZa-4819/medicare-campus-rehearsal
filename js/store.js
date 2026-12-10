// MediCare Campus: one shared record in localStorage. The Student view and the Medical Staff Dashboard
// both read and write it, so a booking or a help request shows on the other side at once; a second tab
// follows through the storage event.

const KEY = 'medicare-campus.v1';

export const LOCATIONS = ['Building 2', 'Building C', 'Building D', 'Inter-Lounge', 'Kasem Nakara 12th Floor', 'Other'];
// weekday visits every 30 minutes, lunch 12:00 to 13:00 closed
export const SLOTS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00'];
export const URGENCY_RANK = { urgent: 0, moderate: 1, low: 2 };
export const STATUS_RANK = { submitted: 0, in_progress: 1, resolved: 2 };
export const DEMO_ID = '6610120034';

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

/** the n-th clinic weekday from today (0 = today, or the next weekday when today is a weekend) */
export function workday(n, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  if (n >= 0) {
    while (isWeekend(d)) d.setDate(d.getDate() + 1);
    let left = n;
    while (left > 0) { d.setDate(d.getDate() + 1); if (!isWeekend(d)) left--; }
  } else {
    let left = -n;
    while (left > 0) { d.setDate(d.getDate() - 1); if (!isWeekend(d)) left--; }
  }
  return d;
}

const uid = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const minsAgo = (m, now = Date.now()) => new Date(now - m * 60000).toISOString();

async function hash(text) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`mcc:${text}`));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    let h = 2166136261;
    for (const c of `mcc:${text}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return `f${(h >>> 0).toString(16)}`;
  }
}

// ---------------------------------------------------------------- sample data (KBU, Romklao Campus)
export function seed(now = new Date()) {
  const t = now.getTime();
  const day = (n) => ymd(workday(n, now));
  const yesterday = workday(-1, now);
  const at = (d, hh, mm) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm).toISOString();

  return {
    version: 1,
    session: { studentId: null },
    accounts: [{ id: DEMO_ID, pw: null }], // the demo password is hashed in on first load (ensureDemoPassword)
    clinic: {
      status: 'open',
      weekday: '8:30 to 16:30',
      saturday: 'Closed',
      sunday: 'Closed',
      phone: '02-904-2223',
      email: 'clinic@kbu.example',
      announcement: 'Bring your student card to every visit. In an emergency, call 1669 first.',
      updatedAt: minsAgo(95, t),
    },
    students: [
      { id: DEMO_ID, name: 'Kanokwan Thongdee', faculty: 'Business Administration', phone: '081-555-0142',
        emergencyName: 'Somchai Thongdee (father)', emergencyPhone: '089-555-0178', blood: 'O+',
        allergies: 'Penicillin', conditions: 'Mild asthma, carries a salbutamol inhaler' },
      { id: '6510230112', name: 'Thanakrit Boonmee', faculty: 'Engineering', phone: '082-555-0119',
        emergencyName: 'Malee Boonmee (mother)', emergencyPhone: '086-555-0190', blood: 'B+', allergies: '', conditions: '' },
      { id: '6620110045', name: 'Aye Chan Myae', faculty: 'Liberal Arts, international programme', phone: '094-555-0127',
        emergencyName: 'Daw Khin Myo (aunt, Bangkok)', emergencyPhone: '092-555-0163', blood: 'A+', allergies: 'Shellfish', conditions: '' },
      { id: '6530140078', name: 'Pimchanok Saelee', faculty: 'Communication Arts', phone: '083-555-0135',
        emergencyName: 'Wanida Saelee (sister)', emergencyPhone: '087-555-0151', blood: 'AB+', allergies: '', conditions: '' },
      { id: '6620150019', name: 'Li Wei', faculty: 'Business Administration, international programme', phone: '095-555-0108',
        emergencyName: 'Zhang Min (roommate)', emergencyPhone: '096-555-0144', blood: 'O-', allergies: '', conditions: '' },
      { id: '6540120056', name: 'Siriwat Chaiyaporn', faculty: 'Law', phone: '084-555-0186',
        emergencyName: 'Prasert Chaiyaporn (father)', emergencyPhone: '081-555-0123', blood: 'B-', allergies: 'Ibuprofen', conditions: '' },
    ],
    appointments: [
      { id: 'a1', studentId: DEMO_ID, date: ymd(workday(-8, now)), time: '10:00', reason: 'flu', note: 'Sore throat and fever since Sunday',
        status: 'approved', createdAt: minsAgo(60 * 24 * 12, t), decidedAt: minsAgo(60 * 24 * 12 - 40, t) },
      { id: 'a2', studentId: DEMO_ID, date: ymd(workday(-3, now)), time: '13:30', reason: 'checkup', note: '',
        status: 'cancelled', createdAt: minsAgo(60 * 24 * 6, t), decidedAt: minsAgo(60 * 24 * 5, t) },
      { id: 'a3', studentId: '6510230112', date: day(1), time: '09:00', reason: 'injury', note: 'Right ankle hurts after football on Tuesday',
        status: 'pending', createdAt: minsAgo(140, t) },
      { id: 'a4', studentId: '6530140078', date: day(0), time: '14:00', reason: 'skin', note: 'Itchy rash on both arms since Monday',
        status: 'pending', createdAt: minsAgo(55, t) },
      { id: 'a5', studentId: '6620110045', date: day(0), time: '10:30', reason: 'certificate', note: 'For missing the midterm on Monday',
        status: 'approved', createdAt: minsAgo(60 * 20, t), decidedAt: minsAgo(60 * 19, t) },
      { id: 'a6', studentId: '6620150019', date: day(2), time: '11:00', reason: 'stomach', note: '',
        status: 'pending', createdAt: minsAgo(30, t) },
      { id: 'a7', studentId: '6540120056', date: day(1), time: '15:30', reason: 'mental', note: 'Exam stress, trouble sleeping',
        status: 'approved', createdAt: minsAgo(60 * 26, t), decidedAt: minsAgo(60 * 25, t) },
    ],
    requests: [
      { id: 'r1', studentId: '6540120056', urgency: 'moderate', location: 'Building C', detail: 'Ground floor stairs, near the lifts',
        problem: 'Twisted my ankle on the stairs. I can stand, but it is swelling.', status: 'in_progress', createdAt: minsAgo(25, t),
        updates: [{ status: 'submitted', at: minsAgo(25, t) }, { status: 'in_progress', at: minsAgo(19, t), note: 'Nurse on the way with a cold pack' }] },
      { id: 'r2', studentId: '6620150019', urgency: 'low', location: 'Inter-Lounge', detail: 'Table by the window',
        problem: 'Cut my finger on a paper cutter. The bleeding has stopped, I need a plaster.', status: 'submitted', createdAt: minsAgo(8, t),
        updates: [{ status: 'submitted', at: minsAgo(8, t) }] },
      { id: 'r3', studentId: '6530140078', urgency: 'low', location: 'Building 2', detail: 'Room 2-305',
        problem: 'Bad headache after the exam.', status: 'resolved', createdAt: at(yesterday, 14, 10),
        updates: [{ status: 'submitted', at: at(yesterday, 14, 10) }, { status: 'in_progress', at: at(yesterday, 14, 14) },
          { status: 'resolved', at: at(yesterday, 14, 40), note: 'Water, rest and paracetamol. Student went home.' }] },
      { id: 'r4', studentId: '6620110045', urgency: 'moderate', location: 'Building D', detail: 'Chemistry lab',
        problem: 'Dizzy and sick in the lab, felt like fainting.', status: 'resolved', createdAt: at(yesterday, 10, 5),
        updates: [{ status: 'submitted', at: at(yesterday, 10, 5) }, { status: 'in_progress', at: at(yesterday, 10, 8) },
          { status: 'resolved', at: at(yesterday, 10, 50), note: 'Low blood sugar. Juice and a snack, checked again after 30 minutes.' }] },
    ],
    messages: [],
  };
}

// ---------------------------------------------------------------- the store
const listeners = new Set();
let state = read() || seed();
let demoReady = null;

function read() {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function write() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: the session still works in memory */ }
}
function emit(change) { listeners.forEach((fn) => fn(change)); }
function commit(change) { write(); emit(change); }

async function ensureDemoPassword() {
  const acc = state.accounts.find((a) => a.id === DEMO_ID);
  if (acc && !acc.pw) { acc.pw = await hash('kbu2026'); write(); }
}
demoReady = ensureDemoPassword();
write();

window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  const next = read();
  if (next) { state = next; emit({ type: 'sync' }); }
});

export const store = {
  get state() { return state; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  // ---- lookups
  student(id) { return state.students.find((s) => s.id === id) || null; },
  me() { return state.session.studentId ? this.student(state.session.studentId) : null; },
  myAppointments() {
    const id = state.session.studentId;
    return state.appointments.filter((a) => a.studentId === id)
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  },
  myRequests() {
    const id = state.session.studentId;
    return state.requests.filter((r) => r.studentId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  takenSlots(date) {
    return new Set(state.appointments.filter((a) => a.date === date && (a.status === 'pending' || a.status === 'approved')).map((a) => a.time));
  },
  nextFreeSlot(now = new Date()) {
    for (let i = 0; i < 10; i++) {
      const d = workday(i, now);
      const date = ymd(d);
      const taken = this.takenSlots(date);
      for (const time of SLOTS) {
        if (taken.has(time)) continue;
        const [hh, mm] = time.split(':').map(Number);
        const slotAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm);
        if (slotAt.getTime() < now.getTime() + 20 * 60000) continue;
        if (i === 0 && state.clinic.status === 'closed') break;
        return { date, time, offset: i };
      }
    }
    return null;
  },
  queue() {
    return [...state.requests].sort((a, b) =>
      (STATUS_RANK[a.status] === 2) - (STATUS_RANK[b.status] === 2) ||
      URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency] ||
      STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
      b.createdAt.localeCompare(a.createdAt));
  },

  // ---- session and accounts
  signInDemo() { state.session.studentId = DEMO_ID; commit({ type: 'session' }); },
  async signIn(id, password) {
    await demoReady;
    const acc = state.accounts.find((a) => a.id === id);
    if (!acc || acc.pw !== await hash(password)) return false;
    state.session.studentId = id; commit({ type: 'session' }); return true;
  },
  async register({ id, name, faculty, password }) {
    if (state.accounts.some((a) => a.id === id)) return 'exists';
    state.accounts.push({ id, pw: await hash(password) });
    if (!this.student(id)) state.students.push({ id, name, faculty, phone: '', emergencyName: '', emergencyPhone: '', blood: '', allergies: '', conditions: '' });
    state.session.studentId = id; commit({ type: 'session' }); return 'ok';
  },
  signOut() { state.session.studentId = null; commit({ type: 'session' }); },
  updateProfile(patch) {
    const me = this.me(); if (!me) return;
    Object.assign(me, patch); commit({ type: 'profile' });
  },

  // ---- Module B: bookings
  book({ date, time, reason, note }) {
    if (this.takenSlots(date).has(time)) return null;
    const a = { id: uid('a'), studentId: state.session.studentId, date, time, reason, note: note || '', status: 'pending', createdAt: new Date().toISOString() };
    state.appointments.push(a); commit({ type: 'appointment', id: a.id, by: 'student' }); return a;
  },
  cancel(id) {
    const a = state.appointments.find((x) => x.id === id); if (!a) return;
    a.status = 'cancelled'; a.decidedAt = new Date().toISOString(); commit({ type: 'appointment', id, by: 'student' });
  },
  decide(id, status, by = 'staff') {
    const a = state.appointments.find((x) => x.id === id); if (!a) return;
    a.status = status; a.decidedAt = new Date().toISOString(); commit({ type: 'appointment', id, by });
  },

  // ---- Module C: help requests
  requestHelp({ problem, urgency, location, detail }) {
    const now = new Date().toISOString();
    const r = { id: uid('r'), studentId: state.session.studentId, urgency, location, detail: detail || '', problem, status: 'submitted', createdAt: now, updates: [{ status: 'submitted', at: now }] };
    state.requests.push(r); commit({ type: 'request', id: r.id, by: 'student' }); return r;
  },
  setRequestStatus(id, status) {
    const r = state.requests.find((x) => x.id === id); if (!r || r.status === status) return;
    r.status = status; r.updates.push({ status, at: new Date().toISOString() }); commit({ type: 'request', id, by: 'staff' });
  },

  // ---- Module G: clinic info and messages
  saveClinic(patch) { Object.assign(state.clinic, patch, { updatedAt: new Date().toISOString() }); commit({ type: 'clinic' }); },
  addMessage({ name, email, message }) {
    const m = { id: uid('m'), name, email, message, at: new Date().toISOString(), read: false };
    state.messages.unshift(m); commit({ type: 'message', id: m.id }); return m;
  },
  markMessagesRead() { let n = 0; state.messages.forEach((m) => { if (!m.read) { m.read = true; n++; } }); if (n) commit({ type: 'message' }); },

  // ---- the judges' buttons
  reset() { const keep = state.session.studentId; state = seed(); state.session.studentId = keep === DEMO_ID ? DEMO_ID : null; demoReady = ensureDemoPassword(); commit({ type: 'reset' }); },
  loadUrgentDemo() {
    state = seed();
    state.session.studentId = DEMO_ID;
    const now = new Date();
    const iso = now.toISOString();
    const urgent = { id: uid('r'), studentId: DEMO_ID, urgency: 'urgent', location: 'Kasem Nakara 12th Floor', detail: 'Room 1204, back row',
      problem: 'My friend fainted during class. She is awake now but pale, dizzy and sweating.', status: 'submitted', createdAt: iso,
      updates: [{ status: 'submitted', at: iso }] };
    state.requests.push(urgent);
    const tomorrow = ymd(workday(1, now));
    const free = SLOTS.find((s) => s >= '13:00' && !this.takenSlots(tomorrow).has(s)) || '13:00';
    state.appointments.push({ id: uid('a'), studentId: DEMO_ID, date: tomorrow, time: free, reason: 'flu', note: 'Fever 38.4 °C since last night',
      status: 'pending', createdAt: iso });
    demoReady = ensureDemoPassword();
    commit({ type: 'demo', id: urgent.id });
    return urgent.id;
  },
};
