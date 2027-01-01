

const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
const { rateLimit } = require("express-rate-limit");
const crypto = require("crypto");

const app = express();
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.DATABASE_URL ||
    !process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.length < 32 ||
    !process.env.ADMIN_USERNAME) {
  console.error("Missing required environment variables.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isProduction ? { rejectUnauthorized: false } : false
});

app.use(helmet());
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use(express.static("public"));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کن." }
});

async function createTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(24) NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function signSession(userId) {
  const payload = Buffer.from(JSON.stringify({
    userId: String(userId),
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  })).toString("base64url");

  const sig = crypto.createHmac("sha256", process.env.SESSION_SECRET)
    .update(payload).digest("base64url");

  return `${payload}.${sig}`;
}

function readSession(token) {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const expected = crypto.createHmac("sha256", process.env.SESSION_SECRET)
    .update(parts[0]).digest();

  let actual;
  try {
    actual = Buffer.from(parts[1], "base64url");
  } catch {
    return null;
  }

  if (actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)) return null;

  try {
    const data = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8")
    );

    if (!data.userId || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function setSession(res, userId) {
  res.cookie("dbt_session", signSession(userId), {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
  });
}

function requireAuth(req, res, next) {
  const session = readSession(req.cookies.dbt_session);

  if (!session) {
    return res.status(401).json({ error: "ابتدا وارد حساب شو." });
  }

  req.userId = session.userId;
  next();
}

async function requireAdmin(req, res, next) {
  try {
    const result = await pool.query(
      "SELECT username FROM users WHERE id = $1",
      [req.userId]
    );

    if (!result.rows[0] ||
        result.rows[0].username !== process.env.ADMIN_USERNAME) {
      return res.status(403).json({
        error: "شما اجازه ورود به مدیریت را ندارید."
      });
    }

    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "خطای سرور" });
  }
}

app.post("/api/register", authLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");

    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      return res.status(400).json({
        error: "نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا _ باشد."
      });
    }

    if (password.length < 10 || password.length > 72) {
      return res.status(400).json({
        error: "رمز عبور باید بین ۱۰ تا ۷۲ نویسه باشد."
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
      [username, hash]
    );

    setSession(res, result.rows[0].id);
    return res.status(201).json({ user: result.rows[0] });

  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({
        error: "این نام کاربری قبلاً انتخاب شده است."
      });
    }

    console.error(err);
    res.status(500).json({ error: "خطای سرور. دوباره تلاش کن." });
  }
});

app.post("/api/login", authLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "");

    const result = await pool.query(
      "SELECT id, username, password_hash FROM users WHERE username = $1",
      [username]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        error: "نام کاربری یا رمز عبور درست نیست."
      });
    }

    setSession(res, user.id);

    return res.json({
      user: { id: user.id, username: user.username }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "خطای سرور. دوباره تلاش کن." });
  }
});

app.get("/api/me", requireAuth, async (req, res) => {
  const result = await pool.query(
    "SELECT id, username FROM users WHERE id = $1",
    [req.userId]
  );

  if (!result.rows[0]) {
    return res.status(401).json({ error: "حساب پیدا نشد." });
  }

  res.json({ user: result.rows[0] });
});

app.get("/api/admin/check", requireAuth, requireAdmin, (req, res) => {
  res.json({ ok: true, message: "دسترسی مدیر تأیید شد." });
});

app.get("/api/admin/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, username, created_at FROM users ORDER BY created_at DESC"
    );

    res.json({ users: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "خطا در دریافت کاربران" });
  }
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("dbt_session", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/"
  });

  res.json({ ok: true });
});

const port = process.env.PORT || 3000;

createTables()
  .then(() => {
    app.listen(port, () => {
      console.log(`Server running on port ${port}`);
    });
  })
  .catch(err => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });
