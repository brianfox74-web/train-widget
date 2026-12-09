// Returns a one-line status for the 07:10 Wellington -> Birmingham train.
// MOCK env var (or ?mock= in the URL) picks a fake state while we wait for the
// Rail Data Marketplace key: ontime | delayed | cancelled | missing | live
// Default is "ontime". "live" is wired up in the next step.

const MESSAGES = {
  ontime: '07:10 on time ✅',
  delayed: '07:10 now 07:25 ⚠️',
  cancelled: '07:10 CANCELLED ❌',
  missing: 'No 07:10 listed',
};

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=60');

  const mode = (req.query.mock || process.env.MOCK || 'ontime').toLowerCase();

  if (mode === 'live') {
    // TODO: call the RDM Live Departure Board API once the key arrives.
    return res.status(200).send('Live data not set up yet');
  }

  return res.status(200).send(MESSAGES[mode] || MESSAGES.ontime);
};
