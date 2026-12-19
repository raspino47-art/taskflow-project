import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const COLUMNS = [
  { id: 'todo', title: 'To Do', accent: 'var(--c-todo)' },
  { id: 'in_progress', title: 'In Progress', accent: 'var(--c-progress)' },
  { id: 'done', title: 'Done', accent: 'var(--c-done)' },
];

const PRIORITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' };

function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function StatCard({ label, value, hint, accent }) {
  return (
    <div className="stat" style={{ '--accent': accent }}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

function TaskCard({ task, onMove, onDelete }) {
  const idx = COLUMNS.findIndex((c) => c.id === task.status);
  const prev = COLUMNS[idx - 1];
  const next = COLUMNS[idx + 1];
  return (
    <article
      className="card"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(task.id));
        e.currentTarget.classList.add('dragging');
      }}
      onDragEnd={(e) => e.currentTarget.classList.remove('dragging')}
    >
      <div className="card-top">
        <span className={`pill pill-${task.priority}`}>{PRIORITY_LABEL[task.priority]}</span>
        <button className="icon-btn" title="Delete task" onClick={() => onDelete(task)}>
          ✕
        </button>
      </div>
      <h3 className="card-title">{task.title}</h3>
      {task.description && <p className="card-desc">{task.description}</p>}
      <div className="card-foot">
        <span className="muted">#{task.id} · {timeAgo(task.updated_at)}</span>
        <div className="move">
          {prev && (
            <button className="ghost-btn" onClick={() => onMove(task, prev.id)} title={`Move to ${prev.title}`}>
              ←
            </button>
          )}
          {next && (
            <button className="ghost-btn" onClick={() => onMove(task, next.id)} title={`Move to ${next.title}`}>
              →
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [info, setInfo] = useState(null);
  const [online, setOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ title: '', description: '', priority: 'medium' });
  const [dragOver, setDragOver] = useState(null);

  const notify = (message, kind = 'error') => {
    setToast({ message, kind });
    setTimeout(() => setToast(null), 3500);
  };

  const refresh = useCallback(async () => {
    try {
      const [t, s, i] = await Promise.all([api.listTasks(), api.stats(), api.info()]);
      setTasks(t);
      setStats(s);
      setInfo(i);
      setOnline(true);
    } catch {
      setOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 10000); // also generates steady traffic for the dashboards
    return () => clearInterval(timer);
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(q));
  }, [tasks, query]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.title.trim()) return notify('Give your task a title');
    try {
      await api.createTask(form);
      setForm({ title: '', description: '', priority: 'medium' });
      notify('Task created', 'success');
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function handleMove(task, status) {
    if (task.status === status) return;
    // optimistic update for a snappy UI
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status, updated_at: new Date().toISOString() } : t)));
    try {
      await api.updateTask(task.id, { status });
      refresh();
    } catch (err) {
      notify(err.message);
      refresh();
    }
  }

  async function handleDelete(task) {
    setTasks((ts) => ts.filter((t) => t.id !== task.id));
    try {
      await api.deleteTask(task.id);
      refresh();
    } catch (err) {
      notify(err.message);
      refresh();
    }
  }

  function handleDrop(e, status) {
    e.preventDefault();
    setDragOver(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const task = tasks.find((t) => t.id === id);
    if (task) handleMove(task, status);
  }

  return (
    <div className="app">
      <div className="glow glow-1" />
      <div className="glow glow-2" />

      <header className="topbar">
        <div className="brand">
          <div className="logo">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <h1>TaskFlow</h1>
            <p className="subtitle">Ship it. Track it. Observe it.</p>
          </div>
        </div>
        <div className="top-right">
          <input
            className="search"
            placeholder="Search tasks…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span className={`status-chip ${online ? 'ok' : 'down'}`}>
            <span className="dot" /> {online ? 'API healthy' : 'API unreachable'}
          </span>
        </div>
      </header>

      <section className="stats">
        <StatCard label="Total tasks" value={stats?.total ?? '–'} accent="var(--c-brand)" />
        <StatCard label="To do" value={stats?.todo ?? '–'} accent="var(--c-todo)" />
        <StatCard label="In progress" value={stats?.in_progress ?? '–'} accent="var(--c-progress)" />
        <StatCard
          label="Completion"
          value={stats ? `${stats.completion}%` : '–'}
          accent="var(--c-done)"
          hint={
            <span className="bar">
              <span style={{ width: `${stats?.completion ?? 0}%` }} />
            </span>
          }
        />
      </section>

      <form className="composer" onSubmit={handleCreate}>
        <input
          className="input grow"
          placeholder="What needs to be done?"
          value={form.title}
          maxLength={200}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <input
          className="input grow-2"
          placeholder="Details (optional)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <select
          className="input"
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
        >
          <option value="high">High priority</option>
          <option value="medium">Medium priority</option>
          <option value="low">Low priority</option>
        </select>
        <button className="primary-btn" type="submit">
          + Add task
        </button>
      </form>

      <main className="board">
        {COLUMNS.map((col) => {
          const items = filtered.filter((t) => t.status === col.id);
          return (
            <section
              key={col.id}
              className={`column ${dragOver === col.id ? 'over' : ''}`}
              style={{ '--accent': col.accent }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(col.id);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => handleDrop(e, col.id)}
            >
              <header className="column-head">
                <span className="col-dot" />
                <h2>{col.title}</h2>
                <span className="count">{items.length}</span>
              </header>
              <div className="cards">
                {loading && <div className="skeleton" />}
                {!loading && items.length === 0 && <div className="empty">Drop tasks here</div>}
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} onMove={handleMove} onDelete={handleDelete} />
                ))}
              </div>
            </section>
          );
        })}
      </main>

      <footer className="footer">
        <span>
          Frontend → Nginx → <b>Backend</b> → PostgreSQL
        </span>
        {info && (
          <span className="mono">
            {info.service}@{info.version} · env: {info.environment} · pod: {info.hostname}
          </span>
        )}
      </footer>

      {toast && <div className={`toast ${toast.kind}`}>{toast.message}</div>}
    </div>
  );
}
