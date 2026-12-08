const router = require('express').Router();
const mongoose = require('mongoose');
const { Ticket, Project, Comment, Attachment, ChangeRequest, InternalNote, ActivityLog, User, Counter } = require('../models');
const { requireRole } = require('../middleware/auth');
const { filesMw } = require('../middleware/upload');
const { AppError, asyncH } = require('../utils/AppError');
const { str, oneOf, date, objectId, escapeRegex } = require('../utils/validate');
const { STATUSES, PRIORITIES, TRANSITIONS, STATUS_LABEL } = require('../config/constants');
const { loadTicket, clientScope } = require('../services/access');
const { log } = require('../services/activity');
const { saveFiles } = require('../services/attachments');
const { notifyDevelopers, notifyClient, pushTicketUpdate } = require('../services/notify');
const dev = requireRole('developer');
const oid = (v) => new mongoose.Types.ObjectId(v);
const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : 'none');

/* ---------- list / search / filter / sort ---------- */
router.get('/', asyncH(async (req, res) => {
  const q = req.query;
  const match = {};
  if (req.user.role === 'client') match.client = req.user._id;
  else if (q.client) match.client = oid(objectId(q.client, 'client'));
  if (req.user.role === 'developer' && q.deleted === 'true') match.deletedAt = { $ne: null };
  else {
    match.deletedAt = null;
    if (q.archived !== 'true') match.archived = { $ne: true };
  }
  if (q.status) { const s = String(q.status).split(',').filter((x) => STATUSES.includes(x)); if (s.length) match.status = { $in: s }; }
  if (q.priority) { const p = String(q.priority).split(',').filter((x) => PRIORITIES.includes(x)); if (p.length) match.priority = { $in: p }; }
  if (q.project) match.project = oid(objectId(q.project, 'project'));
  const range = (field, from, to) => {
    const f = date(from, field), t = date(to, field);
    if (f || t) { match[field] = { ...(match[field] || {}) }; if (f) match[field].$gte = f; if (t) { t.setHours(23, 59, 59, 999); match[field].$lte = t; } }
  };
  range('createdAt', q.createdFrom, q.createdTo);
  range('deadline', q.deadlineFrom, q.deadlineTo);
  range('updatedAt', q.updatedFrom, q.updatedTo);
  if (q.overdue === 'true') { match.deadline = { ...(match.deadline || {}), $lt: new Date() }; match.status = { $ne: 'completed' }; }
  const pipeline = [{ $match: match }, { $lookup: { from: 'projects', localField: 'project', foreignField: '_id', as: 'project', pipeline: [{ $project: { name: 1 } }] } }, { $unwind: '$project' }];
  if (q.q) {
    const rx = new RegExp(escapeRegex(String(q.q).trim().slice(0, 100)), 'i');
    pipeline.push({ $match: { $or: [{ ticketId: rx }, { title: rx }, { description: rx }, { 'project.name': rx }] } });
  }
  const sorts = {
    newest: { createdAt: -1 }, oldest: { createdAt: 1 }, priority: { prank: -1, createdAt: -1 },
    deadline: { hasDeadline: -1, deadline: 1 }, updated: { lastActivityAt: -1 },
  };
  const sort = sorts[q.sort] || sorts.newest;
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 20));
  pipeline.push(
    { $addFields: { prank: { $indexOfArray: [PRIORITIES, '$priority'] }, hasDeadline: { $cond: [{ $ifNull: ['$deadline', false] }, 1, 0] } } },
    { $sort: sort },
    { $facet: { items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $lookup: { from: 'users', localField: 'client', foreignField: '_id', as: 'client', pipeline: [{ $project: { name: 1, company: 1 } }] } }, { $unwind: '$client' }, { $project: { description: 0, requirements: 0, additionalNotes: 0, prank: 0, hasDeadline: 0 } }], total: [{ $count: 'n' }] } },
  );
  const [r] = await Ticket.aggregate(pipeline);
  const total = r.total[0]?.n || 0;
  res.json({ items: r.items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
}));

/* ---------- create ---------- */
async function resolveProject(req, clientId) {
  if (req.body.project) {
    const p = await Project.findOne({ _id: objectId(req.body.project, 'project'), client: clientId });
    if (!p) throw new AppError(400, 'Project not found for this client');
    return p;
  }
  const name = str(req.body.projectName, { name: 'Project name', required: true, max: 120 });
  const existing = await Project.findOne({ client: clientId, name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (existing) return existing;
  const p = await Project.create({ name, client: clientId });
  await log(null, req.user, 'project_created', { description: `Project "${name}" created`, project: p._id, client: clientId });
  return p;
}
async function createTicket(req, extra = {}) {
  let clientId;
  if (req.user.role === 'client') clientId = req.user._id;
  else {
    const c = await User.findOne({ _id: objectId(req.body.client, 'client', true), role: 'client' });
    if (!c) throw new AppError(400, 'Client not found');
    clientId = c._id;
  }
  const developer = req.user.role === 'developer' ? req.user : await User.findOne({ role: 'developer', isActive: true }).sort({ createdAt: 1 });
  const project = extra.project || (await resolveProject(req, clientId));
  const seq = await Counter.next('ticket');
  const ticket = await Ticket.create({
    ticketId: `TKT-${String(seq).padStart(4, '0')}`,
    title: str(req.body.title, { name: 'Task title', required: true, max: 200 }),
    description: str(req.body.description, { name: 'Description', required: true, max: 20000 }),
    requirements: str(req.body.requirements, { name: 'Requirements', max: 20000 }) || '',
    additionalNotes: str(req.body.additionalNotes, { name: 'Additional notes', max: 10000 }) || '',
    priority: oneOf(req.body.priority, PRIORITIES, 'priority') || 'medium',
    deadline: date(req.body.deadline, 'deadline') || undefined,
    project: project._id, client: clientId, developer: developer?._id, status: 'not_started', linkedTicket: extra.linkedTicket,
  });
  await log(ticket, req.user, 'ticket_created', { newValue: 'not_started', description: `${req.user.name} created ${ticket.ticketId}: ${ticket.title}` });
  const files = await saveFiles(req.files, { ticket, user: req.user });
  if (files.length) await log(ticket, req.user, 'attachment_uploaded', { newValue: files.map((f) => f.originalName), description: `${files.length} file(s) attached` });
  if (req.user.role === 'client') await notifyDevelopers(ticket, { type: 'ticket_created', title: `New ticket ${ticket.ticketId}`, message: ticket.title });
  else await notifyClient(ticket, { type: 'ticket_created', title: `New ticket ${ticket.ticketId} created for you`, message: ticket.title });
  return ticket;
}
router.post('/', filesMw, asyncH(async (req, res) => res.status(201).json({ ticket: await createTicket(req) })));

/* ---------- details ---------- */
router.get('/:id', asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const isDev = req.user.role === 'developer';
  await t.populate([{ path: 'project', select: 'name status' }, { path: 'client', select: 'name email company' }, { path: 'developer', select: 'name email' }, { path: 'linkedTicket', select: 'ticketId title status' }, { path: 'deletedBy', select: 'name role' }]);
  const linkedFrom = await Ticket.find({ linkedTicket: t._id }).select('ticketId title status').lean();
  const attFilter = { ticket: t._id }; if (!isDev) attFilter.internal = false;
  const actFilter = { ticket: t._id }; if (!isDev) actFilter.internal = false;
  const [attachments, comments, changeRequests, activity, notes] = await Promise.all([
    Attachment.find(attFilter).populate('uploadedBy', 'name role').sort({ createdAt: -1 }).lean(),
    Comment.find({ ticket: t._id }).populate('sender', 'name role').populate('attachments').sort({ createdAt: 1 }).lean(),
    ChangeRequest.find({ ticket: t._id }).populate('requestedBy', 'name role').populate('attachments').sort({ createdAt: -1 }).lean(),
    ActivityLog.find(actFilter).sort({ createdAt: 1 }).lean(),
    isDev ? InternalNote.find({ ticket: t._id }).populate('author', 'name').populate('attachments').sort({ createdAt: -1 }).lean() : Promise.resolve(undefined),
  ]);
  const me = req.user._id.toString();
  const unread = comments.filter((c) => c.sender._id.toString() !== me && !c.readBy.some((r) => r.toString() === me)).map((c) => c._id.toString());
  const body = { ticket: t.toJSON(), linkedFrom, attachments, comments: comments.map((c) => ({ ...c, unread: unread.includes(c._id.toString()), readByOther: c.readBy.some((r) => r.toString() !== c.sender._id.toString()) })), changeRequests, activity };
  if (isDev) body.notes = notes;
  res.json(body);
}));
router.post('/:id/read', asyncH(async (req, res) => {
  const t = await loadTicket(req);
  await Comment.updateMany({ ticket: t._id, sender: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  await Ticket.updateOne({ _id: t._id }, { $set: { [req.user.role === 'developer' ? 'developerSeenAt' : 'clientSeenAt']: new Date() } }, { timestamps: false });
  pushTicketUpdate(t);
  res.json({ ok: true });
}));

/* ---------- developer edits ---------- */
router.patch('/:id', dev, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const b = req.body;
  const changes = [];
  const setField = (field, value, action, label, fmt = (x) => x) => {
    if (value === undefined) return;
    const prev = t[field];
    const same = prev instanceof Date || value instanceof Date ? fmtDate(prev) === fmtDate(value) : String(prev ?? '') === String(value ?? '');
    if (same) return;
    t[field] = value;
    changes.push({ action, previousValue: fmt(prev), newValue: fmt(value), description: `${label} changed` });
  };
  setField('title', str(b.title, { name: 'Title', max: 200 }), 'title_updated', 'Title');
  setField('description', b.description !== undefined ? str(b.description, { name: 'Description', required: true, max: 20000 }) : undefined, 'description_updated', 'Description');
  setField('requirements', b.requirements !== undefined ? str(b.requirements, { name: 'Requirements', max: 20000 }) || '' : undefined, 'requirements_updated', 'Requirements');
  setField('additionalNotes', b.additionalNotes !== undefined ? str(b.additionalNotes, { name: 'Notes', max: 10000 }) || '' : undefined, 'notes_updated', 'Additional notes');
  setField('priority', oneOf(b.priority, PRIORITIES, 'priority'), 'priority_changed', 'Priority');
  if (b.deadline !== undefined) setField('deadline', date(b.deadline, 'deadline'), 'deadline_changed', 'Deadline', fmtDate);
  if (b.project) {
    const p = await Project.findOne({ _id: objectId(b.project, 'project'), client: t.client });
    if (!p) throw new AppError(400, 'Project not found for this client');
    if (!p._id.equals(t.project)) { changes.push({ action: 'project_changed', previousValue: String(t.project), newValue: p.name, description: `Moved to project ${p.name}` }); t.project = p._id; }
  }
  if (b.archived !== undefined && !!b.archived !== t.archived) { t.archived = !!b.archived; changes.push({ action: t.archived ? 'ticket_archived' : 'ticket_unarchived', description: t.archived ? 'Ticket archived' : 'Ticket restored' }); }
  if (!changes.length) return res.json({ ticket: t });
  await t.save();
  for (const c of changes) await log(t, req.user, c.action, c);
  await notifyClient(t, { type: 'ticket_updated', title: `${t.ticketId} details updated`, message: changes.map((c) => c.description).join(', ') });
  pushTicketUpdate(t);
  res.json({ ticket: t });
}));

/* ---------- status (developer only) ---------- */
router.post('/:id/status', dev, filesMw, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const next = oneOf(req.body.status, STATUSES, 'status', true);
  const prev = t.status;
  if (next === prev) throw new AppError(400, 'Ticket already has this status');
  if (!TRANSITIONS[prev].includes(next)) throw new AppError(400, `Cannot move from ${STATUS_LABEL[prev]} to ${STATUS_LABEL[next]}`);
  const reason = str(req.body.reason, { name: 'Reason', max: 5000 });
  const requestInfo = req.body.requestInfo === true || req.body.requestInfo === 'true';
  let action, title, type;
  if (next === 'on_hold') {
    if (!reason) throw new AppError(400, 'Please explain why the task is on hold');
    t.holdReason = reason; t.infoRequested = requestInfo;
    action = 'put_on_hold'; type = requestInfo ? 'info_requested' : 'put_on_hold';
    title = requestInfo ? `${t.ticketId}: developer needs information from you` : `${t.ticketId} is on hold`;
  } else if (next === 'in_progress') {
    t.holdReason = ''; t.infoRequested = false;
    if (prev === 'not_started') { action = 'work_started'; type = 'work_started'; title = `Work started on ${t.ticketId}`; t.startedAt = t.startedAt || new Date(); }
    else if (prev === 'on_hold') { action = 'work_resumed'; type = 'work_resumed'; title = `Work resumed on ${t.ticketId}`; }
    else { if (!reason) throw new AppError(400, 'Please give a reason for reopening'); action = 'ticket_reopened'; type = 'ticket_reopened'; title = `${t.ticketId} reopened`; t.completedAt = undefined; }
  } else if (next === 'completed') {
    t.completedAt = new Date(); t.completionNote = reason || ''; t.holdReason = ''; t.infoRequested = false;
    action = 'work_completed'; type = 'work_completed'; title = `${t.ticketId} completed`;
  } else {
    if (!reason) throw new AppError(400, 'Please give a reason for reopening');
    t.completedAt = undefined; action = 'ticket_reopened'; type = 'ticket_reopened'; title = `${t.ticketId} reopened`;
  }
  t.status = next; t.statusChangedAt = new Date();
  await t.save();
  await log(t, req.user, action, { previousValue: prev, newValue: next, description: reason ? `${STATUS_LABEL[prev]} → ${STATUS_LABEL[next]}: ${reason}` : `${STATUS_LABEL[prev]} → ${STATUS_LABEL[next]}` });
  const files = await saveFiles(req.files, { ticket: t, user: req.user, context: next === 'completed' ? 'completion' : 'ticket' });
  if (files.length || reason) {
    await Comment.create({ ticket: t._id, sender: req.user._id, kind: next === 'completed' ? 'completion' : requestInfo ? 'info_request' : 'progress', message: reason || (next === 'completed' ? 'Work completed. Proof attached.' : 'Status updated'), attachments: files.map((f) => f._id), readBy: [req.user._id] });
  }
  if (files.length) await log(t, req.user, 'attachment_uploaded', { newValue: files.map((f) => f.originalName), description: next === 'completed' ? 'Completion proof attached' : `${files.length} file(s) attached` });
  await notifyClient(t, { type, title, message: reason || `Status is now ${STATUS_LABEL[next]}` });
  pushTicketUpdate(t);
  res.json({ ticket: t });
}));

/* ---------- conversation ---------- */
const CLIENT_KINDS = ['comment', 'requirement'];
const DEV_KINDS = ['comment', 'progress', 'info_request', 'conversation', 'requirement'];
router.post('/:id/comments', filesMw, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const isDev = req.user.role === 'developer';
  const kind = oneOf(req.body.kind || 'comment', isDev ? DEV_KINDS : CLIENT_KINDS, 'message type');
  const message = str(req.body.message, { name: 'Message', required: !(req.files || []).length, max: 20000 }) || '(attachment)';
  let parent;
  if (req.body.parent) { parent = await Comment.findOne({ _id: objectId(req.body.parent, 'parent'), ticket: t._id }); if (!parent) throw new AppError(400, 'Reply target not found'); }
  const files = await saveFiles(req.files, { ticket: t, user: req.user, context: 'comment' });
  const c = await Comment.create({ ticket: t._id, sender: req.user._id, message, kind, parent: parent?._id, attachments: files.map((f) => f._id), readBy: [req.user._id] });
  const actionMap = { comment: isDev ? 'developer_comment' : 'client_comment', progress: 'progress_update', requirement: 'requirement_added', info_request: 'info_requested', conversation: 'conversation_recorded' };
  await log(t, req.user, actionMap[kind], { description: message.slice(0, 280) });
  if (files.length) await log(t, req.user, 'attachment_uploaded', { newValue: files.map((f) => f.originalName), description: `${files.length} file(s) attached to a message` });
  if (isDev) {
    if (kind === 'info_request') await Ticket.updateOne({ _id: t._id }, { $set: { infoRequested: true } });
    const titles = { progress: `Progress update on ${t.ticketId}`, info_request: `${t.ticketId}: developer needs information from you`, comment: `New reply on ${t.ticketId}`, conversation: `Conversation noted on ${t.ticketId}`, requirement: `Requirement added to ${t.ticketId}` };
    await notifyClient(t, { type: kind === 'progress' ? 'progress_update' : kind === 'info_request' ? 'info_requested' : 'developer_comment', title: titles[kind], message: message.slice(0, 200) });
  } else {
    if (t.infoRequested) await Ticket.updateOne({ _id: t._id }, { $set: { infoRequested: false } });
    await notifyDevelopers(t, { type: kind === 'requirement' ? 'client_requirement' : 'client_comment', title: kind === 'requirement' ? `New requirement on ${t.ticketId}` : `New client message on ${t.ticketId}`, message: message.slice(0, 200) });
  }
  pushTicketUpdate(t);
  await c.populate([{ path: 'sender', select: 'name role' }, { path: 'attachments' }]);
  res.status(201).json({ comment: c });
}));

/* ---------- attachments ---------- */
router.post('/:id/attachments', filesMw, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  if (!(req.files || []).length) throw new AppError(400, 'Choose at least one file');
  const internal = req.user.role === 'developer' && (req.body.internal === 'true' || req.body.internal === true);
  const files = await saveFiles(req.files, { ticket: t, user: req.user, context: internal ? 'internal' : 'ticket', internal });
  await log(t, req.user, 'attachment_uploaded', { newValue: files.map((f) => f.originalName), description: `${files.length} file(s) uploaded${internal ? ' (private)' : ''}`, internal });
  if (req.user.role === 'client') await notifyDevelopers(t, { type: 'client_attachment', title: `Client uploaded files to ${t.ticketId}`, message: files.map((f) => f.originalName).join(', ') });
  else if (!internal) await notifyClient(t, { type: 'developer_attachment', title: `New files on ${t.ticketId}`, message: files.map((f) => f.originalName).join(', ') });
  pushTicketUpdate(t);
  res.status(201).json({ attachments: files });
}));

/* ---------- change requests ---------- */
router.post('/:id/change-requests', filesMw, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const description = str(req.body.description, { name: 'Change description', required: true, max: 20000 });
  const files = await saveFiles(req.files, { ticket: t, user: req.user, context: 'change_request' });
  const cr = await ChangeRequest.create({ ticket: t._id, requestedBy: req.user._id, description, attachments: files.map((f) => f._id) });
  await log(t, req.user, 'change_request_submitted', { newValue: description.slice(0, 500), description: `Change requested: ${description.slice(0, 200)}` });
  if (req.user.role === 'client') await notifyDevelopers(t, { type: 'change_request', title: `Change request on ${t.ticketId}`, message: description.slice(0, 200) });
  else await notifyClient(t, { type: 'change_request', title: `Change recorded on ${t.ticketId}`, message: description.slice(0, 200) });
  pushTicketUpdate(t);
  res.status(201).json({ changeRequest: cr });
}));
router.patch('/:id/change-requests/:crId', dev, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const cr = await ChangeRequest.findOne({ _id: req.params.crId, ticket: t._id });
  if (!cr) throw new AppError(404, 'Change request not found');
  const status = oneOf(req.body.status, ['pending', 'accepted', 'declined', 'done'], 'status', true);
  const prev = cr.status;
  cr.status = status; cr.response = str(req.body.response, { name: 'Response', max: 5000 }) || cr.response; cr.respondedAt = new Date();
  await cr.save();
  await log(t, req.user, 'change_request_updated', { previousValue: prev, newValue: status, description: `Change request marked ${status}${cr.response ? `: ${cr.response}` : ''}` });
  await notifyClient(t, { type: 'change_request_updated', title: `Your change request on ${t.ticketId} was ${status}`, message: cr.response });
  pushTicketUpdate(t);
  res.json({ changeRequest: cr });
}));

/* ---------- delete / restore ---------- */
// Soft delete keeps the ticket and its history. Clients may only delete tasks that have not been started.
router.delete('/:id', asyncH(async (req, res) => {
  const t = await loadTicket(req);
  if (t.deletedAt) throw new AppError(400, 'Ticket is already deleted');
  if (req.user.role === 'client' && t.status !== 'not_started') throw new AppError(403, 'Work has already started on this task, so it can no longer be deleted. Use "Request changes" instead.');
  const reason = str(req.body?.reason, { name: 'Reason', max: 2000 }) || '';
  t.deletedAt = new Date(); t.deletedBy = req.user._id; t.deleteReason = reason; t.archived = true;
  await t.save();
  await log(t, req.user, 'ticket_deleted', { description: `${req.user.name} deleted ${t.ticketId}${reason ? `: ${reason}` : ''}` });
  if (req.user.role === 'client') await notifyDevelopers(t, { type: 'ticket_deleted', title: `Client deleted ${t.ticketId}`, message: reason || t.title });
  else await notifyClient(t, { type: 'ticket_deleted', title: `${t.ticketId} was removed`, message: reason || t.title });
  pushTicketUpdate(t);
  res.json({ ok: true });
}));
router.post('/:id/restore', dev, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  if (!t.deletedAt) throw new AppError(400, 'Ticket is not deleted');
  t.deletedAt = null; t.deletedBy = undefined; t.archived = false;
  await t.save();
  await log(t, req.user, 'ticket_restored', { description: `${t.ticketId} restored` });
  await notifyClient(t, { type: 'ticket_restored', title: `${t.ticketId} was restored`, message: t.title });
  pushTicketUpdate(t);
  res.json({ ticket: t });
}));

/* ---------- private developer notes ---------- */
router.get('/:id/notes', dev, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  res.json({ notes: await InternalNote.find({ ticket: t._id }).populate('author', 'name').populate('attachments').sort({ createdAt: -1 }) });
}));
router.post('/:id/notes', dev, filesMw, asyncH(async (req, res) => {
  const t = await loadTicket(req);
  const body = str(req.body.body, { name: 'Note', required: true, max: 20000 });
  const kind = oneOf(req.body.kind || 'note', ['note', 'reminder', 'conversation'], 'kind');
  const remindAt = date(req.body.remindAt, 'reminder time');
  if (kind === 'reminder' && !remindAt) throw new AppError(400, 'Reminder time is required');
  const files = await saveFiles(req.files, { ticket: t, user: req.user, context: 'internal', internal: true });
  const note = await InternalNote.create({ ticket: t._id, author: req.user._id, body, kind, remindAt, attachments: files.map((f) => f._id) });
  await log(t, req.user, kind === 'reminder' ? 'reminder_added' : 'internal_note_added', { description: kind === 'reminder' ? `Private reminder set for ${remindAt.toLocaleString()}` : 'Private note added', internal: true });
  res.status(201).json({ note: await note.populate([{ path: 'author', select: 'name' }, { path: 'attachments' }]) });
}));

/* ---------- linked ticket ---------- */
router.post('/:id/linked', dev, filesMw, asyncH(async (req, res) => {
  const parent = await loadTicket(req);
  req.body.client = parent.client.toString();
  const project = await Project.findById(parent.project);
  const ticket = await createTicket(req, { project, linkedTicket: parent._id });
  await log(parent, req.user, 'linked_ticket_created', { newValue: ticket.ticketId, description: `Linked ticket ${ticket.ticketId} created for new work` });
  pushTicketUpdate(parent);
  res.status(201).json({ ticket });
}));

module.exports = router;
module.exports.createTicket = createTicket;
