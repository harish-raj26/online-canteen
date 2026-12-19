const crypto = require("node:crypto");
const { db } = require("./database");

const SESSION_TTL_DAYS = 7;

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400 * 1000).toISOString();
  db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
  ).run(token, userId, expiresAt);
  return { token, expiresAt };
}

function getTokenFromRequest(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return "";
}

function getUserFromToken(token) {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.student_id AS studentId, u.created_at AS createdAt, s.expires_at AS expiresAt
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    studentId: row.studentId,
    createdAt: row.createdAt,
  };
}

function attachUser(req, _res, next) {
  const token = getTokenFromRequest(req);
  req.authToken = token || null;
  req.user = getUserFromToken(token);
  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Shopkeeper sign-in required." });
  }
  if (!["staff", "shopkeeper"].includes(req.user.role)) {
    return res.status(403).json({ error: "Only shopkeepers or canteen staff can access this." });
  }
  next();
}

function deleteSession(token) {
  if (!token) return;
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

module.exports = {
  createSession,
  deleteSession,
  attachUser,
  requireAuth,
  requireStaff,
};
