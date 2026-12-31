import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App.jsx';
import { api } from './api.js';

vi.mock('./api.js', () => ({
  api: {
    listTasks: vi.fn(),
    stats: vi.fn(),
    info: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
  },
}));

const tasks = [
  {
    id: 1,
    title: 'Configure CI pipeline',
    description: 'Implement GitHub Actions',
    status: 'todo',
    priority: 'high',
    updated_at: '2026-12-29T10:00:00Z',
  },
  {
    id: 2,
    title: 'Configure Docker Compose',
    description: 'Containerize services',
    status: 'done',
    priority: 'medium',
    updated_at: '2026-12-29T10:00:00Z',
  },
];

beforeEach(() => {
  vi.resetAllMocks();

  api.listTasks.mockResolvedValue(tasks);

  api.stats.mockResolvedValue({
    total: 2,
    todo: 1,
    in_progress: 0,
    completion: 50,
  });

  api.info.mockResolvedValue({
    service: 'taskflow-backend',
    version: '1.0.0',
    environment: 'test',
    hostname: 'ci-runner',
  });

  api.createTask.mockResolvedValue({});
  api.updateTask.mockResolvedValue({});
  api.deleteTask.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
});

describe('TaskFlow frontend', () => {

  it('renders the dashboard and retrieves tasks', async () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'TaskFlow' })
    ).toBeTruthy();

    expect(
      await screen.findByText('Configure CI pipeline')
    ).toBeTruthy();

    expect(api.listTasks).toHaveBeenCalled();
  });

  it('filters tasks using the search field', async () => {
    render(<App />);

    await screen.findByText('Configure CI pipeline');

    fireEvent.change(
      screen.getByPlaceholderText(/Search tasks/),
      { target: { value: 'Docker Compose' } }
    );

    expect(
      screen.getByText('Configure Docker Compose')
    ).toBeTruthy();

    expect(
      screen.queryByText('Configure CI pipeline')
    ).toBeNull();
  });

  it('creates a task with the correct data', async () => {
    render(<App />);

    await screen.findByText('Configure CI pipeline');

    fireEvent.change(
      screen.getByPlaceholderText('What needs to be done?'),
      { target: { value: 'Deploy to EKS' } }
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Add task/i })
    );

    await waitFor(() => {
      expect(api.createTask).toHaveBeenCalledWith({
        title: 'Deploy to EKS',
        description: '',
        priority: 'medium',
      });
    });

    expect(
      await screen.findByText('Task created')
    ).toBeTruthy();
  });

  it('rejects a task without a title', async () => {
    render(<App />);

    await screen.findByText('Configure CI pipeline');

    fireEvent.click(
      screen.getByRole('button', { name: /Add task/i })
    );

    expect(
      await screen.findByText('Give your task a title')
    ).toBeTruthy();

    expect(api.createTask).not.toHaveBeenCalled();
  });

  it('displays an error when the API is unavailable', async () => {
    api.listTasks.mockRejectedValueOnce(
      new Error('Connection failed')
    );

    render(<App />);

    expect(
      await screen.findByText('API unreachable')
    ).toBeTruthy();
  });

  it('moves a task to the next status', async () => {
    render(<App />);

    const title = await screen.findByText('Configure CI pipeline');
    const card = title.closest('article');

    api.listTasks.mockResolvedValue(
      tasks.map((task) =>
        task.id === 1
          ? { ...task, status: 'in_progress' }
          : task
      )
    );

    fireEvent.click(
      within(card).getByTitle('Move to In Progress')
    );

    await waitFor(() => {
      expect(api.updateTask).toHaveBeenCalledWith(
        1,
        { status: 'in_progress' }
      );
    });
  });

  it('deletes the selected task', async () => {
    render(<App />);

    const title = await screen.findByText('Configure CI pipeline');
    const card = title.closest('article');

    api.listTasks.mockResolvedValue(
      tasks.filter((task) => task.id !== 1)
    );

    fireEvent.click(
      within(card).getByTitle('Delete task')
    );

    await waitFor(() => {
      expect(api.deleteTask).toHaveBeenCalledWith(1);

      expect(
        screen.queryByText('Configure CI pipeline')
      ).toBeNull();
    });
  });

});
