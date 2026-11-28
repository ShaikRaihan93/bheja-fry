# Sign in with Google and phone OTP

Bheja Fry supports three ways to sign in. All of them return the same JWT (`{ token, user }`), so everything after login is unchanged.

| Method | Web | Android |
|---|---|---|
| Email + password | ✅ (existing) | ✅ (existing) |
| **Google** | Google Identity Services button | Google Sign-In (Play services) |
| **Phone OTP** | +91 phone → 6-digit SMS code | same |

"Login" and "registration" are one step for Google and phone: the first successful sign-in creates the account.

## API

### `GET /api/auth/config` (public)
```json
{ "googleClientId": "1234-abc.apps.googleusercontent.com" | null,
  "phoneOtp": true, "otpDevMode": true }
```
- `googleClientId` null → hide the Google button.
- `otpDevMode` true → the server doesn't send SMS; `otp/request` returns the code as `devCode` so you can test. **Never on in production.**

### `POST /api/auth/google` (public)
Body `{ "idToken": "<Google ID token>" }` → `{ token, user, created: bool }`

The server verifies the token's signature (Google's public keys), issuer (`accounts.google.com`), audience (one of `GOOGLE_CLIENT_IDS`), expiry, and `email_verified`. Then:
1. A user with this Google account id (`sub`) exists → log in.
2. Else a user with the same email exists → link Google to that account and log in.
3. Else → create a user (name and email from Google, no password).

Errors: `400 BAD_REQUEST` (missing token), `401 GOOGLE_INVALID` (bad or expired token, wrong audience, unverified email), `503 GOOGLE_DISABLED` (no client id configured).

### `POST /api/auth/otp/request` (public)
Body `{ "phone": "9876543210" | "+919876543210" }`. A 10-digit number is treated as Indian (+91).
→ `{ "phone": "+919876543210", "expiresInSec": 300, "resendInSec": 30, "devCode": "123456" (dev mode only) }`

Limits: 1 code per 30 s per number, 5 per hour per number. Errors: `400 PHONE_INVALID`, `429 OTP_TOO_SOON` (with `retryInSec`), `429 OTP_LIMIT`.

### `POST /api/auth/otp/verify` (public)
Body `{ "phone": "...", "code": "123456", "name": "Asha" (only needed for new accounts) }` → `{ token, user, created }`

- Codes expire after 5 minutes and allow 5 wrong tries; then you must request a new one.
- New number and no `name` → `400 NAME_REQUIRED`. The code is **not** used up, so the app asks for a name and calls verify again with the same code.
- Errors: `400 OTP_INVALID` (wrong code, with `attemptsLeft`), `400 OTP_EXPIRED` (expired, used up, or too many tries).

### `PATCH /api/me`
Body `{ "name": "New name" }` → `user`. Lets phone users fix their name later.

`user` gains `phone` (E.164 or null) and `authMethods`, e.g. `["password", "google", "phone"]`. `email` can be null for phone-only accounts.

## Configuration

| Env var | Meaning |
|---|---|
| `GOOGLE_CLIENT_IDS` | Comma-separated OAuth client ids accepted as token audience. **First = Web client id** (used by the web button and by Android's `requestIdToken`). |
| `OTP_DEV_MODE` | `true` (default locally): no SMS, code returned as `devCode` and logged. **Set `false` in production.** |
| `SMS_PROVIDER` | `twilio` (built in) when `OTP_DEV_MODE=false` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Twilio credentials and sender number |

### Creating the Google client ids (free, about 10 minutes)
1. https://console.cloud.google.com → create a project ("Bheja Fry").
2. **APIs & Services → OAuth consent screen**: External, app name "Bheja Fry", your support email, then add yourself as a test user while in testing.
3. **Credentials → Create credentials → OAuth client ID → Web application**: add Authorized JavaScript origins `http://localhost:9087` (and your real https domain later). Copy the client id; this goes **first** in `GOOGLE_CLIENT_IDS`.
4. **Create OAuth client ID → Android**: package `com.bhejafry.app` and the SHA-1 of your signing key. For debug builds: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`. (Android doesn't need its id in `GOOGLE_CLIENT_IDS`, but it must exist in the same project.)
5. Put `GOOGLE_CLIENT_IDS=<web client id>` in `.env`, then `docker compose --profile app up -d`.

Google only allows the web button on `localhost` or **https** origins, so the web button won't work at `http://192.168.1.6:9087`. The Android app works with any server address.

### SMS in production (India)
Commercial SMS to Indian numbers needs **DLT registration** (TRAI): register your business as the "principal entity", plus a sender ID and an OTP message template, through your SMS provider. Twilio, MSG91 and others guide you through it. Until then, keep `OTP_DEV_MODE=true` for testing.
