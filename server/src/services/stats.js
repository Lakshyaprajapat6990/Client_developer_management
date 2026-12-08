const { Ticket, Comment, ChangeRequest, ActivityLog, Attachment } = require('../models');
const Setting = require('../models/Setting');
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
async function statusCounts(match) {
  const rows = await Ticket.aggregate([{ $match: { archived: { $ne: true }, ...match } }, { $group: { _id: '$status', n: { $sum: 1 } } }]);
  const c = { not_started: 0, in_progress: 0, on_hold: 0, completed: 0 };
  rows.forEach((r) => { c[r._id] = r.n; });
  c.total = c.not_started + c.in_progress + c.on_hold + c.completed;
  return c;
}
async function dailySummary(day = new Date()) {
  const from = startOfDay(day); const to = new Date(from.getTime() + 86400000);
  const cfg = await Setting.getReminders();
  const inDay = { $gte: from, $lt: to };
  const sel = 'ticketId title status priority deadline lastActivityAt createdAt';
  const ids = async (action) => (await ActivityLog.find({ action, createdAt: inDay }).distinct('ticket'));
  const [received, startedIds, completedIds, inProgress, onHold, notStarted, clientComments, clientFiles, changeRequests, overdue, stale] = await Promise.all([
    Ticket.find({ createdAt: inDay, deletedAt: null }).select(sel).lean(),
    ids('work_started'), ids('work_completed'),
    Ticket.find({ status: 'in_progress', archived: { $ne: true } }).select(sel).lean(),
    Ticket.find({ status: 'on_hold', archived: { $ne: true } }).select(sel + ' holdReason').lean(),
    Ticket.find({ status: 'not_started', archived: { $ne: true } }).select(sel).lean(),
    ActivityLog.find({ actorRole: 'client', action: { $in: ['client_comment', 'requirement_added', 'attachment_uploaded'] }, createdAt: inDay }).populate('ticket', 'ticketId title').sort({ createdAt: -1 }).lean(),
    Attachment.countDocuments({ createdAt: inDay }),
    ChangeRequest.find({ createdAt: inDay }).populate('ticket', 'ticketId title').lean(),
    Ticket.find({ status: { $ne: 'completed' }, archived: { $ne: true }, deadline: { $lt: new Date() } }).select(sel).lean(),
    Ticket.find({ status: { $in: ['not_started', 'in_progress', 'on_hold'] }, archived: { $ne: true }, lastActivityAt: { $lt: new Date(Date.now() - cfg.staleHours * 3600000) } }).select(sel).lean(),
  ]);
  const [started, completed] = await Promise.all([Ticket.find({ _id: { $in: startedIds } }).select(sel).lean(), Ticket.find({ _id: { $in: completedIds } }).select(sel).lean()]);
  return { date: from.toISOString().slice(0, 10), received, started, completed, inProgress, onHold, notStarted, clientUpdates: clientComments, filesUploaded: clientFiles, changeRequests, overdue, stale, staleHours: cfg.staleHours };
}
module.exports = { statusCounts, dailySummary, startOfDay };
