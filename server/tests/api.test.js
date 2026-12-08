process.env.USE_MEMORY_DB = 'true';
process.env.NODE_ENV = 'test';
process.env.STORAGE_DRIVER = 'gridfs';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { connectDb, closeDb } = require('../src/config/db');
const { seedIfEmpty } = require('../src/seed');
const { User } = require('../src/models');
const { runReminders } = require('../src/jobs/reminders');
let server, base, devT, cliT, otherT, ticket;
const api = async (method, path, token, body, form) => {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let payload;
  if (form) payload = form; else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + path, { method, headers, body: payload });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
};
const login = async (email, password, portal) => (await api('POST', '/api/auth/login', null, { email, password, portal })).body.token;
before(async () => {
  await connectDb(); await seedIfEmpty();
  server = http.createServer(require('../src/app')).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  devT = await login('dev@workflowhub.local', 'Developer@123', 'developer');
  cliT = await login('client@workflowhub.local', 'Client@123', 'client');
  await api('POST', '/api/users/clients', devT, { name: 'Other', email: 'other@x.test', password: 'Other@1234' });
  otherT = await login('other@x.test', 'Other@1234', 'client');
});
after(async () => { server.close(); await closeDb(); });

test('portal mismatch and bad creds rejected', async () => {
  assert.equal((await api('POST', '/api/auth/login', null, { email: 'client@workflowhub.local', password: 'Client@123', portal: 'developer' })).status, 403);
  assert.equal((await api('POST', '/api/auth/login', null, { email: 'client@workflowhub.local', password: 'nope', portal: 'client' })).status, 401);
  assert.equal((await api('GET', '/api/tickets')).status, 401);
  assert.equal((await api('GET', '/api/tickets', 'garbage')).status, 401);
});
test('client creates ticket, starts RED with TKT id', async () => {
  const fd = new FormData();
  fd.set('title', 'Fix header'); fd.set('projectName', 'Main Website'); fd.set('description', 'Header broken'); fd.set('priority', 'high');
  fd.append('files', new Blob([Buffer.from('89504e470d0a1a0a0000', 'hex')], { type: 'image/png' }), 'shot.png');
  const r = await api('POST', '/api/tickets', cliT, null, fd);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  ticket = r.body.ticket;
  assert.equal(ticket.status, 'not_started');
  assert.match(ticket.ticketId, /^TKT-\d{4}$/);
});
test('bad file signature rejected', async () => {
  const fd = new FormData();
  fd.append('files', new Blob(['MZ evil'], { type: 'image/png' }), 'evil.png');
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/attachments`, cliT, null, fd)).status, 400);
  const fd2 = new FormData(); fd2.append('files', new Blob(['x'], { type: 'application/x-msdownload' }), 'a.exe');
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/attachments`, cliT, null, fd2)).status, 400);
});
test('client cannot change status or edit', async () => {
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, cliT, { status: 'completed' })).status, 403);
  assert.equal((await api('PATCH', `/api/tickets/${ticket._id}`, cliT, { title: 'x' })).status, 403);
});
test('other client cannot see ticket', async () => {
  assert.equal((await api('GET', `/api/tickets/${ticket._id}`, otherT)).status, 404);
  assert.equal((await api('GET', '/api/tickets', otherT)).body.total, 0);
  assert.equal((await api('GET', '/api/projects', otherT)).body.projects.length, 0);
});
test('developer workflow RED→YELLOW→BLUE→YELLOW→GREEN→reopen', async () => {
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'completed' })).status, 400);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'in_progress' })).status, 200);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'on_hold' })).status, 400, 'hold needs reason');
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'on_hold', reason: 'Need logo', requestInfo: true })).status, 200);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'in_progress' })).status, 200);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'completed', reason: 'Done' })).status, 200);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/status`, devT, { status: 'in_progress', reason: 'More work' })).status, 200);
  const n = await api('GET', '/api/notifications', cliT);
  assert.ok(n.body.unread >= 5);
});
test('private notes never reach client', async () => {
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/notes`, devT, { body: 'SECRET-NOTE' })).status, 201);
  assert.equal((await api('GET', `/api/tickets/${ticket._id}/notes`, cliT)).status, 403);
  const d = await api('GET', `/api/tickets/${ticket._id}`, cliT);
  assert.equal(d.body.notes, undefined);
  assert.ok(!JSON.stringify(d.body).includes('SECRET-NOTE'));
  assert.ok(!d.body.activity.some((a) => a.internal));
});
test('comments, change requests, activity, notifications', async () => {
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/comments`, cliT, { message: 'hello' })).status, 201);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/comments`, cliT, { message: 'x', kind: 'progress' })).status, 400);
  assert.equal((await api('POST', `/api/tickets/${ticket._id}/change-requests`, cliT, { description: 'Make it blue' })).status, 201);
  const d = await api('GET', `/api/tickets/${ticket._id}`, devT);
  const actions = d.body.activity.map((a) => a.action);
  for (const a of ['ticket_created', 'work_started', 'put_on_hold', 'work_resumed', 'work_completed', 'ticket_reopened', 'client_comment', 'change_request_submitted', 'attachment_uploaded']) assert.ok(actions.includes(a), a);
  const n = await api('GET', '/api/notifications', devT);
  assert.ok(n.body.items.some((x) => x.type === 'change_request'));
});
test('client cannot download internal file or other client file', async () => {
  const fd = new FormData(); fd.set('internal', 'true');
  fd.append('files', new Blob([Buffer.from('25504446', 'hex')], { type: 'application/pdf' }), 'priv.pdf');
  const up = await api('POST', `/api/tickets/${ticket._id}/attachments`, devT, null, fd);
  assert.equal((await api('GET', `/api/attachments/${up.body.attachments[0]._id}`, cliT)).status, 404);
  const pub = (await api('GET', `/api/tickets/${ticket._id}`, cliT)).body.attachments[0];
  assert.equal((await api('GET', `/api/attachments/${pub._id}`, cliT)).status, 200);
  assert.equal((await api('GET', `/api/attachments/${pub._id}`, otherT)).status, 404);
});
test('dev-only endpoints reject client', async () => {
  for (const p of ['/api/users/clients', '/api/activity', '/api/summary', '/api/settings/reminders', '/api/dashboard/developer']) assert.equal((await api('GET', p, cliT)).status, 403, p);
});
test('search, filter, sort, summary csv', async () => {
  const r = await api('GET', '/api/tickets?q=header&sort=priority&status=in_progress', devT);
  assert.equal(r.body.total, 1);
  assert.equal((await api('GET', '/api/tickets?status=completed', devT)).body.total, 0);
  const csv = await api('GET', '/api/summary/csv', devT);
  assert.equal(csv.status, 200); assert.match(csv.body, /Ticket ID/);
});
test('reminders are deduplicated', async () => {
  const { Ticket, Notification } = require('../src/models');
  await Ticket.updateOne({ _id: ticket._id }, { $set: { lastActivityAt: new Date(Date.now() - 72 * 3600000), deadline: new Date(Date.now() - 3600000) } });
  await runReminders(); await runReminders();
  assert.equal(await Notification.countDocuments({ type: 'reminder_stale' }), 1);
  assert.equal(await Notification.countDocuments({ type: 'reminder_overdue' }), 1);
});
test('client can delete only not-started own tasks; developer can restore', async () => {
  const mk = async (token) => {
    const fd = new FormData(); fd.set('title', 'Temp task'); fd.set('projectName', 'Main Website'); fd.set('description', 'x');
    return (await api('POST', '/api/tickets', token, null, fd)).body.ticket;
  };
  const t = await mk(cliT);
  assert.equal((await api('DELETE', `/api/tickets/${t._id}`, otherT, { reason: 'x' })).status, 404, 'other client');
  assert.equal((await api('DELETE', `/api/tickets/${ticket._id}`, cliT, {})).status, 403, 'started ticket');
  assert.equal((await api('DELETE', `/api/tickets/${t._id}`, cliT, { reason: 'Not needed' })).status, 200);
  assert.equal((await api('GET', `/api/tickets/${t._id}`, cliT)).status, 404, 'hidden from client');
  assert.ok(!(await api('GET', '/api/tickets', cliT)).body.items.some((x) => x._id === t._id));
  assert.ok(!(await api('GET', '/api/tickets', devT)).body.items.some((x) => x._id === t._id));
  assert.ok((await api('GET', '/api/tickets?deleted=true', devT)).body.items.some((x) => x._id === t._id));
  assert.ok((await api('GET', '/api/tickets?deleted=true', cliT)).body.items.every((x) => x._id !== t._id), 'client cannot list deleted');
  const d = await api('GET', `/api/tickets/${t._id}`, devT);
  assert.ok(d.body.activity.some((a) => a.action === 'ticket_deleted'));
  assert.ok((await api('GET', '/api/notifications', devT)).body.items.some((n) => n.type === 'ticket_deleted'));
  assert.equal((await api('POST', `/api/tickets/${t._id}/restore`, cliT)).status, 403);
  assert.equal((await api('POST', `/api/tickets/${t._id}/restore`, devT)).status, 200);
  assert.equal((await api('GET', `/api/tickets/${t._id}`, cliT)).status, 200, 'visible again');
});
