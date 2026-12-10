// MediCare Campus: the router (Home, Student view, Medical Staff Dashboard), every screen's rendering,
// the forms, the toasts, the EN/TH switch and the judges' demo button. Data lives in js/store.js.

import { store, SLOTS, ymd, workday } from './store.js';
import { STR, SYM, VALUES_TH } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ================================================================ language
const LANG_KEY = 'medicare-campus.lang';
let lang = 'en';
try { lang = localStorage.getItem(LANG_KEY) === 'th' ? 'th' : 'en'; } catch { /* no storage */ }
const domEN = {};

function captureEN() {
  $$('[data-i18n]').forEach((el) => { const k = el.dataset.i18n; if (!(k in domEN)) domEN[k] = el.textContent; });
  $$('[data-i18n-html]').forEach((el) => { const k = el.dataset.i18nHtml; if (!(k in domEN)) domEN[k] = el.innerHTML; });
  $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((pair) => {
    const [attr, k] = pair.split(':'); if (!(k in domEN)) domEN[k] = el.getAttribute(attr) || '';
  }));
  domEN['title.home'] = document.title;
}

export function t(k, vars) {
  let s = (lang === 'th' && STR.th[k] != null) ? STR.th[k] : (STR.en[k] ?? domEN[k] ?? k);
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, v) => (vars[v] ?? ''));
  return s;
}
/** a value staff can edit: shown translated only while it still holds the sample wording */
const tv = (v) => (lang === 'th' && VALUES_TH[v]) ? VALUES_TH[v] : v;
const locale = () => (lang === 'th' ? 'th-TH' : 'en-GB');

function applyLang() {
  const root = document.documentElement;
  root.lang = lang;
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((pair) => {
    const [attr, k] = pair.split(':'); el.setAttribute(attr, t(k));
  }));
  const btn = $('[data-lang-toggle]');
  if (btn) {
    btn.innerHTML = lang === 'th' ? '<span lang="en">EN</span>' : '<span lang="th">ไทย</span>';
    btn.setAttribute('aria-label', lang === 'th' ? 'เปลี่ยนเป็นภาษาอังกฤษ (Switch to English)' : 'Switch to Thai (เปลี่ยนเป็นภาษาไทย)');
  }
}

// ================================================================ dates and small formats
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayYmd = () => ymd(new Date());
function dayLabel(s, relative = true) {
  if (relative) {
    if (s === todayYmd()) return t('d.today');
    const tm = new Date(); tm.setDate(tm.getDate() + 1);
    if (s === ymd(tm)) return t('d.tomorrow');
  }
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).format(parseYmd(s));
}
const hm = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return t('ago.now');
  if (m < 60) return t('ago.min', { n: m });
  if (m < 60 * 12) return t('ago.h', { n: Math.floor(m / 60) });
  return dayLabel(ymd(new Date(iso)));
}
const shortName = (n) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] || ''; };
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const telHref = (p) => `tel:${String(p).replace(/[^\d+]/g, '')}`;
const isPastAppt = (a) => a.date < todayYmd();

const apptStatus = (s) => t(`st.${s}`);
const reqStatusStudent = (s) => t(`rs.${s}`);
const reqStatusStaff = (s) => t(`rss.${s}`);
const urgLabel = (u) => t(`urg.${u}`);
const reasonLabel = (r) => t(`reason.${r}`);
const locLabel = (l) => (l === 'Other' ? t('loc.other') : l);
const badge = (cls, text) => `<span class="badge badge--${esc(cls)}">${esc(text)}</span>`;

// ================================================================ toasts
const X_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
function toast(html, kind = '', action = null) {
  const box = $('[data-toasts]'); if (!box) return;
  while (box.children.length >= 3) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast${kind ? ` toast--${kind}` : ''}`;
  el.innerHTML = `<span class="toast__dot" aria-hidden="true"></span><div>${html}${action ? ` <button type="button" class="text-link toast__act">${esc(action.label)}</button>` : ''}</div><button type="button" class="toast__close" aria-label="${esc(t('common.close'))}">${X_ICON}</button>`;
  const leave = () => {
    if (!el.isConnected) return;
    if (reduced()) { el.remove(); return; }
    el.classList.add('is-leaving'); setTimeout(() => el.remove(), 180);
  };
  el.querySelector('.toast__close').addEventListener('click', leave);
  if (action) el.querySelector('.toast__act').addEventListener('click', () => { action.run(); leave(); });
  box.append(el);
  setTimeout(leave, kind === 'urgent' ? 9000 : 6500);
}

// ================================================================ router
const TABS = { student: ['overview', 'book', 'help', 'symptoms', 'profile'], staff: ['queues', 'clinic', 'messages'] };
function parse(search) {
  const q = new URLSearchParams(search);
  let view = q.get('view');
  if (!(view in TABS)) return { view: 'home', tab: null };
  let tab = q.get('tab');
  if (!TABS[view].includes(tab)) tab = TABS[view][0];
  return { view, tab };
}
const hrefOf = (r) => (r.view === 'home' ? `index.html${r.anchor ? `#${r.anchor}` : ''}` : `index.html?view=${r.view}&tab=${r.tab}`);
let route = parse(location.search);
let lastView = null;

function go(next, { push = true } = {}) {
  const view = next.view in TABS ? next.view : 'home';
  const tab = view === 'home' ? null : (TABS[view].includes(next.tab) ? next.tab : TABS[view][0]);
  const changedView = view !== route.view;
  route = { view, tab };
  if (push) history.pushState(null, '', hrefOf({ view, tab, anchor: next.anchor }));
  render();
  if (next.anchor) { requestAnimationFrame(() => document.getElementById(next.anchor)?.scrollIntoView()); return; }
  window.scrollTo(0, 0);
  if (view !== 'home') {
    const h = $(`.app-view[data-view="${view}"] .panel-view:not([hidden]) .app-h1, .app-view[data-view="${view}"] [data-when="out"]:not([hidden]) .app-h1`);
    if (h && (changedView || next.focus)) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
}

// ================================================================ render: everything, on every change (the data is small)
function render() {
  const { view, tab } = route;
  const home = view === 'home';
  $('#top').hidden = !home;
  $('footer.closing').hidden = !home;
  $('#app').hidden = home;
  $$('.app-view').forEach((v) => { v.hidden = v.dataset.view !== view; });
  $$('.view-switch .nav__link').forEach((a) => (a.dataset.route === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('.skip-link')?.setAttribute('href', home ? '#top' : '#app');
  document.title = home ? t('title.home') : t(`title.${view}`);
  if (!home) {
    const root = $(`.app-view[data-view="${view}"]`);
    $$('.panel-view', root).forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    $$('.side-tab', root).forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  }
  renderLanding();
  renderStudent();
  renderStaff();
  if (home && lastView && lastView !== 'home') requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  lastView = view;
}

// ================================================================ the public page's live parts (clinic info, next slot, preview)
function renderLanding() {
  const c = store.state.clinic;
  $$('[data-clinic-announcement]').forEach((el) => { el.textContent = tv(c.announcement); el.hidden = !c.announcement; });
  $$('[data-clinic-weekday]').forEach((el) => { el.textContent = tv(c.weekday); });
  $$('[data-clinic-saturday]').forEach((el) => { el.textContent = tv(c.saturday); });
  $$('[data-clinic-sunday]').forEach((el) => { el.textContent = tv(c.sunday); });
  $$('[data-clinic-state]').forEach((el) => { el.dataset.state = c.status; });
  $$('[data-clinic-state-text]').forEach((el) => { el.textContent = t(c.status === 'open' ? 'clinic.open' : 'clinic.closed'); });
  $$('[data-clinic-phone]').forEach((el) => { el.textContent = c.phone; });
  $$('[data-clinic-phone-link]').forEach((el) => { el.href = telHref(c.phone); });
  $$('[data-clinic-email]').forEach((el) => { el.textContent = c.email; });
  $$('[data-clinic-email-link]').forEach((el) => { el.href = `mailto:${c.email}`; });

  const next = store.nextFreeSlot();
  $$('[data-next-time]').forEach((el) => { el.textContent = next ? `${dayLabel(next.date)}, ${next.time}` : t('d.full'); });

  const kp = $('[data-preview-kpis]');
  if (kp) kp.innerHTML = kpiHtml();
  const rq = $('[data-preview-requests]');
  if (rq) {
    const list = store.queue().filter((r) => r.status !== 'resolved').slice(0, 3);
    rq.innerHTML = list.length ? list.map((r) => `<li class="qrow${r.urgency === 'urgent' ? ' qrow--urgent' : ''}">${badge(r.urgency, urgLabel(r.urgency))}<span class="qrow__main"><b>${esc(locLabel(r.location))}</b> ${esc(r.problem)}</span>${badge(r.status, reqStatusStaff(r.status))}</li>`).join('')
      : `<li class="qrow"><span class="qrow__main muted">${esc(t('empty.reqs'))}</span></li>`;
  }
  const ap = $('[data-preview-appts]');
  if (ap) {
    const list = store.state.appointments.filter((a) => a.status === 'pending' && !isPastAppt(a)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 3);
    ap.innerHTML = list.length ? list.map((a) => `<li class="qrow"><span class="qrow__time">${esc(a.time)}</span><span class="qrow__main"><b>${esc(reasonLabel(a.reason))}</b> ${esc(shortName(store.student(a.studentId)?.name))} · ${esc(dayLabel(a.date))}</span>${badge('pending', apptStatus('pending'))}</li>`).join('')
      : `<li class="qrow"><span class="qrow__main muted">${esc(t('empty.appts'))}</span></li>`;
  }
}

function kpiHtml() {
  const s = store.state;
  const pending = s.appointments.filter((a) => a.status === 'pending' && !isPastAppt(a));
  const pendingToday = pending.filter((a) => a.date === todayYmd()).length;
  const active = s.requests.filter((r) => r.status !== 'resolved');
  const urgent = active.filter((r) => r.urgency === 'urgent').length;
  const open = s.clinic.status === 'open';
  return `
    <div class="kpi"><span class="kpi__label">${esc(t('kpi.pending'))}</span><span class="kpi__value">${pending.length}</span><span class="kpi__sub">${esc(t('kpi.pendingSub', { n: pendingToday }))}</span></div>
    <div class="kpi${urgent ? ' kpi--alert' : ''}"><span class="kpi__label">${esc(t('kpi.active'))}</span><span class="kpi__value">${active.length}</span><span class="kpi__sub">${esc(urgent ? t('kpi.urgentSub', { n: urgent }) : t('kpi.noneUrgent'))}</span></div>
    <div class="kpi ${open ? 'kpi--open' : 'kpi--closed'}"><span class="kpi__label">${esc(t('kpi.clinic'))}</span><span class="kpi__value">${esc(t(open ? 'status.open' : 'status.closed'))}</span><span class="kpi__sub">${esc(t('kpi.updated', { time: `${dayLabel(ymd(new Date(s.clinic.updatedAt)))}, ${hm(s.clinic.updatedAt)}` }))}</span></div>`;
}

// ================================================================ Student view
const book = { date: null, time: null };
let prefill = { book: null, help: null };

function renderStudent() {
  const me = store.me();
  const view = $('.app-view[data-view="student"]');
  $('[data-when="out"]', view).hidden = !!me;
  $('[data-when="in"]', view).hidden = !me;
  if (!me) return;
  $$('[data-me-name]').forEach((el) => { el.textContent = me.name; });
  $$('[data-me-id]').forEach((el) => { el.textContent = me.id; });
  $$('[data-me-initials]').forEach((el) => { el.textContent = initials(me.name); });
  $$('[data-me-greeting]').forEach((el) => { el.textContent = t('ov.hello', { name: me.name.split(' ')[0] }); });
  renderOverview(me);
  renderBooking();
  renderMyAppointments();
  renderMyRequests();
  renderSymptoms();
  renderHistory();
  fillProfile(me);
  applyPrefill();
}

function renderOverview(me) {
  const c = store.state.clinic;
  const banner = $('[data-banner]');
  banner.dataset.state = c.status;
  banner.innerHTML = `<span class="state-dot" aria-hidden="true"></span><span>${t(c.status === 'open' ? 'banner.open' : 'banner.closed', { hours: esc(tv(c.weekday)) })}${c.announcement ? ` ${esc(tv(c.announcement))}` : ''}</span>`;

  const upcoming = store.myAppointments().filter((a) => !isPastAppt(a) && (a.status === 'pending' || a.status === 'approved'))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const n = upcoming[0];
  $('[data-ov-next]').innerHTML = n
    ? `<p class="ov-big">${esc(dayLabel(n.date))}, ${esc(n.time)}</p><p class="ov-line">${esc(reasonLabel(n.reason))}</p><p>${badge(n.status, apptStatus(n.status))}</p>
       <p class="ov-actions"><a class="text-link" href="index.html?view=student&amp;tab=book" data-route="student" data-tab="book">${esc(t('ov.manage'))}</a></p>`
    : `<p class="empty">${esc(t('ov.noNext'))}</p><p><a class="btn btn--primary btn--sm" href="index.html?view=student&amp;tab=book" data-route="student" data-tab="book">${esc(t('btn.bookVisit'))}</a></p>`;

  const r = store.myRequests()[0];
  $('[data-ov-request]').innerHTML = r
    ? `<p class="ov-big">${esc(locLabel(r.location))}</p><p class="ov-line">${esc(r.problem)}</p><p>${badge(r.urgency, urgLabel(r.urgency))} ${badge(r.status, reqStatusStudent(r.status))}</p>
       <p class="ov-actions"><a class="text-link" href="index.html?view=student&amp;tab=help" data-route="student" data-tab="help">${esc(t('ov.track'))}</a></p>`
    : `<p class="empty">${esc(t('ov.noReq'))}</p><p><a class="btn btn--secondary btn--sm" href="index.html?view=student&amp;tab=help" data-route="student" data-tab="help">${esc(t('btn.requestHelp'))}</a></p>`;

  const ns = t('ov.notSet');
  $('[data-ov-profile]').innerHTML = `<dl class="ov-dl">
      <dt>${esc(t('f.blood'))}</dt><dd>${esc(me.blood || ns)}</dd>
      <dt>${esc(t('f.allergies'))}</dt><dd>${esc(me.allergies || t('ov.none'))}</dd>
      <dt>${esc(t('ov.emergency'))}</dt><dd>${esc(me.emergencyName || ns)}${me.emergencyPhone ? `, ${esc(me.emergencyPhone)}` : ''}</dd></dl>
    <p class="ov-actions"><a class="text-link" href="index.html?view=student&amp;tab=profile" data-route="student" data-tab="profile">${esc(t('btn.editProfile'))}</a></p>`;
}

// ---------------------------------------------------------------- Module B: booking
const slotPast = (date, time) => {
  if (date !== todayYmd()) return false;
  const [h, m] = time.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  return d.getTime() < Date.now() + 20 * 60000;
};
const closedOn = (date) => date === todayYmd() && store.state.clinic.status === 'closed';
function freeSlots(date) {
  if (closedOn(date)) return [];
  const taken = store.takenSlots(date);
  return SLOTS.filter((s) => !taken.has(s) && !slotPast(date, s));
}

function renderBooking() {
  const strip = $('[data-datestrip]'); const slotsBox = $('[data-slots]');
  if (!strip) return;
  const days = Array.from({ length: 10 }, (_, i) => ymd(workday(i)));
  if (!book.date || !days.includes(book.date)) book.date = days.find((d) => freeSlots(d).length) || days[0];
  const fmt = (o) => new Intl.DateTimeFormat(locale(), o);
  strip.innerHTML = days.map((d) => {
    const free = freeSlots(d).length; const dt = parseYmd(d); const on = d === book.date;
    const rel = d === todayYmd() ? t('d.today') : fmt({ weekday: 'short' }).format(dt);
    return `<button type="button" class="day" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-day="${d}" aria-label="${esc(fmt({ weekday: 'long', day: 'numeric', month: 'long' }).format(dt))}, ${esc(free ? t('d.free', { n: free }) : t('d.full'))}">
      <span class="day__wd">${esc(rel)}</span><span class="day__num">${dt.getDate()}</span><span class="day__mo">${esc(fmt({ month: 'short' }).format(dt))}</span><span class="day__free${free ? '' : ' is-none'}">${esc(free ? t('d.free', { n: free }) : t('d.full'))}</span></button>`;
  }).join('');

  const free = freeSlots(book.date);
  if (book.time && !free.includes(book.time)) book.time = null;
  const enabled = SLOTS.filter((s) => free.includes(s));
  const focusSlot = book.time || enabled[0];
  const group = (label, list) => `<p class="slots__group" aria-hidden="true">${esc(label)}</p>` + list.map((s) => {
    const ok = free.includes(s);
    return `<button type="button" class="slot" role="radio" aria-checked="${s === book.time}" tabindex="${s === focusSlot ? 0 : -1}" data-slot="${s}"${ok ? '' : ' disabled'}>${s}</button>`;
  }).join('');
  slotsBox.innerHTML = enabled.length
    ? group(t('slots.am'), SLOTS.filter((s) => s < '12:00')) + group(t('slots.pm'), SLOTS.filter((s) => s >= '12:00'))
    : `<p class="empty">${esc(closedOn(book.date) ? t('bk.closedToday') : t('bk.dayFull'))}</p>`;

  const sum = $('[data-book-summary]');
  sum.innerHTML = book.time ? t('bk.summary', { day: esc(dayLabel(book.date)), time: book.time }) : esc(t('bk.none'));
}

function renderMyAppointments() {
  const box = $('[data-my-appts]'); if (!box) return;
  const list = store.myAppointments().filter((a) => !isPastAppt(a) && (a.status === 'pending' || a.status === 'approved'))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  box.innerHTML = list.length ? `<table class="tbl"><thead><tr><th scope="col">${esc(t('th.date'))}</th><th scope="col">${esc(t('th.time'))}</th><th scope="col">${esc(t('th.reason'))}</th><th scope="col">${esc(t('th.status'))}</th><th scope="col"><span class="sr-only">${esc(t('th.actions'))}</span></th></tr></thead><tbody>${
    list.map((a) => `<tr><td data-label="${esc(t('th.date'))}" class="num">${esc(dayLabel(a.date))}</td><td data-label="${esc(t('th.time'))}" class="num">${esc(a.time)}</td>
      <td data-label="${esc(t('th.reason'))}">${esc(reasonLabel(a.reason))}${a.note ? `<br><span class="muted">${esc(a.note)}</span>` : ''}</td>
      <td data-label="${esc(t('th.status'))}">${badge(a.status, apptStatus(a.status))}</td>
      <td class="cell-actions"><button type="button" class="btn btn--secondary" data-cancel="${a.id}">${esc(t('btn.cancel'))}</button></td></tr>`).join('')
  }</tbody></table>` : `<p class="empty">${esc(t('empty.myAppts'))}</p>`;
}

function renderHistory() {
  const box = $('[data-history]'); if (!box) return;
  const list = store.myAppointments();
  box.innerHTML = list.length ? `<table class="tbl"><thead><tr><th scope="col">${esc(t('th.date'))}</th><th scope="col">${esc(t('th.time'))}</th><th scope="col">${esc(t('th.reason'))}</th><th scope="col">${esc(t('th.status'))}</th></tr></thead><tbody>${
    list.map((a) => `<tr><td data-label="${esc(t('th.date'))}" class="num">${esc(dayLabel(a.date, false))}</td><td data-label="${esc(t('th.time'))}" class="num">${esc(a.time)}</td>
      <td data-label="${esc(t('th.reason'))}">${esc(reasonLabel(a.reason))}${a.note ? `<br><span class="muted">${esc(a.note)}</span>` : ''}</td>
      <td data-label="${esc(t('th.status'))}">${badge(a.status, apptStatus(a.status))}</td></tr>`).join('')
  }</tbody></table>` : `<p class="empty">${esc(t('empty.history'))}</p>`;
}

// ---------------------------------------------------------------- Module C: help requests and the tracker
function trackerHtml(r) {
  const at = (s) => r.updates.find((u) => u.status === s)?.at;
  const steps = [['submitted', 'tr.submitted'], ['in_progress', 'tr.dispatched'], ['resolved', 'tr.resolved']];
  const reached = { submitted: 0, in_progress: 1, resolved: 2 }[r.status];
  return `<ol class="tracker" aria-label="${esc(t('tr.label'))}">${steps.map(([s, k], i) => {
    const time = at(s);
    const cls = i <= reached ? (i === reached && i < 2 ? 'is-done is-now' : 'is-done') : '';
    return `<li class="${cls}"${i === reached ? ' aria-current="step"' : ''}><b>${esc(t(k))}</b><span>${time ? esc(hm(time)) : '&nbsp;'}</span></li>`;
  }).join('')}</ol>`;
}

function renderMyRequests() {
  const box = $('[data-my-requests]'); if (!box) return;
  const list = store.myRequests();
  box.innerHTML = list.length ? `<div class="reqs">${list.map((r) => {
    const note = [...r.updates].reverse().find((u) => u.note)?.note;
    return `<article class="req"><div class="req__head">${badge(r.urgency, urgLabel(r.urgency))}<span class="req__where">${esc(locLabel(r.location))}${r.detail ? `, ${esc(r.detail)}` : ''}</span><span class="muted">${esc(ago(r.createdAt))}</span></div>
      <p class="req__problem">${esc(r.problem)}</p>${trackerHtml(r)}${note ? `<p class="req__note">${esc(t('req.note', { x: note }))}</p>` : ''}</article>`;
  }).join('')}</div>` : `<p class="empty">${esc(t('empty.myReqs'))}</p>`;
}

// ---------------------------------------------------------------- Module D: symptom check
function symData() { return SYM[lang] || SYM.en; }

function renderSymptoms() {
  const form = $('form[data-form="symptoms"]'); if (!form) return;
  const v = Object.fromEntries(new FormData(form));
  const data = symData();
  const wrap = $('[data-flags-wrap]'); const flags = $('[data-flags]'); const out = $('[data-sym-result]');
  const sym = v.symptom && data[v.symptom];
  wrap.hidden = !sym;
  if (sym && flags.dataset.for !== `${v.symptom}:${lang}`) {
    const was = new Set($$('input:checked', flags).map((i) => i.value));
    flags.innerHTML = sym.red.map((f, i) => `<label class="flag"><input type="checkbox" name="flag" value="${i}"${was.has(String(i)) && flags.dataset.for?.startsWith(`${v.symptom}:`) ? ' checked' : ''}><span>${esc(f)}</span></label>`).join('');
    flags.dataset.for = `${v.symptom}:${lang}`;
  }
  if (!sym) { out.innerHTML = `<p class="muted">${esc(t('sy.empty'))}</p>`; return; }
  const red = $$('input:checked', flags).length > 0;
  let level = null;
  if (red) level = 'urgent';
  else if (v.duration && v.severity) {
    level = (v.severity === 'severe' || v.duration === 'long' || (v.severity === 'moderate' && v.duration === 'mid')) ? 'clinic' : 'self';
  }
  const list = (items, cls = '') => `<ul${cls ? ` class="${cls}"` : ''}>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const lvl = level ? `<div class="sym-level sym-level--${level}"><b>${esc(t(`lvl.${level}`))}</b><span>${esc(t(`lvl.${level}Line`))}</span></div>` : `<p class="muted">${esc(t('sy.answerMore'))}</p>`;
  let cta = '';
  if (level === 'urgent') cta = `<div class="btn-row"><a class="btn btn--primary" href="index.html?view=student&amp;tab=help" data-route="student" data-tab="help" data-prefill-help="${esc(v.symptom)}">${esc(t('btn.urgentHelp'))}</a><a class="btn btn--secondary" href="tel:1669">${esc(t('btn.call1669'))}</a></div>`;
  else if (level === 'clinic') cta = `<div class="btn-row"><a class="btn btn--primary" href="index.html?view=student&amp;tab=book" data-route="student" data-tab="book" data-prefill-book="${esc(v.symptom)}">${esc(t('cta.book'))}</a></div>`;
  else if (level === 'self') cta = `<p><a class="text-link" href="index.html?view=student&amp;tab=book" data-route="student" data-tab="book" data-prefill-book="${esc(v.symptom)}">${esc(t('sy.bookAnyway'))}</a></p>`;
  out.innerHTML = `${lvl}<div><h3>${esc(t('sy.infoH'))}</h3><p class="t-small">${esc(sym.info)}</p></div>
    <div><h3>${esc(t('sy.stepsH'))}</h3>${list(sym.steps)}</div>
    <div class="red"><h3>${esc(t('sy.redH'))}</h3>${list(sym.red)}</div>${cta}`;
}

const SYM_REASON = { headache: 'other', fever: 'flu', cough: 'flu', stomach: 'stomach' };
function applyPrefill() {
  if (route.view !== 'student') return;
  if (route.tab === 'book' && prefill.book) {
    const f = $('form[data-form="book"]');
    f.elements.reason.value = SYM_REASON[prefill.book] || 'other';
    f.elements.note.value = t('prefill.bookNote', { sym: t(`sym.${prefill.book}`) });
    prefill.book = null;
  }
  if (route.tab === 'help' && prefill.help) {
    const f = $('form[data-form="help"]');
    f.elements.problem.value = t('prefill.helpProblem', { sym: t(`sym.${prefill.help}`) });
    const u = f.querySelector('input[name="urgency"][value="urgent"]'); if (u) u.checked = true;
    prefill.help = null;
  }
}

// ---------------------------------------------------------------- Module A: profile
const PROFILE_FIELDS = ['name', 'id', 'faculty', 'phone', 'emergencyName', 'emergencyPhone', 'blood', 'allergies', 'conditions'];
function fillProfile(me, force = false) {
  const f = $('form[data-form="profile"]'); if (!f) return;
  if (!force && (f.dataset.dirty === '1' || f.dataset.for === me.id)) return;
  PROFILE_FIELDS.forEach((k) => { if (f.elements[k]) f.elements[k].value = me[k] || ''; });
  f.dataset.for = me.id; f.dataset.dirty = '';
}

// ================================================================ Medical Staff Dashboard
let reqFilter = 'active';
let apptFilter = 'pending';
let flashId = null;

function renderStaff() {
  const s = store.state;
  const date = $('[data-staff-date]');
  if (date) date.textContent = new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const kp = $('[data-kpis]'); if (kp) kp.innerHTML = kpiHtml();

  const active = s.requests.filter((r) => r.status !== 'resolved');
  const urgentActive = active.some((r) => r.urgency === 'urgent');
  const cnt = $('[data-count-active]');
  if (cnt) { cnt.textContent = active.length || ''; cnt.classList.toggle('is-urgent', urgentActive); }
  const unread = s.messages.filter((m) => !m.read).length;
  const cm = $('[data-count-msg]'); if (cm) cm.textContent = unread || '';

  $$('[data-req-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.reqFilter === reqFilter)));
  $$('[data-appt-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.apptFilter === apptFilter)));
  renderReqQueue();
  renderApptQueue();
  fillClinic();
  renderMessages();
}

function allergyLine(st) { return st?.allergies ? `<span class="allergy">${esc(t('req.allergy', { x: st.allergies }))}</span>` : ''; }

function renderReqQueue() {
  const box = $('[data-req-queue]'); if (!box) return;
  let list = store.queue();
  if (reqFilter === 'active') list = list.filter((r) => r.status !== 'resolved');
  if (reqFilter === 'resolved') list = list.filter((r) => r.status === 'resolved');
  const opts = (r) => ['submitted', 'in_progress', 'resolved'].map((s) => `<option value="${s}"${s === r.status ? ' selected' : ''}>${esc(reqStatusStaff(s))}</option>`).join('');
  box.innerHTML = list.length ? `<table class="tbl"><thead><tr><th scope="col">${esc(t('th.urgency'))}</th><th scope="col">${esc(t('th.problem'))}</th><th scope="col">${esc(t('th.where'))}</th><th scope="col">${esc(t('th.sent'))}</th><th scope="col">${esc(t('th.status'))}</th></tr></thead><tbody>${
    list.map((r) => {
      const st = store.student(r.studentId);
      const cls = [r.urgency === 'urgent' && r.status !== 'resolved' ? 'is-urgent' : '', r.id === flashId ? 'is-flash' : ''].filter(Boolean).join(' ');
      return `<tr${cls ? ` class="${cls}"` : ''} data-row="${r.id}">
        <td data-label="${esc(t('th.urgency'))}">${badge(r.urgency, urgLabel(r.urgency))}</td>
        <td data-label="${esc(t('th.student'))}" class="cell-main cell-problem"><b>${esc(st?.name || r.studentId)}</b><span>${esc(r.problem)}</span>${allergyLine(st)}</td>
        <td data-label="${esc(t('th.where'))}"><b>${esc(locLabel(r.location))}</b>${r.detail ? `<br><span class="muted">${esc(r.detail)}</span>` : ''}</td>
        <td data-label="${esc(t('th.sent'))}" class="num">${esc(hm(r.createdAt))}<br><span class="muted">${esc(ago(r.createdAt))}</span></td>
        <td data-label="${esc(t('th.status'))}"><label class="sr-only" for="st-${r.id}">${esc(t('th.status'))}: ${esc(st?.name || '')}</label><select class="status-select" id="st-${r.id}" data-req-status="${r.id}" data-v="${r.status}">${opts(r)}</select></td></tr>`;
    }).join('')
  }</tbody></table>` : `<p class="empty">${esc(t('empty.reqs'))}</p>`;
}

function renderApptQueue() {
  const box = $('[data-appt-queue]'); if (!box) return;
  let list = [...store.state.appointments];
  if (apptFilter === 'pending') list = list.filter((a) => a.status === 'pending' && !isPastAppt(a));
  if (apptFilter === 'upcoming') list = list.filter((a) => !isPastAppt(a) && (a.status === 'pending' || a.status === 'approved'));
  list.sort((a, b) => (apptFilter === 'all' ? (b.date + b.time).localeCompare(a.date + a.time) : (a.date + a.time).localeCompare(b.date + b.time)));
  box.innerHTML = list.length ? `<table class="tbl"><thead><tr><th scope="col">${esc(t('th.when'))}</th><th scope="col">${esc(t('th.student'))}</th><th scope="col">${esc(t('th.reason'))}</th><th scope="col">${esc(t('th.status'))}</th><th scope="col"><span class="sr-only">${esc(t('th.actions'))}</span></th></tr></thead><tbody>${
    list.map((a) => {
      const st = store.student(a.studentId);
      const acts = a.status === 'pending' && !isPastAppt(a)
        ? `<button type="button" class="btn btn--primary" data-decide="approved" data-id="${a.id}">${esc(t('btn.approve'))}</button><button type="button" class="btn btn--secondary" data-decide="rejected" data-id="${a.id}">${esc(t('btn.reject'))}</button>` : '';
      return `<tr><td data-label="${esc(t('th.when'))}" class="num"><b>${esc(dayLabel(a.date))}</b><br>${esc(a.time)}</td>
        <td data-label="${esc(t('th.student'))}" class="cell-main"><b>${esc(st?.name || a.studentId)}</b><span>${esc(a.studentId)}</span>${allergyLine(st)}</td>
        <td data-label="${esc(t('th.reason'))}">${esc(reasonLabel(a.reason))}${a.note ? `<br><span class="muted">${esc(a.note)}</span>` : ''}</td>
        <td data-label="${esc(t('th.status'))}">${badge(a.status, apptStatus(a.status))}</td>
        <td class="cell-actions">${acts}</td></tr>`;
    }).join('')
  }</tbody></table>` : `<p class="empty">${esc(t('empty.appts'))}</p>`;
}

function fillClinic(force = false) {
  const f = $('form[data-form="clinic"]'); if (!f) return;
  if (!force && (f.dataset.dirty === '1' || f.contains(document.activeElement))) return;
  const c = store.state.clinic;
  f.querySelectorAll('input[name="status"]').forEach((i) => { i.checked = i.value === c.status; });
  ['weekday', 'saturday', 'sunday', 'phone', 'email', 'announcement'].forEach((k) => { f.elements[k].value = c[k] || ''; });
  f.dataset.dirty = '';
}

let readTimer = 0;
function renderMessages() {
  const box = $('[data-messages]'); if (!box) return;
  const list = store.state.messages;
  box.innerHTML = list.length ? `<div class="msgs">${list.map((m) => `<article class="msg${m.read ? '' : ' is-new'}"><div class="msg__head"><b>${esc(m.name)}</b><a class="text-link" href="mailto:${esc(m.email)}">${esc(m.email)}</a><span class="muted">${esc(dayLabel(ymd(new Date(m.at))))}, ${esc(hm(m.at))}</span></div><p>${esc(m.message)}</p></article>`).join('')}</div>`
    : `<p class="empty">${esc(t('empty.msgs'))}</p>`;
  if (route.view === 'staff' && route.tab === 'messages' && list.some((m) => !m.read)) {
    clearTimeout(readTimer); readTimer = setTimeout(() => store.markMessagesRead(), 2500);
  }
}

// ================================================================ forms: checks with the reason under each field
function setErr(el, ok) {
  const id = (el.getAttribute('aria-describedby') || '').split(/\s+/).find((x) => document.getElementById(x)?.classList.contains('field__error'));
  const err = id && document.getElementById(id);
  if (ok) { el.removeAttribute('aria-invalid'); if (err) err.hidden = true; } else { el.setAttribute('aria-invalid', 'true'); if (err) err.hidden = false; }
  return ok;
}
const RULES = {
  id: (v) => /^\d{10}$/.test(v.trim()),
  password: (v) => v.length >= 6,
  name: (v) => v.trim().length >= 2,
  faculty: (v) => v.trim().length >= 2,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  message: (v) => v.trim().length >= 10,
  problem: (v) => v.trim().length >= 10,
  reason: (v) => !!v,
  location: (v) => !!v,
};
function check(form, names) {
  let first = null;
  names.forEach((n) => { const el = form.elements[n]; if (!el) return; const ok = setErr(el, RULES[n](el.value)); if (!ok && !first) first = el; });
  return first;
}
function liveRecheck(form, names) {
  names.forEach((n) => {
    const el = form.elements[n]; if (!el) return;
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { if (el.getAttribute('aria-invalid') === 'true') setErr(el, RULES[n](el.value)); });
  });
}
function say(form, text, kind) {
  const m = $('[data-form-msg]', form); if (!m) return;
  m.textContent = text || ''; m.classList.toggle('is-ok', kind === 'ok'); m.classList.toggle('is-err', kind === 'err');
}

function wireForms() {
  // ---- sign in and register (the dialog)
  const dlg = $('#auth-modal');
  const fIn = $('form[data-form="signin"]'); const fReg = $('form[data-form="register"]');
  liveRecheck(fIn, ['id', 'password']); liveRecheck(fReg, ['name', 'id', 'faculty', 'password']);
  fIn.addEventListener('submit', async (e) => {
    e.preventDefault(); say(fIn, '');
    const bad = check(fIn, ['id', 'password']); if (bad) { bad.focus(); return; }
    const ok = await store.signIn(fIn.elements.id.value.trim(), fIn.elements.password.value);
    if (!ok) { say(fIn, t('msg.badLogin'), 'err'); fIn.elements.password.select(); return; }
    fIn.reset(); dlg.close();
    toast(esc(t('toast.signedIn', { name: store.me().name })));
    go({ view: 'student', tab: route.view === 'student' ? route.tab : 'overview', focus: true });
  });
  fReg.addEventListener('submit', async (e) => {
    e.preventDefault(); say(fReg, '');
    const bad = check(fReg, ['name', 'id', 'faculty', 'password']); if (bad) { bad.focus(); return; }
    const v = Object.fromEntries(new FormData(fReg));
    const res = await store.register({ id: v.id.trim(), name: v.name.trim(), faculty: v.faculty.trim(), password: v.password });
    if (res === 'exists') { say(fReg, t('msg.exists'), 'err'); return; }
    fReg.reset(); dlg.close();
    toast(esc(t('toast.registered')));
    go({ view: 'student', tab: 'profile', focus: true });
  });

  // ---- Module B: book
  const fBook = $('form[data-form="book"]');
  liveRecheck(fBook, ['reason']);
  fBook.addEventListener('submit', (e) => {
    e.preventDefault();
    const slotErr = $('[data-slot-err]');
    const reasonBad = !setErr(fBook.elements.reason, RULES.reason(fBook.elements.reason.value));
    slotErr.hidden = !!book.time;
    if (!book.time) { ($('.slot[tabindex="0"]') || $('.day[aria-checked="true"]'))?.focus(); return; }
    if (reasonBad) { fBook.elements.reason.focus(); return; }
    const a = store.book({ date: book.date, time: book.time, reason: fBook.elements.reason.value, note: fBook.elements.note.value.trim() });
    if (!a) { toast(esc(t('toast.taken')), 'warn'); book.time = null; renderBooking(); return; }
    toast(t('toast.booked', { day: esc(dayLabel(a.date)), time: a.time }));
    book.time = null; fBook.reset(); render();
  });
  const strip = $('[data-datestrip]'); const slots = $('[data-slots]');
  strip.addEventListener('click', (e) => {
    const b = e.target.closest('.day'); if (!b) return;
    book.date = b.dataset.day; renderBooking(); $('.day[aria-checked="true"]')?.focus();
  });
  slots.addEventListener('click', (e) => {
    const b = e.target.closest('.slot'); if (!b || b.disabled) return;
    book.time = b.dataset.slot; $('[data-slot-err]').hidden = true; renderBooking(); $(`.slot[data-slot="${book.time}"]`)?.focus();
  });
  const arrows = (box, sel, pick) => box.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    const items = $$(sel, box).filter((x) => !x.disabled); const i = items.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); pick(items[(i + d + items.length) % items.length]);
  });
  arrows(strip, '.day', (b) => { book.date = b.dataset.day; renderBooking(); $('.day[aria-checked="true"]')?.focus(); });
  arrows(slots, '.slot', (b) => { book.time = b.dataset.slot; renderBooking(); $(`.slot[data-slot="${book.time}"]`)?.focus(); });

  // ---- Module C: help
  const fHelp = $('form[data-form="help"]');
  liveRecheck(fHelp, ['problem', 'location']);
  fHelp.addEventListener('change', (e) => { if (e.target.name === 'urgency') $('[data-urg-err]').hidden = true; });
  fHelp.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = check(fHelp, ['problem']);
    const urg = fHelp.querySelector('input[name="urgency"]:checked');
    $('[data-urg-err]').hidden = !!urg;
    const badLoc = check(fHelp, ['location']);
    const first = bad || (!urg && fHelp.querySelector('input[name="urgency"]')) || badLoc;
    if (first) { first.focus(); return; }
    const r = store.requestHelp({ problem: fHelp.elements.problem.value.trim(), urgency: urg.value, location: fHelp.elements.location.value, detail: fHelp.elements.detail.value.trim() });
    toast(t(r.urgency === 'urgent' ? 'toast.helpUrgent' : 'toast.helpSent', { loc: esc(locLabel(r.location)) }), r.urgency === 'urgent' ? 'urgent' : '');
    fHelp.reset();
  });

  // ---- Module D: symptoms (answers as they are picked)
  $('form[data-form="symptoms"]').addEventListener('change', renderSymptoms);
  $('form[data-form="symptoms"]').addEventListener('submit', (e) => e.preventDefault());

  // ---- Module A: profile
  const fProf = $('form[data-form="profile"]');
  liveRecheck(fProf, ['name']);
  fProf.addEventListener('input', () => { fProf.dataset.dirty = '1'; });
  fProf.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = check(fProf, ['name']); if (bad) { bad.focus(); return; }
    const v = Object.fromEntries(new FormData(fProf));
    delete v.id;
    Object.keys(v).forEach((k) => { v[k] = String(v[k]).trim(); });
    fProf.dataset.dirty = '';
    store.updateProfile(v);
    toast(esc(t('toast.profile')));
  });

  // ---- Module G: clinic info
  const fClinic = $('form[data-form="clinic"]');
  fClinic.addEventListener('input', () => { fClinic.dataset.dirty = '1'; });
  fClinic.addEventListener('change', () => { fClinic.dataset.dirty = '1'; });
  fClinic.elements.email.addEventListener('input', () => { const el = fClinic.elements.email; if (el.getAttribute('aria-invalid') === 'true') setErr(el, !el.value.trim() || RULES.email(el.value)); });
  fClinic.addEventListener('submit', (e) => {
    e.preventDefault();
    const el = fClinic.elements.email;
    if (!setErr(el, !el.value.trim() || RULES.email(el.value))) { el.focus(); return; }
    const v = Object.fromEntries(new FormData(fClinic));
    Object.keys(v).forEach((k) => { v[k] = String(v[k]).trim(); });
    fClinic.dataset.dirty = '';
    store.saveClinic(v);
    toast(esc(t('toast.clinic')));
  });

  // ---- the team's contact form (the public page)
  const fContact = $('form[data-form="contact"]');
  liveRecheck(fContact, ['name', 'email', 'message']);
  fContact.addEventListener('submit', (e) => {
    e.preventDefault(); say(fContact, '');
    const bad = check(fContact, ['name', 'email', 'message']); if (bad) { bad.focus(); return; }
    const v = Object.fromEntries(new FormData(fContact));
    const m = store.addMessage({ name: v.name.trim(), email: v.email.trim(), message: v.message.trim() });
    fContact.reset();
    say(fContact, t('msg.sent'), 'ok');
    toast(t('toast.msg', { name: esc(m.name.split(' ')[0]) }));
  });
}

// ================================================================ clicks: routes, the demo, the dialog, the queues
function wireClicks() {
  const dlg = $('#auth-modal');
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a, button'); if (!el) return;

    if (el.matches('a[data-route]') && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && e.button === 0) {
      e.preventDefault();
      if (el.dataset.prefillBook) prefill.book = el.dataset.prefillBook;
      if (el.dataset.prefillHelp) prefill.help = el.dataset.prefillHelp;
      go({ view: el.dataset.route, tab: el.dataset.tab, anchor: el.dataset.anchor, focus: true });
      return;
    }
    if (el.matches('[data-lang-toggle]')) {
      lang = lang === 'en' ? 'th' : 'en';
      try { localStorage.setItem(LANG_KEY, lang); } catch { /* no storage */ }
      $('[data-flags]').dataset.for = '';
      applyLang(); render();
      return;
    }
    if (el.matches('[data-load-demo]')) {
      flashId = store.loadUrgentDemo();
      reqFilter = 'active'; apptFilter = 'pending';
      $$('form.app-form').forEach((f) => { f.dataset.dirty = ''; f.dataset.for = ''; });
      go({ view: 'staff', tab: 'queues' });
      const row = $(`[data-row="${flashId}"]`);
      if (row) row.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      toast(t('toast.demo'), 'urgent');
      const id = flashId; setTimeout(() => { if (flashId === id) { flashId = null; } }, 6000);
      return;
    }
    if (el.matches('[data-reset-demo]')) {
      flashId = null; store.reset();
      $$('form.app-form').forEach((f) => { f.dataset.dirty = ''; f.dataset.for = ''; });
      fillClinic(true);
      toast(esc(t('toast.reset')));
      return;
    }
    if (el.matches('[data-demo-signin]')) {
      store.signInDemo();
      toast(esc(t('toast.signedIn', { name: store.me().name })));
      go({ view: 'student', tab: route.view === 'student' ? route.tab : 'overview', focus: true }, { push: route.view !== 'student' });
      return;
    }
    if (el.matches('[data-open-auth]')) {
      const tab = $(`[data-auth-tab="${el.dataset.openAuth}"]`); tab?.click();
      dlg.showModal(); $('input', dlg.querySelector('form:not([hidden])'))?.focus();
      return;
    }
    if (el.matches('[data-close-modal]')) { dlg.close(); return; }
    if (el.matches('[data-signout]')) { store.signOut(); toast(esc(t('toast.signedOut'))); go({ view: 'student', tab: 'overview' }); return; }
    if (el.matches('[data-cancel]')) {
      const a = store.state.appointments.find((x) => x.id === el.dataset.cancel); if (!a) return;
      const prev = a.status; store.cancel(a.id);
      toast(esc(t('toast.cancelled', { day: dayLabel(a.date), time: a.time })), '', { label: t('btn.undo'), run: () => { store.decide(a.id, prev, 'student'); toast(esc(t('toast.restored'))); } });
      return;
    }
    if (el.matches('[data-decide]')) {
      const a = store.state.appointments.find((x) => x.id === el.dataset.id); if (!a) return;
      store.decide(a.id, el.dataset.decide);
      const name = store.student(a.studentId)?.name || a.studentId;
      toast(esc(t(el.dataset.decide === 'approved' ? 'toast.approved' : 'toast.rejected', { name, day: dayLabel(a.date), time: a.time })));
      return;
    }
    if (el.matches('[data-req-filter]')) { reqFilter = el.dataset.reqFilter; renderStaff(); return; }
    if (el.matches('[data-appt-filter]')) { apptFilter = el.dataset.apptFilter; renderStaff(); }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-req-status]'); if (!sel) return;
    const r = store.state.requests.find((x) => x.id === sel.dataset.reqStatus); if (!r) return;
    store.setRequestStatus(r.id, sel.value);
    toast(esc(t('toast.reqStatus', { loc: locLabel(r.location), status: reqStatusStaff(sel.value) })));
    $(`[data-req-status="${r.id}"]`)?.focus();
  });
}

// ================================================================ another tab changed the record: say what is new for this view
const snap = () => {
  const s = store.state;
  return { appts: Object.fromEntries(s.appointments.map((a) => [a.id, a.status])), reqs: Object.fromEntries(s.requests.map((r) => [r.id, r.status])), msgs: s.messages.length };
};
let last = snap();
function notifySync(prev) {
  const s = store.state; const out = [];
  if (route.view === 'staff') {
    s.requests.filter((r) => !(r.id in prev.reqs)).forEach((r) => out.push([t('toast.newReq', { urgency: esc(urgLabel(r.urgency).toLowerCase()), loc: esc(locLabel(r.location)) }), r.urgency === 'urgent' ? 'urgent' : '']));
    s.appointments.filter((a) => !(a.id in prev.appts) && a.status === 'pending').forEach((a) => out.push([esc(t('toast.newAppt', { name: store.student(a.studentId)?.name || a.studentId, day: dayLabel(a.date), time: a.time })), '']));
    if (s.messages.length > prev.msgs) out.push([esc(t('toast.newMsg')), '']);
  }
  if (route.view === 'student') {
    const me = s.session.studentId;
    s.appointments.filter((a) => a.studentId === me && prev.appts[a.id] && prev.appts[a.id] !== a.status && a.status !== 'cancelled')
      .forEach((a) => out.push([esc(t('toast.myAppt', { day: dayLabel(a.date), time: a.time, status: apptStatus(a.status).toLowerCase() })), a.status === 'rejected' ? 'warn' : '']));
    s.requests.filter((r) => r.studentId === me && prev.reqs[r.id] && prev.reqs[r.id] !== r.status)
      .forEach((r) => out.push([esc(t('toast.myReq', { loc: locLabel(r.location), status: reqStatusStudent(r.status) })), '']));
  }
  out.slice(0, 2).forEach(([html, kind]) => toast(html, kind));
}

store.subscribe((change) => {
  const prev = last; last = snap();
  if (change.type === 'sync') notifySync(prev);
  if (change.type === 'reset' || change.type === 'demo' || (change.type === 'sync')) {
    const me = store.me(); if (me) fillProfile(me, change.type !== 'sync');
  }
  if (change.type === 'session') { const f = $('form[data-form="profile"]'); if (f) { f.dataset.for = ''; f.dataset.dirty = ''; } }
  render();
});

// ================================================================ start
captureEN();
if (lang !== 'en') applyLang();
wireForms();
wireClicks();
window.addEventListener('popstate', () => { route = parse(location.search); render(); });
render();
// the relative times and today's slots move on with the clock
// (never while a control in a form, a slot list or a queue has the focus: a redraw would drop it)
setInterval(() => { if (!document.hidden && !document.activeElement?.closest('form, .tbl, .datestrip, .slots, dialog')) render(); }, 60000);
