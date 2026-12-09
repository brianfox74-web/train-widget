// One-line status for the 07:10 Wellington -> Birmingham train.
//
// Modes (set MOCK in Vercel, or use ?mock= in the URL to test):
//   ontime | delayed | cancelled | missing  -> fake data
//   live  -> real data from Rail Data Marketplace
//   raw   -> returns the first part of the raw RDM response (for debugging)
// Add ?short=1 for the compact text used on the widget.
//
// Vercel environment variables needed for live/raw:
//   RDM_KEY  your consumer key (never put it in the code)
//   RDM_URL  the full departures URL for Wellington, copied from the
//            Specification tab with the station set to WLN

const FULL = {
  ontime: '07:10 on time ✅',
  delayed: '07:10 delayed ⚠️',
  cancelled: '07:10 CANCELLED ❌',
  missing: 'No 07:10 listed',
  departed: '07:10 has left 🚆',
  error: 'Status unavailable',
};
const SHORT = {
  ontime: '7:10 ✅',
  delayed: '7:10 ⚠️',
  cancelled: '7:10 ❌',
  missing: '7:10 ?',
  departed: '7:10 🚆',
  error: '7:10 ?',
};

// Case-insensitive field lookup, in case the API uses different casing.
const pick = (obj, ...names) => {
  if (!obj) return undefined;
  const keys = Object.keys(obj);
  for (const n of names) {
    const k = keys.find((x) => x.toLowerCase() === n.toLowerCase());
    if (k !== undefined) return obj[k];
  }
  return undefined;
};

const ukMinutesNow = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour').value);
  const m = Number(parts.find((p) => p.type === 'minute').value);
  return h * 60 + m;
};

async function fetchRaw() {
  const r = await fetch(process.env.RDM_URL, {
    headers: { 'x-apikey': process.env.RDM_KEY, 'Cache-Control': 'no-cache' },
    cache: 'no-store',
  });
  const text = await r.text();
  return { status: r.status, text };
}

async function liveStatus() {
  const { status, text } = await fetchRaw();
  if (status !== 200) return 'error';
  const data = JSON.parse(text);
  const services =
    pick(data, 'trainServices', 'services', 'departures') || [];
  const svc = services.find((s) => pick(s, 'std', 'scheduledTime') === '07:10');

  if (!svc) {
    const now = ukMinutesNow();
    return now >= 7 * 60 + 10 && now <= 7 * 60 + 30 ? 'departed' : 'missing';
  }
  const etd = String(pick(svc, 'etd', 'expectedTime') || '').toLowerCase();
  if (pick(svc, 'isCancelled') === true || etd === 'cancelled') return 'cancelled';
  if (etd === 'on time') return 'ontime';
  return 'delayed';
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=60');

  const mode = String(req.query.mock || process.env.MOCK || 'ontime').toLowerCase();
  const table = req.query.short !== undefined ? SHORT : FULL;

  try {
    if (mode === 'raw') {
      const { status, text } = await fetchRaw();
      return res.status(200).send(`HTTP ${status}\n` + text.slice(0, 3000));
    }
    const key = mode === 'live' ? await liveStatus() : mode;
    return res.status(200).send(table[key] || table.ontime);
  } catch (e) {
    if (mode === 'raw' || req.query.debug !== undefined) {
      // Debug only: shows the error and whether the variables exist (never their values).
      return res.status(200).send(
        `ERROR: ${e && e.message}\n` +
        `RDM_URL set: ${Boolean(process.env.RDM_URL)}\n` +
        `RDM_KEY set: ${Boolean(process.env.RDM_KEY)}`
      );
    }
    return res.status(200).send(table.error);
  }
};
