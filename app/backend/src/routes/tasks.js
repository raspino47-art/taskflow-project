const express = require('express');
const { pool } = require('../db');
const { tasksCreatedTotal } = require('../metrics');

const router = express.Router();

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];

function validate(body, { partial = false } = {}) {
  const errors = [];
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) errors.push('title is required');
    else if (body.title.length > 200) errors.push('title must be at most 200 characters');
  }
  if (body.status !== undefined && !STATUSES.includes(body.status)) {
    errors.push(`status must be one of ${STATUSES.join(', ')}`);
  }
  if (body.priority !== undefined && !PRIORITIES.includes(body.priority)) {
    errors.push(`priority must be one of ${PRIORITIES.join(', ')}`);
  }
  return errors;
}

// GET /api/tasks?status=todo
router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    if (status && !STATUSES.includes(status)) return res.status(400).json({ errors: ['invalid status'] });
    const { rows } = status
      ? await pool.query('SELECT * FROM tasks WHERE status = $1 ORDER BY updated_at DESC', [status])
      : await pool.query('SELECT * FROM tasks ORDER BY updated_at DESC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/stats
router.get('/stats', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT status, COUNT(*)::int AS count FROM tasks GROUP BY status');
    const stats = { total: 0, todo: 0, in_progress: 0, done: 0 };
    for (const r of rows) {
      stats[r.status] = r.count;
      stats.total += r.count;
    }
    stats.completion = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
    res.json(stats);
  } catch (err) {
    next(err);
  }
});

// POST /api/tasks
router.post('/', async (req, res, next) => {
  const errors = validate(req.body || {});
  if (errors.length) return res.status(400).json({ errors });
  try {
    const { title, description = '', status = 'todo', priority = 'medium' } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO tasks (title, description, status, priority)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [title.trim(), description, status, priority],
    );
    tasksCreatedTotal.inc({ priority });
    req.log.info({ task_id: rows[0].id, priority }, 'task created');
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id
router.patch('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ errors: ['invalid id'] });
  const errors = validate(req.body || {}, { partial: true });
  if (errors.length) return res.status(400).json({ errors });
  try {
    const fields = ['title', 'description', 'status', 'priority'].filter((f) => req.body[f] !== undefined);
    if (!fields.length) return res.status(400).json({ errors: ['nothing to update'] });
    const sets = fields.map((f, i) => `${f} = $${i + 1}`).join(', ');
    const values = fields.map((f) => req.body[f]);
    const { rows } = await pool.query(
      `UPDATE tasks SET ${sets}, updated_at = now() WHERE id = $${fields.length + 1} RETURNING *`,
      [...values, id],
    );
    if (!rows.length) return res.status(404).json({ errors: ['task not found'] });
    req.log.info({ task_id: id, changes: fields }, 'task updated');
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ errors: ['invalid id'] });
  try {
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
    if (!rowCount) return res.status(404).json({ errors: ['task not found'] });
    req.log.info({ task_id: id }, 'task deleted');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
