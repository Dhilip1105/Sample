# Nexus Task Tracker
A standalone sandbox for DevOps Nexus. Node.js 22+, no runtime npm dependencies, no database or credentials. Tasks are in memory and reset on restart. Intended for local development only: no user authentication. Do not expose it publicly.

## 1. Run locally (PowerShell)
From the extracted folder:
```powershell
node --version
npm test
$env:ENABLE_DEMO_ERRORS='true'
npm start
```
Open http://localhost:3000. Add, complete and delete tasks. Click Simulate server error to emit a real HTTP 500 and a structured ERROR log with an explicitly simulated database timeout. Health stays HTTP 200. No real database is contacted. Demo errors are disabled by default outside the supplied Kubernetes manifest.

## 2. GitHub
Create a new empty repository named `nexus-sample-app` (do not initialize with README). Run inside this folder:
```powershell
git init -b main
git add .
git commit -m "Initial Nexus sample application"
git remote add origin https://github.com/YOUR_USERNAME/nexus-sample-app.git
git push -u origin main
```
Replace YOUR_USERNAME with your GitHub username. Use your own Git authentication. Register this repository and branch `main` as a new project in DevOps Nexus. Do not overwrite Project 1.

## 3. Jenkins
Create a separate Pipeline job `nexus-sample-app` if your existing dashboard supports selecting a project-specific job; otherwise inspect its job mapping before running any builds. Configure Pipeline script from SCM, Git, the new repository URL, branch `*/main`, script path `Jenkinsfile`. Agent must have Node.js 22+, npm, Git, Docker, and (for deployment) kubectl and Minikube on PATH, with access to the same Docker daemon and Minikube context. A private repository requires an existing Jenkins credential. The file handles Windows and Unix agents. First build: both parameters false. It checks out, tests and builds a uniquely tagged local image. To intentionally fail the sample build, select SIMULATE_BUILD_FAILURE. To deploy, select DEPLOY_TO_MINIKUBE with failure false. No registry push is performed. The deploy script targets the existing `minikube` profile/context and default namespace. Do not run the dashboard's existing job unless it is mapped to this sample repository. Jenkins pipeline syntax and agent permissions must be verified on your Jenkins instance.

## 4. Docker manual verification (alternative to Jenkins)
```powershell
docker build -t nexus-sample-app:local .
docker run -d --name nexus-sample-app -p 127.0.0.1:3001:3000 -e ENABLE_DEMO_ERRORS=true nexus-sample-app:local
Invoke-RestMethod http://localhost:3001/health
docker logs nexus-sample-app
```
Open http://localhost:3001. Use this only for a separate Docker test, not as a prerequisite to Kubernetes. Stop/remove only this named demo container when finished: `docker stop nexus-sample-app` then `docker rm nexus-sample-app`.

## 5. Kubernetes manual verification (alternative to Jenkins deployment)
```powershell
minikube status
kubectl config current-context
docker build -t nexus-sample-app:local .
node scripts/deploy.js nexus-sample-app:local
kubectl --context minikube -n default get pods -l app=nexus-sample-app
kubectl --context minikube -n default get svc nexus-sample-app
kubectl --context minikube -n default port-forward svc/nexus-sample-app 3002:3000
```
Open http://localhost:3002 while port-forward runs. Health and readiness probes are configured. The script loads the local image before applying the manifest, and waits for rollout. For subsequent releases use distinct image tags (as Jenkins does) so the deployment rolls out the updated image. Existing cluster and other workloads are not changed. To remove only this sample deployment and service, after verifying names and context: `kubectl --context minikube -n default delete -f k8s/app.yaml`.

## 6. End-to-end error testing
Use the Kubernetes-hosted UI to create tasks and simulate a few server errors (e.g. 3–5, or as required by the existing incident rules). Verify the raw logs first:
```powershell
kubectl --context minikube -n default logs -l app=nexus-sample-app --tail=50
```
Then check the new project in DevOps Nexus. Its collector must associate this workload with that project; inspect the actual existing project label, namespace, job and container naming rules. The manifest uses a neutral `app=nexus-sample-app` label, not a guessed Nexus-specific project ID. If Nexus creates its own deployment, use that actual workload instead of the supplied manifest; configure port 3000 and ENABLE_DEMO_ERRORS=true if supported. Do not duplicate deployments or change global collector rules merely to make the test pass.

Expected ERROR pattern: `DEMO_DATABASE_CONNECTION_FAILED: simulated database connection timeout`. Verify collection, Drain3 processing, incident creation if the actual detection threshold is met, fresh AI analysis, and notification delivery. Notification arrival depends on backend collection/detection and UI polling. Existing incidents may be deduplicated. AI should correctly identify this as a simulated failure; there is no actual MongoDB or other database to repair. Check backend/database health during AI inference. A controlled HTTP 500 does not cause pod restarts or a Kubernetes Warning event by itself. Use the existing failing sample workload for CrashLoopBackOff testing if appropriate.

## 7. Metrics
`GET /metrics` exposes `sample_http_requests_total`, `sample_tasks`, and `sample_uptime_seconds`. The manifest includes scrape annotations, but Prometheus Operator installations may require a ServiceMonitor or existing scrape configuration. Configure only if needed using your actual Prometheus selector rules. Dashboard charts may show Kubernetes metrics rather than these custom metrics until configured.

## API
- GET / — UI
- GET /health, /ready — liveness/readiness JSON
- GET /api/tasks — list
- POST /api/tasks — create with `{"title":"Example"}`
- PATCH /api/tasks/{id} — update with `{"done":true}`
- DELETE /api/tasks/{id} — delete
- POST /api/demo/error — intentional HTTP 500 if enabled, otherwise 403
- GET /metrics — Prometheus exposition

## Verification scope
Run `npm test` for five HTTP integration tests (health/UI, CRUD, validation, controlled error/logging/metrics, disabled error endpoint). These passed with Node.js 22 in the authoring environment. Docker, Jenkins, Minikube, real browser interaction, and integration with your existing dashboard were not executed in that environment. The supplied files are starting configurations, not proof of deployment on your machine.
