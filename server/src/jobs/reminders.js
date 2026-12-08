const cron = require('node-cron');
const { Ticket, InternalNote } = require('../models');
const Setting = require('../models/Setting');
const { notify, notifyDevelopers, notifyClient } = require('../services/notify');
const { dailySummary } = require('../services/stats');
const { User } = require('../models');
let task; let running = false;
const H = 3600000;
// Every reminder carries a dedupeKey tied to the state that caused it, so it fires once per occurrence.
async function runReminders(now = new Date()) {
  if (running) return; running = true;
  try {
    const cfg = await Setting.getReminders();
    const open = { status: { $ne: 'completed' }, archived: { $ne: true } };
    const stale = await Ticket.find({ ...open, lastActivityAt: { $lt: new Date(now - cfg.staleHours * H) } });
    for (const t of stale) await notifyDevelopers(t, { type: 'reminder_stale', title: `${t.ticketId} has had no updates for ${cfg.staleHours}h`, message: t.title, dedupeKey: `stale:${t._id}:${t.lastActivityAt.getTime()}` });
    const soon = await Ticket.find({ ...open, deadline: { $gte: now, $lte: new Date(+now + cfg.deadlineWarnHours * H) } });
    for (const t of soon) await notifyDevelopers(t, { type: 'reminder_deadline', title: `${t.ticketId} is due ${t.deadline.toLocaleDateString()}`, message: t.title, dedupeKey: `deadline:${t._id}:${t.deadline.getTime()}` });
    const overdue = await Ticket.find({ ...open, deadline: { $lt: now } });
    for (const t of overdue) await notifyDevelopers(t, { type: 'reminder_overdue', title: `${t.ticketId} is overdue`, message: t.title, dedupeKey: `overdue:${t._id}:${t.deadline.getTime()}` });
    const unread = await Ticket.find({ ...open, lastClientActivityAt: { $lt: new Date(now - cfg.unreadClientHours * H) }, $expr: { $gt: ['$lastClientActivityAt', '$developerSeenAt'] } });
    for (const t of unread) await notifyDevelopers(t, { type: 'reminder_unread', title: `Unread client update on ${t.ticketId}`, message: t.title, dedupeKey: `unread:${t._id}:${t.lastClientActivityAt.getTime()}` });
    const waiting = await Ticket.find({ ...open, infoRequested: true, statusChangedAt: { $lt: new Date(now - cfg.clientInfoReminderHours * H) } });
    for (const t of waiting) await notifyClient(t, { type: 'reminder_info', title: `Reminder: ${t.ticketId} is waiting for your information`, message: t.holdReason || t.title, dedupeKey: `info:${t._id}:${t.statusChangedAt.getTime()}` });
    const due = await InternalNote.find({ kind: 'reminder', done: false, reminded: false, remindAt: { $lte: now } }).populate('ticket');
    for (const n of due) {
      await notify({ recipient: n.author, type: 'reminder_custom', title: 'Reminder', message: n.body.slice(0, 200), ticket: n.ticket || undefined, dedupeKey: `note:${n._id}` });
      n.reminded = true; await n.save();
    }
    if (now.getHours() >= cfg.dailySummaryHour) {
      const day = now.toISOString().slice(0, 10);
      const s = await dailySummary(now);
      const devs = await User.find({ role: 'developer', isActive: true }).select('_id');
      const msg = `${s.notStarted.length} not started · ${s.inProgress.length} in progress · ${s.onHold.length} on hold · ${s.overdue.length} overdue · ${s.stale.length} without recent updates`;
      for (const d of devs) await notify({ recipient: d._id, type: 'daily_summary', title: 'Your daily pending-task summary', message: msg, dedupeKey: `daily:${day}:${d._id}` });
    }
  } catch (e) { console.error('[reminders]', e); } finally { running = false; }
}
// Serverless hosts have no always-on process, so reminders also run (at most once per
// cronMinutes) when the developer opens the dashboard, plus from the daily Vercel cron.
async function maybeRunReminders() {
  const cfg = await Setting.getReminders();
  const cutoff = new Date(Date.now() - cfg.cronMinutes * 60000);
  const claimed = await Setting.findOneAndUpdate(
    { _id: 'reminderRun', $or: [{ 'values.at': { $lt: cutoff } }, { 'values.at': { $exists: false } }] },
    { $set: { 'values.at': new Date() } },
    { new: true },
  ).catch(() => null);
  if (!claimed) {
    const exists = await Setting.exists({ _id: 'reminderRun' });
    if (exists) return false;
    try { await Setting.create({ _id: 'reminderRun', values: { at: new Date() } }); } catch { return false; }
  }
  await runReminders();
  return true;
}
async function startScheduler() {
  if (require('../config/env').serverless) return;
  const cfg = await Setting.getReminders();
  task?.stop();
  task = cron.schedule(`*/${cfg.cronMinutes} * * * *`, () => runReminders());
  console.log(`[reminders] running every ${cfg.cronMinutes} min`);
}
const restartScheduler = () => startScheduler().catch((e) => console.error(e));
const stopScheduler = () => task?.stop();
module.exports = { runReminders, maybeRunReminders, startScheduler, restartScheduler, stopScheduler };
