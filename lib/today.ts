// Dates in the worker's timezone. Uses Intl only (available in browsers and Node).

const IST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const LOCAL = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' });

/** YYYY-MM-DD in India (server side: containers usually run in UTC). */
export function todayIST(d = new Date()): string {
  return IST.format(d);
}

/** YYYY-MM-DD in the browser's own timezone. */
export function todayLocal(d = new Date()): string {
  return LOCAL.format(d);
}
