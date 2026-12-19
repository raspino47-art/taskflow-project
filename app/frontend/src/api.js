// All calls are relative (/api/...). Nginx (container) or Vite (dev) proxies them to the backend,
// so the browser never needs to know where the backend lives.
async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.errors?.join(', ') || `Request failed (${res.status})`);
  return body;
}

export const api = {
  listTasks: () => request('/tasks'),
  stats: () => request('/tasks/stats'),
  info: () => request('/info'),
  createTask: (task) => request('/tasks', { method: 'POST', body: JSON.stringify(task) }),
  updateTask: (id, changes) => request(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }),
};
