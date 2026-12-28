/*
  The service log: what was done, when, and at what odometer reading, plus a
  "due next" reminder that you type in yourself. The guide never suggests an
  interval: look it up in the workshop manual and type it in.

  No screen code and no storage here, so it can be tested on its own.

  An entry:
    id          "log:<time>"
    date        "2026-12-28"
    odo         odometer reading when the work was done (a number, or null)
    title       what was done, in a few words
    jobId       the guided job it belongs to, or ''
    details     anything else worth knowing
    parts       parts and fluids used
    dueOdo      odometer reading at which it is due again (or null)
    dueDate     date by which it is due again, "2027-06-30" (or '')
    dueNote     what is due, if not simply the same work again
    dueClosed   true once the reminder has been dealt with
    closes      the id of the entry whose reminder this work answered (optional)
    createdAt, updatedAt
*/

export const DAY = 86400000;
export const SOON_DAYS = 30;
export const SOON_DISTANCE = 1000;

export function isDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/* Today as "2026-12-28", in the phone's own time zone. */
export function today(now = Date.now()) {
  const d = new Date(now);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function showDate(text) {
  if (!isDate(text)) return 'no date';
  const [y, m, d] = text.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}

/* Whole days from one date to another. Negative when "to" is earlier. */
export function daysBetweenDates(from, to) {
  const ms = (text) => { const [y, m, d] = text.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((ms(to) - ms(from)) / DAY);
}

/* "12,345" for a reading. */
export function showDistance(value) {
  if (!Number.isFinite(value)) return '';
  return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/* Reads a typed reading such as "123,456" or "123 456". Returns a number, null for empty, or NaN for nonsense. */
export function parseDistance(text) {
  const clean = String(text ?? '').replace(/[\s,]/g, '');
  if (!clean) return null;
  if (!/^\d+(\.\d+)?$/.test(clean)) return NaN;
  return Number(clean);
}

export function emptyEntry(now = Date.now()) {
  return {
    id: 'log:' + now, date: today(now), odo: null, title: '', jobId: '', details: '', parts: '',
    dueOdo: null, dueDate: '', dueNote: '', dueClosed: false, createdAt: null, updatedAt: null
  };
}

/* What is wrong with an entry, in plain words. An empty list means it can be saved. */
export function entryProblems(entry) {
  const problems = [];
  if (!String(entry.title || '').trim()) problems.push('Say what was done.');
  if (!isDate(entry.date)) problems.push('Choose the date the work was done.');
  if (Number.isNaN(entry.odo) || (entry.odo !== null && entry.odo < 0)) problems.push('The odometer reading must be a number.');
  if (Number.isNaN(entry.dueOdo) || (entry.dueOdo !== null && entry.dueOdo < 0)) problems.push('"Due at" must be an odometer reading.');
  if (entry.dueDate && !isDate(entry.dueDate)) problems.push('"Due by" must be a date.');
  if (Number.isFinite(entry.odo) && Number.isFinite(entry.dueOdo) && entry.dueOdo <= entry.odo) {
    problems.push('"Due at" must be a higher reading than the reading when the work was done.');
  }
  if (isDate(entry.date) && isDate(entry.dueDate) && daysBetweenDates(entry.date, entry.dueDate) <= 0) {
    problems.push('"Due by" must be later than the date of the work.');
  }
  return problems;
}

/* Newest first: by date, then by when it was typed in. */
export function sortEntries(entries) {
  return [...entries].sort((a, b) =>
    String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0));
}

/* The highest reading the log knows of: the one you set, or the highest in any entry. */
export function latestReading(entries, odometer) {
  let best = odometer && Number.isFinite(odometer.value) ? odometer.value : null;
  for (const entry of entries) {
    if (Number.isFinite(entry.odo) && (best === null || entry.odo > best)) best = entry.odo;
  }
  return best;
}

export function hasReminder(entry) {
  return !entry.dueClosed && (Number.isFinite(entry.dueOdo) || isDate(entry.dueDate));
}

/*
  Every open reminder, most urgent first. Each row:
    entry, what, level ('overdue', 'soon' or 'later'), detail (plain words)
  "reading" is the odometer now (or null if it is not known). "unit" is 'km' or 'miles'.
*/
export function dueList(entries, reading, todayText = today(), unit = '') {
  const far = (value) => showDistance(value) + (unit ? ' ' + unit : '');
  const rows = [];
  for (const entry of entries) {
    if (!hasReminder(entry)) continue;
    const parts = [];
    let level = 'later';
    let urgency = Infinity; // smaller is more urgent; days and distance are put on one rough scale
    const raise = (to) => { if (to === 'overdue' || (to === 'soon' && level === 'later')) level = to; };

    if (Number.isFinite(entry.dueOdo)) {
      if (Number.isFinite(reading)) {
        const left = entry.dueOdo - reading;
        if (left <= 0) { raise('overdue'); parts.push(left === 0 ? `due now, at ${far(entry.dueOdo)}` : `overdue by ${far(-left)} (was due at ${far(entry.dueOdo)})`); }
        else { if (left <= SOON_DISTANCE) raise('soon'); parts.push(`due at ${far(entry.dueOdo)}, ${far(left)} to go`); }
        urgency = Math.min(urgency, left / (SOON_DISTANCE / SOON_DAYS));
      } else {
        parts.push(`due at ${far(entry.dueOdo)} (set the odometer reading to see how far that is)`);
      }
    }
    if (isDate(entry.dueDate)) {
      const days = daysBetweenDates(todayText, entry.dueDate);
      if (days < 0) { raise('overdue'); parts.push(`overdue by ${-days} ${days === -1 ? 'day' : 'days'} (was due ${showDate(entry.dueDate)})`); }
      else if (days === 0) { raise('overdue'); parts.push('due today'); }
      else { if (days <= SOON_DAYS) raise('soon'); parts.push(`due by ${showDate(entry.dueDate)}, ${days} ${days === 1 ? 'day' : 'days'} to go`); }
      urgency = Math.min(urgency, days);
    }
    rows.push({ entry, what: String(entry.dueNote || '').trim() || entry.title, level, detail: parts.join('; '), urgency });
  }
  const order = { overdue: 0, soon: 1, later: 2 };
  return rows.sort((a, b) => order[a.level] - order[b.level] || a.urgency - b.urgency || String(a.entry.date).localeCompare(String(b.entry.date)));
}

/* Logging a job again closes the older reminders for the same job. Returns the entries that changed. */
export function closeOlderReminders(entries, saved) {
  const changed = [];
  for (const entry of entries) {
    if (entry.id === saved.id || !hasReminder(entry)) continue;
    const sameJob = saved.jobId && entry.jobId === saved.jobId;
    const sameSource = saved.closes && saved.closes === entry.id;
    if ((sameJob || sameSource) && String(entry.date || '') <= String(saved.date || '')) {
      entry.dueClosed = true;
      changed.push(entry);
    }
  }
  return changed;
}
