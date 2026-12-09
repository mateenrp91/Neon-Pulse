# Nomora performance and load testing

## Android UI / exploratory QA
The `Nomora AI testers` workflow builds an emulator APK and explores it with persona agents. It supports up to 20 parallel phone personas in the upstream framework. For Android, enable `replay_path` to compile an agent's discovered path into a Maestro replay. This gives exploratory coverage plus repeatable regression replay.

Maestro is already installed by that workflow when replay is enabled; no separate paid device cloud is required for the current CI setup.

## API load testing (k6)
Run `.github/workflows/nomora-load-test.yml` manually against a disposable staging environment only. It ramps to the selected peak (up to 1,000 virtual users) and exercises only read-only API routes:
- `GET /api/health` (includes a database health probe)
- `GET /api/config/progression`
- `GET /api/leaderboards/weekly?category=overall`

The workflow rejects hostnames that do not contain `staging`, `stage`, `test`, or `dev`, and requires an explicit staging confirmation. Do not point it at production or third-party services.

### Important interpretation
The Express API currently applies a global per-IP limit of 120 requests/minute to `/api`. GitHub's single load runner sends traffic from a small number of source IPs, unlike 1,000 geographically distributed phones. A rise in HTTP 429 responses may therefore show the configured rate limiter, not the server's raw capacity. A true 1,000-client production-capacity test needs distributed load generators and a staging rate-limit policy that models real client IP distribution.

The k6 run uses virtual users, not 1,000 physical Android devices. It measures backend API capacity, not game frame rate, touch responsiveness, or ad delivery. Tapsell/advertising endpoints are intentionally excluded.

## Cost and safety
Maestro and k6 are open-source. GitHub Actions usage and any LLM provider calls may still be subject to account quotas or provider charges. The k6 workflow itself does not call an LLM.
