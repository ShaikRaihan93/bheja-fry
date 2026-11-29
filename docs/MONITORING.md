# Monitoring

Everything here is **off until configured**, so local and CI runs send nothing anywhere.

## Error tracking (Sentry)

Create a Sentry organisation with three projects (Spring Boot, Browser JavaScript, Android) and set:

| Where | Setting | Effect |
|---|---|---|
| Server | `SENTRY_DSN` | Unhandled errors (every `500`), and anything logged at `ERROR`, become Sentry events. `4xx` API errors are not sent. |
| Server | `SENTRY_WEB_DSN` | The web app and game pages load the Sentry browser SDK (from `browser.sentry-cdn.com`) and report JavaScript errors. The DSN is public by design and is served by `GET /api/auth/config`. |
| Server | `SENTRY_ENVIRONMENT` | `production`, `staging`… (default `local`) |
| Android build | `-PbhejaSentryDsn=…` or env `SENTRY_DSN_ANDROID` | Crashes and ANRs from the app. Debug builds report as `debug`, release builds as `production`. |

Privacy: `send-default-pii` is off everywhere, so no IP addresses, cookies, request bodies, user names or emails are sent.
Performance tracing is off (`SENTRY_TRACES_SAMPLE_RATE=0`); raise it (e.g. `0.1`) if you want it.
The CSP already allows the Sentry CDN and `*.ingest.sentry.io`.

In Sentry, add an **alert rule** per project ("a new issue is created" → email/Slack) so errors reach you.

## Uptime alerts

The health endpoint is `GET /actuator/health` → `{"status":"UP"}` (public, no data). Docker Compose also uses it as the app's healthcheck.

1. **GitHub Actions** ([.github/workflows/uptime.yml](../.github/workflows/uptime.yml)): every 10 minutes, three tries.
   Set the repository secret `UPTIME_URL` (e.g. `https://bhejafry.example.com`). A failed check fails the run, so GitHub emails you;
   set `ALERT_WEBHOOK_URL` (Slack or Discord incoming webhook) to get a chat message too.
   GitHub can delay scheduled runs, and it can't reach a server that's only on your home Wi-Fi.
2. **For minute-level alerts**, also add a free external monitor (UptimeRobot, Better Stack or Freshping) for the same URL,
   checking every 1–5 minutes, with email/SMS/Slack alerts.
