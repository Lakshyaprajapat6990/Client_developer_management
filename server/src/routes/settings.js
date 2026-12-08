const router = require('express').Router();
const Setting = require('../models/Setting');
const { requireRole } = require('../middleware/auth');
const { AppError, asyncH } = require('../utils/AppError');
const { restartScheduler } = require('../jobs/reminders');
router.use(requireRole('developer'));
const LIMITS = { staleHours: [1, 720], deadlineWarnHours: [1, 720], unreadClientHours: [1, 168], clientInfoReminderHours: [1, 720], dailySummaryHour: [0, 23], cronMinutes: [1, 60] };
router.get('/reminders', asyncH(async (_req, res) => res.json({ values: await Setting.getReminders(), limits: LIMITS })));
router.put('/reminders', asyncH(async (req, res) => {
  const current = await Setting.getReminders();
  for (const [k, [min, max]] of Object.entries(LIMITS)) {
    if (req.body[k] === undefined) continue;
    const n = Number(req.body[k]);
    if (!Number.isInteger(n) || n < min || n > max) throw new AppError(400, `${k} must be a whole number between ${min} and ${max}`);
    current[k] = n;
  }
  await Setting.findByIdAndUpdate('reminders', { values: current }, { upsert: true });
  restartScheduler();
  res.json({ values: current });
}));
module.exports = router;
