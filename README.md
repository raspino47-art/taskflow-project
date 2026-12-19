# TaskFlow — Capstone Project

Welcome to your capstone! 🎉

**Cohort:** DevOps Bootcamp, June – December 2026
**Format:** individual project
**Duration:** 3 weeks, ending with Demo Day

This README is the only document you need. It covers the assignment, how the app works and how to run it,
the milestones, the grading rubric and the submission checklist. **Read it end to end before you start.**

## Contents

1. [The scenario](#1-the-scenario)
2. [What's in this pack](#2-whats-in-this-pack)
3. [Choose your deployment path](#3-choose-your-deployment-path)
4. [Learning outcomes](#4-learning-outcomes)
5. [Rules & guardrails](#5-rules--guardrails)
6. [Day 1 checklist](#6-day-1-checklist)
7. [How the application works](#7-how-the-application-works)
8. [Run it locally](#8-run-it-locally-without-docker)
9. [Target architecture & repo layout](#9-target-architecture--repo-layout)
10. [Milestones & deliverables](#10-milestones--deliverables)
11. [Things that catch people out](#11-things-that-catch-people-out)
12. [Demo Day](#12-demo-day)
13. [Grading rubric](#13-grading-rubric-100-points)
14. [Stretch goals](#14-stretch-goals-bonus)
15. [Submission checklist](#15-submission-checklist)
16. [Getting help](#16-getting-help)

---

## 1. The scenario

You have joined the platform team at a start-up. The developers have built **TaskFlow**, a Kanban task
board with a React frontend, a Node.js API and a PostgreSQL database. It works on their laptops and
nowhere else: no containers, no pipelines, no cluster, no monitoring.

**Your job is to take TaskFlow to production the way a real platform team would:
everything automated, everything in Git, everything observable.** You can deploy to **AWS** or to
**your own Kubernetes cluster** (see [section 3](#3-choose-your-deployment-path)). Either way you'll use
what you learned since June: Linux, Git & GitHub, GitHub Actions, Docker, Kubernetes, Terraform,
Prometheus & Grafana, Loki & OpenTelemetry, and Argo CD, plus AWS if you take that path.

## 2. What's in this pack

| Path | What it is |
|------|------------|
| `README.md` | This file: the assignment and everything you need to know |
| `docs/runbook.md` | A starter incident runbook that you will extend |
| `app/frontend/` | Tier 1: React 18 + Vite single-page app |
| `app/backend/` | Tier 2: Node.js 20 + Express REST API |
| — | Tier 3: PostgreSQL 16, which **you** provide |

## 3. Choose your deployment path

Pick one path on day one and write it at the top of your README. **Both paths are graded on the same
rubric and can earn full marks.** Most of the project is identical; only the infrastructure underneath
the cluster changes.

| | **Path A: AWS** | **Path B: your own cluster** |
|---|---|---|
| Kubernetes | Amazon EKS | A local or self-hosted cluster: k3d, kind, minikube, k3s on a VM or home server… |
| Cluster size | Managed node group, at least 2 nodes | At least **1 control plane + 2 worker nodes** (needed to demo draining a node) |
| Database | Amazon RDS for PostgreSQL | PostgreSQL in the cluster (a StatefulSet with a volume, or an operator such as CloudNativePG), deployed by Argo CD |
| Image registry | Amazon ECR | GitHub Container Registry (GHCR) or Docker Hub |
| Entry point | AWS Load Balancer Controller → ALB | The cluster's ingress controller (for example Traefik, which ships with k3s/k3d), at a URL such as `http://taskflow.localhost` |
| What Terraform builds | VPC, EKS, RDS, ECR, IAM, Argo CD | The cluster itself (for example with the kind or k3d provider), namespaces, the DB secret, Argo CD |
| Cost | Roughly **US$10–15 per day** while it runs | Free |
| You need | An AWS account with a budget alert | A machine with **16 GB RAM** recommended (8 GB will struggle once the observability stack is running) |

Everything else (Docker, CI, Kustomize, Argo CD, observability, Demo Day) is the same on both paths.
Where a task differs, the milestone tables give both versions.

**Optional for either path:** buy a domain and serve TaskFlow on it over HTTPS with Route 53. This is
a stretch goal for bonus points, never a requirement (see [section 14](#14-stretch-goals-bonus)).

## 4. Learning outcomes

By the end, you can explain and demo:

1. How code moves from a `git push` to running pods with **no manual steps**.
2. How the infrastructure is built and destroyed **entirely with Terraform**.
3. How Kubernetes keeps the app healthy (probes, rollouts, autoscaling, disruption budgets).
4. How **GitOps** with Argo CD differs from "kubectl apply from a pipeline".
5. How to go from an alert → dashboard → log line → trace → root cause in **under 5 minutes**.

## 5. Rules & guardrails

- **No secrets in Git**, ever. A leaked key or password costs **10 points** and must be rotated immediately.
- **Every change to `main` goes through a pull request**, even though you work alone. Your PR history is
  part of your grade: you need at least one merged PR in **each** of the four areas
  (Docker/CI, Terraform, Kubernetes/Argo CD, observability).
- **No `kubectl apply` or `kubectl edit` on the application** after Argo CD is installed.
  If it isn't in Git, it doesn't exist.
- **Path A only, budget:** set an **AWS Budget alert at $50** on day one, and **destroy the environment
  at the end of every working session**.

## 6. Day 1 checklist

1. Create a **new GitHub repository**, push the contents of this pack to `main` and add your instructors
   as collaborators.
2. Run the app locally ([section 8](#8-run-it-locally-without-docker)) **before** writing any DevOps code.
   If you don't understand how the app behaves, you can't operate it.
3. Choose your deployment path ([section 3](#3-choose-your-deployment-path)) and write it in your README.
4. Write your branching and PR convention in your README.
5. **Path A:** create an AWS Budget alert at **$50** in the account you'll use.
   **Path B:** check your machine can run a 3-node cluster (create one, then delete it).
6. Open your first PR for the Week 1 tasks ([section 10](#10-milestones--deliverables)).

## 7. How the application works

```
Browser ──► Frontend (static files) ──/api/*──► Backend :3000 ──► PostgreSQL :5432
```

- The frontend calls the API with **relative URLs** (`/api/...`). It never knows where the backend lives.
  Whatever serves the frontend has to **forward `/api/*` to the backend**. In development Vite does this
  (see `app/frontend/vite.config.js`). In a container you'll need a web server such as Nginx to do it.
- On start-up the backend **creates the tables and seed data itself** (`app/backend/migrations/`).
  There is no separate migration step. It retries for about 30 seconds if the database isn't ready yet.
- The backend is **stateless**, so you can run as many replicas as you like.

### Backend configuration (environment variables)

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `3000` | HTTP port |
| `DATABASE_URL` | — | `postgres://user:password@host:5432/dbname` (**required**, this is a secret) |
| `DB_SSL` | `false` | Set to `true` for Amazon RDS |
| `APP_ENV` | `local` | Shown in the UI footer and in the logs (`dev`, `prod`, …) |
| `APP_VERSION` | `dev` | Shown in the UI footer. Set it to the Git commit SHA at build time |
| `LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `OTEL_ENABLED` | `true` | Set to `false` to switch tracing off |
| `OTEL_SERVICE_NAME` | `taskflow-backend` | Service name on traces and logs |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | Where traces go (an OpenTelemetry Collector, OTLP/HTTP) |

### Backend endpoints

| Endpoint | Use it for |
|----------|-----------|
| `GET /healthz` | **Liveness**: the process is up. Never touches the database |
| `GET /readyz` | **Readiness**: returns `503` when the database is unreachable |
| `GET /metrics` | **Prometheus** metrics (see below) |
| `GET /api/info` | Version, environment and hostname (pod name in Kubernetes) |
| `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/:id`, `GET /api/tasks/stats` | The business API |
| `GET /api/chaos?delay_ms=1200&error_rate=0.8` | Deliberately slow or failing requests, for testing your alerts |

### What the backend already gives you for observability

The developers built in the "observability contract". You have to collect it, store it and show it:

- **Metrics** on `/metrics`: `http_requests_total` and `http_request_duration_seconds` (labels: `method`,
  `route`, `status_code`), `taskflow_tasks{status}`, `taskflow_tasks_created_total{priority}`, plus
  Node.js runtime metrics. Every series has the label `app="taskflow-backend"`.
- **Logs**: one JSON object per line on **stdout** with `level`, `service`, `env` and, inside a request,
  `trace_id` and `span_id`. Nothing is written to log files.
- **Traces**: OTLP/HTTP to `$OTEL_EXPORTER_OTLP_ENDPOINT`, with spans for HTTP, Express and PostgreSQL queries.

### Frontend

- `npm run build` produces static files in `app/frontend/dist/`. That's all you need to serve.
- Serve them with any web server, and fall back to `index.html` for unknown paths (it's a single-page app).
- Forward `/api/` to the backend, keeping the `/api` prefix.

## 8. Run it locally (without Docker)

You need **Node.js 20+** and a **PostgreSQL 16** database.

```bash
# 1. A database: either install PostgreSQL with apt, or run it in a single container:
docker run -d --name taskflow-db -p 5432:5432 \
  -e POSTGRES_DB=taskflow -e POSTGRES_USER=taskflow -e POSTGRES_PASSWORD=taskflow postgres:16-alpine

# 2. Backend (terminal 1)
cd app/backend
npm install
export DATABASE_URL=postgres://taskflow:taskflow@localhost:5432/taskflow
npm run dev                      # API on http://localhost:3000, tracing off
curl localhost:3000/readyz       # {"status":"ready"}

# 3. Frontend (terminal 2)
cd app/frontend
npm install
npm run dev                      # UI on http://localhost:5173, /api is proxied to :3000
```

Useful backend commands:

```bash
npm test         # unit tests (no database needed), good for CI
npm run lint     # ESLint
npm start        # production mode, with OpenTelemetry tracing enabled
```

**Commit the `package-lock.json` files** that `npm install` creates. Your Dockerfiles and CI should then
use `npm ci` so that builds are reproducible.

## 9. Target architecture & repo layout

### Path A: AWS

```
Users ─► ALB ─► Frontend pods (React + Nginx) ─► Backend pods (Node.js) ─► RDS PostgreSQL
                         │                              │
                         └──────── EKS cluster ─────────┘
          Prometheus · Grafana · Loki · Tempo · OTel Collector · Argo CD (all in-cluster)
```

### Path B: your own cluster

```
Browser ─► Ingress controller ─► Frontend pods (React + Nginx) ─► Backend pods (Node.js) ─► PostgreSQL pod (+ volume)
                    │                                                                          │
                    └──────────────────── your cluster (≥ 1 control plane + 2 workers) ────────┘
          Prometheus · Grafana · Loki · Tempo · OTel Collector · Argo CD (all in-cluster)
```

### Suggested repo layout

You build everything except `app/`. This layout matches the milestones, but you can choose your own if
you explain it in your README:

```
.github/workflows/      CI, CD and Terraform pipelines
app/*/Dockerfile        one per tier
docker-compose.yml      the full local stack
infra/terraform/        Path A: bootstrap (state + OIDC) and env (VPC, EKS, RDS, ECR, …)
                        Path B: the cluster, namespaces, DB secret and Argo CD
k8s/                    Kustomize base + overlays (Path B also keeps its Postgres manifests here)
argocd/                 app-of-apps
observability/          dashboards as code, alert rules (PrometheusRule), collector config
scripts/                your Linux automation (smoke test, load test, tool installer)
docs/runbook.md         your incident runbook
```

## 10. Milestones & deliverables

Each task is finished only when its **"Done when…"** column is true and you can show it.
Where the paths differ, the task says **A:** (AWS) and **B:** (your own cluster).

### Week 1 — Build & containerise (Linux, Git/GitHub, Docker)

| # | Task | Done when… |
|---|------|------------|
| 1.1 | Create your repo and protect `main`: pull request required, CI checks must pass, no force pushes | A direct push to `main` is rejected |
| 1.2 | Write multi-stage Dockerfiles for frontend and backend | Images run as **non-root**; backend image < 200 MB |
| 1.3 | Write `docker-compose.yml` for the 3 tiers with a healthcheck on Postgres | `docker compose up` → app works at `localhost:8080` |
| 1.4 | Write `scripts/smoke-test.sh` (bash, `set -euo pipefail`) | Script exits non-zero when any tier is broken |
| 1.5 | Write `scripts/install-tools.sh` for a fresh Ubuntu VM | A clean VM gets every tool you use in one run, and a second run changes nothing |
| 1.6 | Write `scripts/load-test.sh <base-url> [normal\|errors\|slow] [seconds]` (bash, `set -euo pipefail`; plain `curl` is fine, or wrap `hey`/`k6`). `normal` calls the regular API, `errors` calls `/api/chaos?error_rate=0.8`, `slow` calls `/api/chaos?delay_ms=1200`. It prints the number of requests and failures | In `normal` mode it exits non-zero if **any** request failed; `errors` mode visibly produces 5xx responses |

### Week 1–2 — Pipelines & infrastructure (GitHub Actions, Terraform)

| # | Task | Done when… |
|---|------|------------|
| 2.1 | **CI workflow**: lint, test, build, Trivy scan on every PR | A PR with a CRITICAL CVE or failing test cannot merge |
| 2.2 | **Remote state with locking** for Terraform. **A:** bootstrap stack with an S3 bucket (native S3 locking, `use_lockfile = true`) and a GitHub OIDC role. **B:** any backend that locks, such as S3, HCP Terraform or the `pg` backend | State is not in Git or on one laptop only; no cloud access keys stored anywhere in GitHub |
| 2.3 | **Environment stack.** **A:** VPC (public/private/db subnets), EKS, RDS, ECR. **B:** the cluster (≥ 1 control plane + 2 workers) and namespaces | `terraform apply` from zero → working cluster; `terraform destroy` leaves nothing behind |
| 2.4 | **Terraform workflow** on PRs. **A:** `plan` posted as a PR comment, `apply` on merge behind a GitHub Environment approval. **B:** `fmt -check`, `validate`, `tflint` and a Trivy config scan on PRs (GitHub can't reach your cluster, so you run `apply` yourself) | Screenshot of the checks on a PR (**A:** plus the plan comment and approval gate) |
| 2.5 | **Lock down the database; DB password never committed.** **A:** RDS reachable **only** from EKS nodes (security-group rule). **B:** a `NetworkPolicy` so only backend pods can reach Postgres (check your CNI enforces it; k3s/k3d does) | The DB password is generated and stored as a Kubernetes Secret by Terraform; nothing else can open a connection to the database |

### Week 2 — Kubernetes & GitOps (Kubernetes, Argo CD)

| # | Task | Done when… |
|---|------|------------|
| 3.1 | Kustomize `base` + `dev` overlay: Deployments, Services, Ingress, ConfigMap. **A:** Ingress through the ALB. **B:** Ingress through your ingress controller, plus Postgres with a persistent volume | App reachable through its URL (**A:** the ALB address; **B:** e.g. `http://taskflow.localhost`) |
| 3.2 | Readiness/liveness probes, resource requests/limits, HPA, PDB, `securityContext` | `kubectl rollout restart` causes **zero** failed requests while `scripts/load-test.sh <url> normal` runs |
| 3.3 | Install Argo CD with Terraform; **app-of-apps** pattern | Only `root-app.yaml` is ever applied by hand |
| 3.4 | **CD workflow**: build and push images tagged with the commit SHA (**A:** ECR via OIDC; **B:** GHCR with `GITHUB_TOKEN`), then commit the new tag to the overlay | Merging a UI change shows up in the browser with no human action |
| 3.5 | Demonstrate **self-heal** and **rollback** | Delete a Deployment → Argo CD restores it; revert a bad commit → previous version returns |

### Week 3 — Observability (Prometheus, Grafana, Loki, OpenTelemetry)

| # | Task | Done when… |
|---|------|------------|
| 4.1 | Deploy kube-prometheus-stack via Argo CD; scrape the backend with a `ServiceMonitor` | Backend target is `UP` in Prometheus |
| 4.2 | Deploy Loki + OTel Collector (DaemonSet) via Argo CD | Backend logs searchable in Grafana with `{service_name="taskflow-backend"}` |
| 4.3 | Deploy Tempo; backend sends traces via OTLP | A request trace shows Express **and** PostgreSQL spans |
| 4.4 | Dashboard **as code** (JSON in Git, loaded by the Grafana sidecar): request rate, error %, p95 latency, tasks by status, logs panel | Dashboard survives deleting the Grafana pod |
| 4.5 | Alert rules (`PrometheusRule` in `observability/`): backend down, error rate > 5 %, p95 > 500 ms, each linked to the runbook | `scripts/load-test.sh <url> errors` fires `TaskflowHighErrorRate` |
| 4.6 | Log ↔ trace correlation | Click a `trace_id` in Loki → trace opens in Tempo |

## 11. Things that catch people out

**Both paths**

- The backend needs **two different probes**. Don't point liveness at `/readyz`, or a database blip
  will restart every pod.
- `DATABASE_URL` holds a password, so it belongs in a Kubernetes **Secret** created outside Git
  (for example by Terraform), never in a ConfigMap or a committed file.
- Once Argo CD is running, **don't `kubectl apply` the app by hand**. Change Git instead.

**Path A: AWS**

- RDS needs `DB_SSL=true`.
- Load balancers and volumes created by Kubernetes are **not** in your Terraform state. Delete them before
  `terraform destroy`, or the VPC deletion will hang (and you'll keep paying).

**Path B: your own cluster**

- Your cluster has to pull images from your registry: make the GHCR packages public, or have Terraform
  create an `imagePullSecret`.
- Argo CD pulls from GitHub, so it works from a laptop, but it needs read access to your repo
  (a public repo, or a deploy key or token stored as a Secret created outside Git).
- kind and k3d need port mappings to reach the ingress from your browser. Set them when you create the cluster.
- Your laptop is the whole data centre: if Prometheus or Loki keep getting `OOMKilled`, lower their
  retention and resource requests rather than adding more nodes.

## 12. Demo Day

15 minutes each, plus 5 minutes of Q&A.

1. **Architecture** (2 min): one diagram, explain every arrow.
2. **Live change** (4 min): open a PR changing the UI, show CI checks, merge, watch Argo CD roll it out.
3. **Break it** (5 min): the instructor picks a failure, for example a bad image tag, the database cut off
   (**A:** the DB security-group rule removed; **B:** a NetworkPolicy change that blocks Postgres),
   `/api/chaos?error_rate=0.8` traffic, or a node drained. Detect it from an alert, diagnose it with
   dashboard → logs → trace, and fix it **through Git**.
4. **Lessons learned** (2 min): one thing you'd do differently and one cost or resource you cut.
5. **Teardown proof** (2 min): show `terraform destroy` completing (**A:** plus the empty AWS console),
   live or as a recording.

## 13. Grading rubric (100 points)

| Area | Points | Full marks when… |
|------|:------:|------------------|
| Linux & scripting | 5 | Scripts are idempotent, use `set -euo pipefail`, and are used by the pipelines or Makefile |
| Git & GitHub workflow | 10 | Protected `main`, every change through a meaningful PR, clean commit history |
| Docker | 10 | Multi-stage, non-root, small images, healthchecks, compose works first time |
| GitHub Actions | 15 | CI gates merges; CD is fully automated; no static cloud keys (OIDC on Path A); caching used |
| Terraform & infrastructure | 20 | Remote state + locking, modules, least-privilege access to the database, no secrets in Git, clean destroy |
| Kubernetes | 10 | Probes, resources, HPA, PDB, security contexts, overlays; zero-downtime rollout proven |
| Argo CD / GitOps | 10 | App-of-apps, automated sync with prune + self-heal, rollback demonstrated |
| Observability | 15 | Metrics, logs **and** traces correlated in Grafana; alerts fire and link to the runbook |
| Documentation & demo | 5 | README lets a stranger deploy it; runbook is useful; demo is clear and on time |
| **Total** | **100** | |

**Bonus (up to +10):** any stretch goal from [section 14](#14-stretch-goals-bonus), done properly.

## 14. Stretch goals (bonus)

All of these are **optional**. Nobody loses points for skipping them.

### Your own domain with Route 53 (optional, either path)

If you're able to buy a domain, serving TaskFlow on a real name over HTTPS is a great finish:

- Register the domain in the **Route 53 console**. Registration is a yearly, non-refundable payment
  (the price depends on the TLD), and Route 53 creates a hosted zone for it (about US$0.50 a month).
- In Terraform, look the zone up with a `data "aws_route53_zone"` block instead of creating it, so
  `terraform destroy` never deletes it and your name servers stay the same.
- **Path A:** issue an ACM certificate with DNS validation, point a record at the ALB (by Terraform or
  ExternalDNS) and redirect HTTP → HTTPS on the ALB.
- **Path B:** if your cluster is reachable from the internet, point a record at it and use cert-manager
  with a DNS-01 challenge against Route 53 for a Let's Encrypt certificate.

### Other stretch goals

- **Secrets**: External Secrets Operator pulling the DB credentials from a secret store
  (AWS Secrets Manager on Path A; Vault or similar on Path B).
- **Prod promotion**: a workflow that opens a PR copying the tested tag from `dev` to `prod`.
- **Progressive delivery**: Argo Rollouts canary gated on the Prometheus error-rate query.
- **Integration tests**: run the backend tests against a Postgres service container in CI.
- **Loki on object storage**: replace filesystem storage with S3 using IRSA / EKS Pod Identity
  (Path A) or MinIO (Path B).
- **Alert routing**: Alertmanager → Slack or email.
- **Least privilege (Path A)**: split the GitHub OIDC role into `ecr-push` and `terraform` roles.
- **Cost or capacity dashboard**: Path A: tag everything and show the daily cost with AWS Cost Explorer
  or Infracost on PRs. Path B: show cluster CPU/memory requests against capacity.

## 15. Submission checklist

- [ ] Repo link (instructors added as collaborators)
- [ ] README with your chosen path, architecture diagram and deploy instructions (replace this file
      with your own, so a stranger could deploy your project from it)
- [ ] Screenshots: CI run, Terraform PR checks (Path A: the plan comment), Argo CD app tree (all green),
      Grafana dashboard, a fired alert, a trace
- [ ] `docs/runbook.md` with an entry for every alert
- [ ] Proof of teardown (`terraform destroy` output)

## 16. Getting help

1. Check the logs first (`docker logs`, `kubectl logs`, then Grafana).
2. Search the cohort channel: a classmate may have hit it already.
3. Ask in the cohort channel with **what you ran, what you expected and the exact error**.
4. Office hours with the instructors: see the cohort calendar.

Good luck, and ship it! 🚀
