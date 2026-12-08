const STATUS = { NOT_STARTED: 'not_started', IN_PROGRESS: 'in_progress', ON_HOLD: 'on_hold', COMPLETED: 'completed' };
const STATUSES = Object.values(STATUS);
const STATUS_LABEL = { not_started: 'Not Started (Red)', in_progress: 'In Progress (Yellow)', on_hold: 'On Hold (Light Blue)', completed: 'Completed (Green)' };
// Allowed developer transitions
const TRANSITIONS = {
  not_started: ['in_progress', 'on_hold'],
  in_progress: ['on_hold', 'completed'],
  on_hold: ['in_progress', 'completed'],
  completed: ['not_started', 'in_progress'], // reopen
};
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const PRIORITY_RANK = { low: 1, medium: 2, high: 3, urgent: 4 };
const ROLES = { CLIENT: 'client', DEVELOPER: 'developer' };
module.exports = { STATUS, STATUSES, STATUS_LABEL, TRANSITIONS, PRIORITIES, PRIORITY_RANK, ROLES };
