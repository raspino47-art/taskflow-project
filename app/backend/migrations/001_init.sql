-- Idempotent schema: safe to run on every start-up.
CREATE TABLE IF NOT EXISTS tasks (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  description TEXT         NOT NULL DEFAULT '',
  status      VARCHAR(20)  NOT NULL DEFAULT 'todo'
              CHECK (status IN ('todo', 'in_progress', 'done')),
  priority    VARCHAR(10)  NOT NULL DEFAULT 'medium'
              CHECK (priority IN ('low', 'medium', 'high')),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);

-- Seed data only when the table is empty
INSERT INTO tasks (title, description, status, priority)
SELECT * FROM (VALUES
  ('Provision VPC & EKS with Terraform', 'Remote state in S3, modules for VPC, EKS and RDS', 'done', 'high'),
  ('Containerise frontend and backend', 'Multi-stage Dockerfiles, non-root users, small images', 'done', 'high'),
  ('Build CI pipeline in GitHub Actions', 'Lint, test, build, Trivy scan, push to ECR', 'in_progress', 'high'),
  ('Bootstrap Argo CD app-of-apps', 'GitOps for the app and the observability stack', 'in_progress', 'medium'),
  ('Create Grafana SLO dashboard', 'Request rate, error rate, p95 latency, logs and traces', 'todo', 'medium'),
  ('Write the incident runbook', 'What to do when HighErrorRate fires', 'todo', 'low')
) AS seed(title, description, status, priority)
WHERE NOT EXISTS (SELECT 1 FROM tasks);
