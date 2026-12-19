# TaskFlow Runbook

Extend this runbook as part of the capstone. Each alert in your `PrometheusRule` (in `observability/`) links here.

## TaskflowBackendDown
**Meaning:** Prometheus has no healthy backend targets.

1. `kubectl -n taskflow-dev get pods -l app.kubernetes.io/name=taskflow-backend`
2. Pods in `CrashLoopBackOff`? → `kubectl logs <pod> --previous`
3. Pods `Running` but not `Ready`? → readiness probe failing → the database is unreachable.
   - Check the secret exists: `kubectl -n taskflow-dev get secret taskflow-db`
   - Path A (AWS): check RDS status in the AWS console and the `taskflow-dev-db` security group.
   - Path B (own cluster): check the Postgres pod is `Running` and its volume is bound, then check the NetworkPolicy still lets backend pods reach it: `kubectl -n taskflow-dev get pods,pvc,networkpolicy`
4. Check Argo CD: is the `taskflow-dev` app `Degraded` or `OutOfSync`? Was there a recent deploy? Roll back with `argocd app rollback taskflow-dev` or revert the commit.

## TaskflowHighErrorRate
**Meaning:** more than 5% of requests return 5xx over 5 minutes.

1. Grafana → *TaskFlow - Service Overview* → which **route** is failing?
2. Logs panel → filter `| json | level="error"` → open a `trace_id` → see which span failed in Tempo.
3. Correlate with the last deploy (Argo CD history / `git log k8s/overlays/dev`).
4. Mitigate first (rollback), then investigate.

## TaskflowHighLatency
**Meaning:** p95 latency above 500 ms over 5 minutes.

1. Latency panel → is it every route or one?
2. Tempo → search `service.name=taskflow-backend` with `duration > 500ms` → is the time in `pg` spans (database) or in the app?
3. Check CPU throttling / HPA: `kubectl -n taskflow-dev get hpa`
4. Check database CPU and connections: CloudWatch for RDS (Path A), or the Postgres pod's CPU in Grafana (Path B).
