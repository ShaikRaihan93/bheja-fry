// Browser error tracking. Loads the Sentry SDK only when the server has a web DSN configured (SENTRY_WEB_DSN).
// No personal data: no user email/name, no IPs; only the error, page and app version.
const SDK = 'https://browser.sentry-cdn.com/7.119.0/bundle.min.js';
let started = false;

export async function startMonitoring() {
  if (started) return;
  started = true;
  try {
    if (location.hostname === 'appassets.androidplatform.net') return;   // Android WebView: the app's own SDK covers it
    const cfg = await fetch('/api/auth/config').then((r) => (r.ok ? r.json() : null));
    if (!cfg?.sentryDsn) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SDK; s.crossOrigin = 'anonymous'; s.onload = resolve; s.onerror = reject;
      document.head.append(s);
    });
    window.Sentry?.init({
      dsn: cfg.sentryDsn,
      environment: cfg.environment || 'local',
      sendDefaultPii: false,
      tracesSampleRate: 0,
      // drop noise from browser extensions
      denyUrls: [/extensions\//i, /^chrome:\/\//i, /^moz-extension:\/\//i],
    });
  } catch (_) { /* monitoring must never break the app */ }
}
