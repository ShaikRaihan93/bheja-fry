#!/usr/bin/env python3
"""Bheja Fry API QA suite. Standard library only.

    python3 qa/api_qa.py [base_url]          # default http://localhost:9087

Needs BILLING_DEV_MODE=true on the server (the default locally). Creates throwaway users
(qa-<random>@bheja.test). Exits 1 if any check fails.
"""
import json
import random
import string
import sys
import urllib.error
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:9087").rstrip("/")
RUN = "".join(random.choices(string.ascii_lowercase + string.digits, k=6))
passed, failed = 0, []

SCORED = {"FOCUS", "MEMORY", "MATH", "LANGUAGE", "EXECUTIVE"}
SKILLS = {"ATTENTION", "WORKING_MEMORY", "SPEED", "FLEXIBILITY", "PROBLEM_SOLVING", "VERBAL"}
TIERS = {"Kaccha", "Tadka", "Crispy", "Masaledar", "Bheja Master"}


def req(method, path, body=None, token=None, raw=False, headers=None):
    url = path if path.startswith("http") else BASE + path
    data = None if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode())
    h = {"Content-Type": "application/json", **(headers or {})}
    if token:
        h["Authorization"] = "Bearer " + token
    r = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(r, timeout=20) as res:
            status, text, hdrs = res.status, res.read().decode("utf-8", "replace"), dict(res.headers)
    except urllib.error.HTTPError as e:
        status, text, hdrs = e.code, e.read().decode("utf-8", "replace"), dict(e.headers)
    if raw:
        return status, text, hdrs
    try:
        return status, json.loads(text) if text else None
    except ValueError:
        return status, text


def check(name, cond, detail=""):
    global passed
    if cond:
        passed += 1
    else:
        failed.append(f"{name} {detail}".strip())
        print(f"  FAIL  {name} {detail}")


def section(title):
    print(f"\n== {title}")


def register(tag, name="QA User"):
    email = f"qa-{RUN}-{tag}@bheja.test"
    s, b = req("POST", "/api/auth/register", {"name": name, "email": email, "password": "password123"})
    assert s == 200, f"register {tag}: {s} {b}"
    return b["token"], email


def start(token, gid):
    return req("POST", f"/api/play/{gid}/start", {}, token)


def finish(token, sid, score, acc, ms=60000, stats=None):
    return req("POST", f"/api/play/sessions/{sid}/finish", {"score": score, "accuracy": acc, "durationMs": ms, "stats": stats or {}}, token)


# ---------------------------------------------------------------- health + static
section("Health and static pages")
s, b = req("GET", "/actuator/health")
check("health UP", s == 200 and b.get("status") == "UP", str(b))
for page in ["/", "/play.html", "/css/tokens.css", "/css/app.css", "/css/play.css", "/js/app.js", "/js/play.js", "/js/game-kit.js", "/brand/logo-horizontal.png", "/brand/site.webmanifest", "/fonts/inter-latin-4.woff2"]:
    s, _, h = req("GET", page, raw=True)
    check(f"static {page}", s == 200, str(s))
s, _, h = req("GET", "/", raw=True)
check("CSP header on pages", "default-src 'self'" in h.get("Content-Security-Policy", ""))
check("static files revalidate (no-cache)", "no-cache" in h.get("Cache-Control", ""), h.get("Cache-Control", ""))

# ---------------------------------------------------------------- auth
section("Auth")
s, b = req("POST", "/api/auth/register", {"name": "X", "email": "not-an-email", "password": "password123"})
check("register rejects bad email", s == 400 and b.get("error") == "VALIDATION", f"{s} {b}")
s, b = req("POST", "/api/auth/register", {"name": "X", "email": f"qa-{RUN}-short@bheja.test", "password": "short"})
check("register rejects short password", s == 400, f"{s}")
s, b = req("POST", "/api/auth/register", {"email": f"qa-{RUN}-noname@bheja.test", "password": "password123"})
check("register requires name", s == 400, f"{s}")
s, b = req("POST", "/api/auth/register", b"{not json")
check("malformed JSON gives 400", s == 400, f"{s}")

tA, emailA = register("a", "Asha QA")
s, b = req("POST", "/api/auth/register", {"name": "X", "email": emailA.upper(), "password": "password123"})
check("duplicate email (any case) gives 409", s == 409 and b.get("error") == "EMAIL_TAKEN", f"{s} {b}")
s, b = req("POST", "/api/auth/login", {"email": emailA.upper(), "password": "password123"})
check("login is case-insensitive on email", s == 200 and b.get("token"), f"{s}")
check("login returns user without password hash", s == 200 and "passwordHash" not in b["user"] and "$2a$" not in json.dumps(b["user"]))
check("user lists its sign-in methods", b["user"].get("authMethods") == ["password"] and "phone" in b["user"], str(b["user"]))
s, b = req("POST", "/api/auth/login", {"email": emailA, "password": "wrong-password"})
check("wrong password gives 401", s == 401 and b.get("error") == "BAD_CREDENTIALS", f"{s} {b}")
s, b = req("POST", "/api/auth/login", {"email": f"qa-{RUN}-nobody@bheja.test", "password": "password123"})
check("unknown email gives the same 401", s == 401 and b.get("error") == "BAD_CREDENTIALS", f"{s}")

tT, emailT = register("throttle")
codes = [req("POST", "/api/auth/login", {"email": emailT, "password": "bad-password"})[0] for _ in range(9)]
check("9th failed login is throttled (429)", codes[-1] == 429, str(codes))
s, _ = req("POST", "/api/auth/login", {"email": emailT, "password": "password123"})
check("throttled account stays locked even with the right password", s == 429, f"{s}")

for path in ["/api/me", "/api/games", "/api/daily", "/api/stats", "/api/journal?kind=x"]:
    s, b = req("GET", path)
    check(f"{path} needs a token", s == 401 and b.get("error") == "UNAUTHORIZED", f"{s}")
s, _ = req("GET", "/api/me", token="garbage.token.here")
check("garbage token gives 401", s == 401)
s, _ = req("GET", "/api/me", token=tA[:-4] + "abcd")
check("tampered token gives 401", s == 401)
s, b = req("GET", "/api/nope", token=tA)
check("unknown API route gives JSON 404", s == 404 and isinstance(b, dict) and b.get("error") == "NOT_FOUND", f"{s} {b}")

# ---------------------------------------------------------------- onboarding
section("Onboarding and daily picks")
s, me = req("GET", "/api/me", token=tA)
check("new user not onboarded", s == 200 and me["onboarded"] is False and me["goals"] == [] and me["premium"] is False)
s, b = req("POST", "/api/me/goals", {"goals": [], "adhdMode": False}, tA)
check("empty goals rejected", s == 400, f"{s}")
s, b = req("POST", "/api/me/goals", {"goals": ["NOPE", "MIND"], "adhdMode": False}, tA)
check("only invalid goals rejected (MIND is not a goal)", s == 400, f"{s}")
for bad in [{"goals": 3}, {"goals": "MATH"}, {"goals": [1, 2]}, {"goals": None}, {}]:
    s, b = req("POST", "/api/me/goals", bad, tA)
    check(f"malformed goals {bad} give 400, not 500", s == 400, f"{s} {b}")
s, me = req("POST", "/api/me/goals", {"goals": ["MATH", "LANGUAGE", "MATH", "BOGUS"], "adhdMode": False}, tA)
check("goals saved, deduplicated, invalid dropped", s == 200 and me["goals"] == ["MATH", "LANGUAGE"] and me["onboarded"] is True, str(me))

s, daily = req("GET", "/api/daily", token=tA)
ids = [g["id"] for g in daily["games"]]
cats = [g["category"] for g in daily["games"]]
check("3 daily games", s == 200 and len(ids) == 3 and daily["total"] == 3, str(daily)[:200])
check("daily games are from 3 different categories", len(set(cats)) == 3, str(cats))
check("daily games never include Mind Kitchen", "MIND" not in cats)
check("daily games never include Brain Exercises", "MOVE" not in cats)
check("daily games are unlocked + todayPick", all(g["unlocked"] and g["todayPick"] for g in daily["games"]))
check("daily picks are stable", [g["id"] for g in req("GET", "/api/daily", token=tA)[1]["games"]] == ids)

s, games = req("GET", "/api/games", token=tA)
check("35 entries in the catalogue (30 games + 5 Brain Exercises)", s == 200 and len(games) == 35, str(len(games)))
byid = {g["id"]: g for g in games}
check("game ids unique", len(byid) == 35)
check("every game has name, category, description, skills list",
      all(g["name"] and g["category"] and g["description"] and isinstance(g["skills"], list) for g in games))
mind = [g for g in games if g["category"] == "MIND"]
check("5 Mind Kitchen tools, all unlocked for free users", len(mind) == 5 and all(g["unlocked"] for g in mind))
moves = [g for g in games if g["category"] == "MOVE"]
check("5 Brain Exercises, all unlocked and unscored for free users", len(moves) == 5 and all(g["unlocked"] and g["unscored"] for g in moves))
locked = [g for g in games if not g["unlocked"]]
check("free user: exactly 30 - 3 - 5 = 22 locked games", len(locked) == 22, str(len(locked)))
check("unscored tools flagged", {g["id"] for g in games if g["unscored"]} == {"thought-record", "box-breathing", "grounding-54321", "focus-sprint",
      "finger-taps", "fist-point", "thumb-point", "index-pinky", "nose-ear"})

tADHD, _ = register("adhd")
req("POST", "/api/me/goals", {"goals": ["LANGUAGE"], "adhdMode": True}, tADHD)
cats = [g["category"] for g in req("GET", "/api/daily", token=tADHD)[1]["games"]]
check("ADHD mode: 2 picks from Focus/Memory/Executive + 1 from the user's other goal",
      sorted(cats).count("LANGUAGE") == 1 and len(set(cats) & {"FOCUS", "MEMORY", "EXECUTIVE"}) == 2, str(cats))
tADHD2, _ = register("adhd2")
req("POST", "/api/me/goals", {"goals": ["FOCUS"], "adhdMode": True}, tADHD2)
cats = [g["category"] for g in req("GET", "/api/daily", token=tADHD2)[1]["games"]]
check("ADHD mode with only ADHD goals: all 3 from Focus/Memory/Executive", set(cats) == {"FOCUS", "MEMORY", "EXECUTIVE"}, str(cats))

# ---------------------------------------------------------------- play
section("Playing")
s, b = start(tA, locked[0]["id"])
check("locked game gives 403 LOCKED", s == 403 and b.get("error") == "LOCKED", f"{s} {b}")
s, b = start(tA, "no-such-game")
check("unknown game gives 404", s == 404, f"{s}")
s, b = start(tA, "../etc")
check("path-ish game id rejected", s in (400, 404), f"{s}")

g0, g1, g2 = ids
s, sess = start(tA, g0)
check("start a daily game", s == 200 and sess["level"] == 1 and sess["sessionId"] and isinstance(sess["seed"], int), str(sess))
check("start returns game info", sess.get("game", {}).get("id") == g0)
s, r = finish(tA, sess["sessionId"], 999, 0.95)
check("finish: level up on >=85% accuracy", s == 200 and r["levelBefore"] == 1 and r["levelAfter"] == 2, str(r))
check("finish: first score is a personal best", r["isBest"] is True and r["best"] == 999)
check("finish: daily progress 1/3", r["daily"] == {"done": 1, "total": 3}, str(r["daily"]))
check("finish: nextGameId is another unplayed pick", r["nextGameId"] in (g1, g2), str(r["nextGameId"]))
s, b = finish(tA, sess["sessionId"], 999, 0.95)
check("finishing twice gives 409", s == 409 and b.get("error") == "ALREADY_FINISHED", f"{s}")

s, sess = start(tA, g0)
check("next session starts at the new level", sess["level"] == 2, str(sess))
s, r = finish(tA, sess["sessionId"], 10, 0.3)
check("level down on <60% accuracy, best unchanged", r["levelAfter"] == 1 and r["best"] == 999 and r["isBest"] is False, str(r))
s, sess = start(tA, g0)
s, r = finish(tA, sess["sessionId"], 500, 0.7)
check("level holds between 60% and 85%", r["levelAfter"] == r["levelBefore"], str(r))

s, sess = start(tA, g1)
s, r = finish(tA, sess["sessionId"], -50, 7)
check("negative score clamped to 0, accuracy clamped to 1", r["score"] == 0 and r["accuracy"] == 1.0, str(r))
s, sess = start(tA, g2)
s, r = finish(tA, sess["sessionId"], 10**12, -3)
check("huge score clamped to 1,000,000; accuracy clamped to 0", r["score"] == 1_000_000 and r["accuracy"] == 0.0, str(r))
check("all 3 picks played: daily 3/3 and no next game", r["daily"]["done"] == 3 and r["nextGameId"] is None, str(r))

s, b = finish(tA, "00000000-0000-0000-0000-000000000000", 1, 1)
check("finishing an unknown session gives 404", s == 404)
tB, _ = register("b")
s, sess = start(tA, g0)
s, b = finish(tB, sess["sessionId"], 1, 1)
check("cannot finish another user's session", s == 404, f"{s}")

s, sess = start(tA, "box-breathing")
check("free user can start Mind Kitchen tools", s == 200 and sess["game"]["unscored"] is True)
s, r = finish(tA, sess["sessionId"], 777, 1)
check("unscored tool: score stored as 0, no level change, not a best", r["score"] == 0 and r["levelAfter"] == r["levelBefore"] and r["isBest"] is False, str(r))
s, sess = start(tA, "finger-taps")
check("free user can start a Brain Exercise", s == 200 and sess["game"]["unscored"] is True and sess["game"]["category"] == "MOVE")
s, r = finish(tA, sess["sessionId"], 500, 1)
check("Brain Exercise: no score, no level change, not a best", r["score"] == 0 and r["levelAfter"] == r["levelBefore"] and r["isBest"] is False, str(r))
s, sess = start(tA, "thinking-traps")
s, r = finish(tA, sess["sessionId"], 1200, 0.9)
check("scored Mind tool (thinking-traps) levels up", r["levelAfter"] == 2, str(r))

s, sess = start(tB, "box-breathing")
s, r = finish(tB, sess["sessionId"], 1, 1, ms=10**15)
check("huge duration doesn't break finish", s == 200, f"{s} {r}")
s, sess = start(tB, "box-breathing")
s, r = req("POST", f"/api/play/sessions/{sess['sessionId']}/finish", {"score": "abc", "accuracy": None}, tB)
check("non-numeric score is rejected cleanly (4xx, not 500)", 400 <= s < 500 or (s == 200 and r["score"] == 0), f"{s} {r}")

# ---------------------------------------------------------------- stats
section("Stats")
s, st = req("GET", "/api/stats", token=tA)
check("stats 200", s == 200)
check("stats: 6 skills with labels and tiers", {k["skill"] for k in st["skills"]} == SKILLS and all(k["label"] and k["tier"] in TIERS for k in st["skills"]))
check("stats: 5 scored categories", {c["category"] for c in st["categories"]} == SCORED)
check("stats: 30-day history ending today", len(st["history"]) == 30 and st["history"][-1]["date"] == daily["date"])
check("stats: scores within 0..1000", all(0 <= x["score"] <= 1000 for x in st["skills"] + st["categories"] + st["history"]) and 0 <= st["bhejaScore"] <= 1000)
check("stats: tier valid", st["tier"] in TIERS)
check("stats: streak 1, total plays counted", st["streak"] == 1 and st["bestStreak"] == 1 and st["totalPlays"] == 8, f"{st['streak']} {st['totalPlays']}")
check("stats: 1-3 insights", 1 <= len(st["insights"]) <= 3, str(st["insights"]))
check("stats: Mind Kitchen not in Bheja Score categories", "MIND" not in {c["category"] for c in st["categories"]})
check("stats: per-game list", {g["id"] for g in st["games"]} >= {g0, g1, g2, "box-breathing"})
s, me = req("GET", "/api/me", token=tA)
check("me reflects streak and score", me["streak"] == 1 and me["bhejaScore"] == st["bhejaScore"])
tFresh, _ = register("fresh")
s, st0 = req("GET", "/api/stats", token=tFresh)
check("new user stats are empty but well-formed", st0["bhejaScore"] == 0 and st0["totalPlays"] == 0 and st0["tier"] == "Kaccha" and len(st0["skills"]) == 6)

# ---------------------------------------------------------------- journal
section("Journal (Mind Kitchen)")
s, e = req("POST", "/api/journal", {"kind": "thought-record", "data": {"situation": "exam", "emotions": [{"name": "Anxious", "before": 80, "after": 40}]}}, tA)
check("journal add", s == 200 and e["id"] and e["data"]["situation"] == "exam", str(e))
s, b = req("POST", "/api/journal", {"kind": "Bad Kind!", "data": {}}, tA)
check("journal rejects invalid kind", s == 400)
s, b = req("POST", "/api/journal", {"kind": "x", "data": "string"}, tA)
check("journal rejects non-object data", s == 400)
s, b = req("POST", "/api/journal", {"kind": "x", "data": {"t": "a" * 25000}}, tA)
check("journal rejects oversized entries", s == 400)
s, b = req("POST", "/api/journal", {"kind": "x", "data": {"t": "<script>alert(1)</script>"}}, tA)
check("journal stores text as data (no server-side HTML)", s == 200 and b["data"]["t"] == "<script>alert(1)</script>")
s, lst = req("GET", "/api/journal?kind=thought-record", token=tA)
check("journal list newest first", s == 200 and lst[0]["id"] == e["id"])
s, lstB = req("GET", "/api/journal?kind=thought-record", token=tB)
check("journal is private to its owner", lstB == [])
s, _ = req("DELETE", f"/api/journal/{e['id']}", token=tB)
check("cannot delete another user's entry", s == 404)
s, _ = req("DELETE", f"/api/journal/{e['id']}", token=tA)
check("owner can delete", s == 204)

# ---------------------------------------------------------------- billing
section("Billing")
s, cfg = req("GET", "/api/billing/config")
check("billing config is public", s == 200 and {p["id"] for p in cfg["plans"]} == {"monthly", "yearly"})
check("plans carry Google product ids", all(p["googleProductId"] for p in cfg["plans"]))
check("dev mode is on for QA", cfg["devMode"] is True)
s, b = req("POST", "/api/billing/dev/activate", {"plan": "lifetime"}, tB)
check("unknown plan rejected", s == 400)
s, me = req("POST", "/api/billing/dev/activate", {"plan": "monthly"}, tB)
check("dev purchase grants premium", s == 200 and me["premium"] is True and me["premiumUntil"])
first_until = me["premiumUntil"]
s, me = req("POST", "/api/billing/dev/activate", {"plan": "monthly"}, tB)
check("buying again extends premium", me["premiumUntil"] > first_until, f"{first_until} -> {me['premiumUntil']}")
s, games_b = req("GET", "/api/games", token=tB)
check("premium unlocks every game", all(g["unlocked"] for g in games_b))
s, _ = start(tB, locked[0]["id"])
check("premium can start a non-pick game", s == 200)
s, me = req("POST", "/api/billing/dev/cancel", {}, tB)
check("dev cancel removes premium", me["premium"] is False and me["premiumUntil"] is None)
s, b = start(tB, [g for g in req("GET", "/api/games", token=tB)[1] if not g["unlocked"]][0]["id"])
check("after cancel, games lock again", s == 403)

s, b = req("POST", "/api/billing/google/verify", {"productId": "", "purchaseToken": ""}, tB)
check("google verify needs productId + token", s == 400)
s, b = req("POST", "/api/billing/google/verify", {"productId": "nope", "purchaseToken": "t"}, tB)
check("google verify rejects unknown product", s == 400)
tok = f"qa-token-{RUN}"
s, me = req("POST", "/api/billing/google/verify", {"productId": "bheja_premium_yearly", "purchaseToken": tok}, tB)
check("google verify (dev) grants premium", s == 200 and me["premium"] is True)
s, b = req("POST", "/api/billing/google/verify", {"productId": "bheja_premium_yearly", "purchaseToken": tok}, tA)
check("a purchase token can't be reused by another account", s == 409 and b.get("error") == "PURCHASE_IN_USE", f"{s} {b}")
s, me = req("POST", "/api/billing/google/verify", {"productId": "bheja_premium_yearly", "purchaseToken": tok}, tB)
check("re-verifying your own token is fine", s == 200 and me["premium"])
s, b = req("POST", "/api/billing/stripe/checkout", {"plan": "monthly"}, tA)
check("stripe checkout without keys gives 503", s == 503 and b.get("error") == "STRIPE_DISABLED", f"{s}")
s, _ = req("POST", "/api/billing/stripe/webhook", {"type": "x"})
check("stripe webhook without keys gives 404", s == 404, f"{s}")

# ---------------------------------------------------------------- offline sync (Android)
section("Offline sync")
import uuid, datetime
def iso(dt): return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
utc = datetime.datetime.now(datetime.timezone.utc)
tO, _ = register("offline")
req("POST", "/api/me/goals", {"goals": ["MATH"], "adhdMode": False}, tO)
s, up = req("GET", "/api/daily/upcoming?days=7", token=tO)
check("upcoming picks: 7 days, 3 games each", s == 200 and len(up) == 7 and all(len(d["gameIds"]) == 3 for d in up), str(up)[:200])
s, dailyO = req("GET", "/api/daily", token=tO)
check("upcoming[0] is today and matches /daily", up[0]["date"] == dailyO["date"] and up[0]["gameIds"] == [g["id"] for g in dailyO["games"]])
check("upcoming picks are stable", req("GET", "/api/daily/upcoming?days=7", token=tO)[1] == up)
s, up30 = req("GET", "/api/daily/upcoming?days=30", token=tO)
check("upcoming capped at 14 days", len(up30) == 14, str(len(up30)))
pick = up[0]["gameIds"][0]
lockedO = [g["id"] for g in req("GET", "/api/games", token=tO)[1] if not g["unlocked"]][0]
p1, p2 = str(uuid.uuid4()), str(uuid.uuid4())
plays = [
    {"id": p2, "gameId": pick, "level": 2, "seed": 5, "score": 300, "accuracy": 0.5, "durationMs": 50000, "finishedAt": iso(utc - datetime.timedelta(minutes=5))},
    {"id": p1, "gameId": pick, "level": 1, "seed": 4, "score": 800, "accuracy": 0.95, "durationMs": 60000, "finishedAt": iso(utc - datetime.timedelta(minutes=30))},
    {"id": str(uuid.uuid4()), "gameId": lockedO, "score": 10, "accuracy": 1, "finishedAt": iso(utc)},
    {"id": str(uuid.uuid4()), "gameId": pick, "score": 10, "accuracy": 1, "finishedAt": iso(utc - datetime.timedelta(days=20))},
    {"id": str(uuid.uuid4()), "gameId": pick, "score": 10, "accuracy": 1, "finishedAt": iso(utc + datetime.timedelta(hours=2))},
    {"id": str(uuid.uuid4()), "gameId": "nope", "score": 10, "accuracy": 1, "finishedAt": iso(utc)},
    {"id": "bad id!", "gameId": pick, "score": 10, "accuracy": 1, "finishedAt": iso(utc)},
    {"id": str(uuid.uuid4()), "gameId": "box-breathing", "score": 99, "accuracy": 1, "durationMs": 60000, "finishedAt": iso(utc)},
]
s, r = req("POST", "/api/sync/plays", {"plays": plays}, tO)
st = {x["id"]: x["status"] for x in r["results"]} if s == 200 else {}
check("sync applies valid plays", st.get(p1) == "APPLIED" and st.get(p2) == "APPLIED", str(r)[:300])
check("sync rejects locked / too old / future / unknown / bad id", list(st.values()).count("REJECTED") == 5, str(r)[:400])
check("sync applies Mind Kitchen plays", st.get(plays[-1]["id"]) == "APPLIED")
s, r2 = req("POST", "/api/sync/plays", {"plays": plays[:2]}, tO)
check("re-syncing the same plays reports DUPLICATE", s == 200 and {x["status"] for x in r2["results"]} == {"DUPLICATE"}, str(r2))
g = {x["id"]: x for x in req("GET", "/api/games", token=tO)[1]}[pick]
check("synced plays applied oldest first (level 1 -> 2 -> 1, best 800)", g["level"] == 1 and g["best"] == 800, str(g))
s, stO = req("GET", "/api/stats", token=tO)
check("synced plays count in stats and streak", stO["totalPlays"] == 3 and stO["streak"] == 1, f"{stO['totalPlays']} {stO['streak']}")
check("synced pick counts as played today", req("GET", "/api/daily", token=tO)[1]["done"] >= 1)
s, b = req("POST", "/api/sync/plays", {"plays": [{"id": str(uuid.uuid4())}] * 201}, tO)
check("sync batch limit (200)", s == 400, f"{s}")
for bad in [["bad"], [42], [None, {"id": 5}], [{"id": str(uuid.uuid4()), "gameId": pick, "finishedAt": 12345}]]:
    s, b = req("POST", "/api/sync/plays", {"plays": bad}, tO)
    check(f"sync with malformed entries {bad!r:.40} gives per-entry REJECTED, not 500", s == 200 and b["results"] and all(x["status"] == "REJECTED" for x in b["results"]), f"{s} {b}")
s, b = req("POST", "/api/me/goals", {"goals": ["FOCUS"], "adhdMode": "false"}, tO)
check('adhdMode "false" (string) stays off', s == 200 and b["adhdMode"] is False, f"{s} {b}")
s, b = req("POST", "/api/me/goals", {"goals": {"x": "FOCUS"}}, tO)
check("goals as an object gives 400", s == 400, f"{s}")
s, b = req("POST", "/api/sync/plays", {"plays": "nope"}, tO)
check("sync with non-list plays is a no-op", s == 200 and b["results"] == [], f"{s} {b}")
s, b = req("POST", "/api/sync/plays", {"plays": plays[:1]}, tB)
check("another user can't claim the same play id", s == 200 and b["results"][0]["status"] == "DUPLICATE", str(b))
cid = str(uuid.uuid4())
s, j1 = req("POST", "/api/journal", {"kind": "thought-record", "data": {"x": 1}, "clientId": cid}, tO)
s, j2 = req("POST", "/api/journal", {"kind": "thought-record", "data": {"x": 1}, "clientId": cid}, tO)
check("journal clientId makes retries idempotent", j1["id"] == j2["id"] and len(req("GET", "/api/journal?kind=thought-record", token=tO)[1]) == 1)
s, b = req("POST", "/api/journal", {"kind": "thought-record", "data": {}, "clientId": "bad id!"}, tO)
check("journal rejects malformed clientId", s == 400)
s, b = req("POST", "/api/sync/plays", {"plays": []})
check("sync needs a token", s == 401)

# ---------------------------------------------------------------- Google + phone OTP
section("Google and phone OTP sign-in")
s, cfg = req("GET", "/api/auth/config")
check("auth config is public", s == 200 and "googleClientId" in cfg and cfg["phoneOtp"] is True, str(cfg))
if cfg.get("googleClientId") is None:
    s, b = req("POST", "/api/auth/google", {"idToken": "x"})
    check("Google sign-in says it's not set up when no client id", s == 503 and b.get("error") == "GOOGLE_DISABLED", f"{s} {b}")
else:
    s, b = req("POST", "/api/auth/google", {"idToken": "not-a-real-token"})
    check("Google sign-in rejects a fake token", s == 401 and b.get("error") == "GOOGLE_INVALID", f"{s} {b}")
num = "9" + "".join(random.choices(string.digits, k=9))
s, b = req("POST", "/api/auth/otp/request", {"phone": "12345"})
check("OTP rejects an invalid number", s == 400 and b.get("error") == "PHONE_INVALID", f"{s} {b}")
s, r = req("POST", "/api/auth/otp/request", {"phone": num})
check("OTP request normalises to +91 and returns a dev code", s == 200 and r["phone"] == "+91" + num and len(r.get("devCode", "")) == 6, str(r))
s, b = req("POST", "/api/auth/otp/request", {"phone": num})
check("OTP resend too soon gives 429 with retryInSec", s == 429 and b.get("error") == "OTP_TOO_SOON" and b.get("retryInSec", 0) > 0, f"{s} {b}")
wrong = "000000" if r["devCode"] != "000000" else "111111"
s, b = req("POST", "/api/auth/otp/verify", {"phone": num, "code": wrong})
check("wrong OTP gives OTP_INVALID with attemptsLeft", s == 400 and b.get("error") == "OTP_INVALID" and b.get("attemptsLeft") == 4, f"{s} {b}")
s, b = req("POST", "/api/auth/otp/verify", {"phone": num, "code": r["devCode"]})
check("new number without a name asks for one", s == 400 and b.get("error") == "NAME_REQUIRED", f"{s} {b}")
s, b = req("POST", "/api/auth/otp/verify", {"phone": num, "code": r["devCode"], "name": "OTP QA"})
check("OTP sign-up returns a token, phone user without email", s == 200 and b["created"] and b["user"]["phone"] == "+91" + num and b["user"]["email"] is None, str(b)[:200])
tP = b.get("token")
s, me = req("GET", "/api/me", token=tP)
check("phone user can use the API", s == 200 and me["authMethods"] == ["phone"])
s, b = req("POST", "/api/auth/otp/verify", {"phone": num, "code": r["devCode"], "name": "OTP QA"})
check("an OTP can't be reused", s == 400 and b.get("error") == "OTP_EXPIRED", f"{s} {b}")
s, me = req("PATCH", "/api/me", {"name": "Renamed QA"}, tP)
check("PATCH /api/me renames", s == 200 and me["name"] == "Renamed QA")
s, b = req("PATCH", "/api/me", {"name": "   "}, tP)
check("blank names rejected", s == 400)

# ---------------------------------------------------------------- admin
section("Admin API")
for path in ["/api/admin/overview", "/api/admin/users", "/api/admin/analytics", "/api/admin/users/1"]:
    s, b = req("GET", path)
    check(f"{path} needs a token", s == 401, f"{s}")
    s, b = req("GET", path, token=tA)
    check(f"{path} is admins-only (403 for a normal user)", s == 403 and b.get("error") == "ADMIN_ONLY", f"{s} {b}")
s, me = req("GET", "/api/me", token=tA)
check("normal users are not admin", me.get("admin") is False)

# ---------------------------------------------------------------- review + daily puzzle
section("Spaced repetition and daily puzzle")
tR, _ = register("review", "Review QA")
req("POST", "/api/billing/dev/activate", {"plan": "yearly"}, tR)
s, st = req("POST", "/api/play/fill-the-blank/start", {}, tR)
check("English game start returns a review list", s == 200 and st.get("review") == [], f"{s} {st}")
s, fin = req("POST", f"/api/play/sessions/{st['sessionId']}/finish",
             {"score": 200, "accuracy": 0.5, "durationMs": 40000, "stats": {"review": [{"k": "She is good ___ maths.", "ok": False}]}}, tR)
check("a missed item is recorded for review", s == 200 and fin.get("review") == {"missed": 1, "cleared": 0, "mastered": 0}, f"{s} {fin}")
s, deck = req("GET", "/api/review", token=tR)
check("review deck lists it as learning, due tomorrow", s == 200 and deck["games"]["fill-the-blank"]["learning"] == 1 and deck["totalDue"] == 0, str(deck)[:200])

s, pz = req("GET", "/api/puzzle", token=tR)
check("today's puzzle is served", s == 200 and pz["number"] > 0 and pz["level"] == 5 and pz["game"]["id"], str(pz)[:200])
tF, _ = register("puzzle-free", "Puzzle Free")
s, a = req("POST", f"/api/play/{pz['game']['id']}/start", {"puzzle": True}, tF)
s2, b2 = req("POST", f"/api/play/{pz['game']['id']}/start", {"puzzle": True}, tR)
check("puzzle is free and identical for everyone", s == 200 and s2 == 200 and a["seed"] == b2["seed"] and a["level"] == 5, f"{s} {s2}")
s, r = req("POST", f"/api/play/sessions/{a['sessionId']}/finish", {"score": 500, "accuracy": 0.9, "durationMs": 60000}, tF)
check("first puzzle attempt is ranked", s == 200 and r["puzzle"]["counted"] and r["puzzle"]["rank"] >= 1, f"{s} {r.get('puzzle')}")
s, again = req("POST", f"/api/play/{pz['game']['id']}/start", {"puzzle": True}, tF)
s, r2 = req("POST", f"/api/play/sessions/{again['sessionId']}/finish", {"score": 99999, "accuracy": 1, "durationMs": 60000}, tF)
check("replays don't change the ranked score", s == 200 and not r2["puzzle"]["counted"] and r2["puzzle"]["score"] == 500, f"{s} {r2.get('puzzle')}")

# ---------------------------------------------------------------- summary
total = passed + len(failed)
print(f"\n{passed}/{total} checks passed")
if failed:
    print("Failed:\n  - " + "\n  - ".join(failed))
    sys.exit(1)
