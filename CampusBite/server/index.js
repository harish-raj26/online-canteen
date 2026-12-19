require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { db, hashPassword, verifyPassword } = require("./database");
const {
  createSession,
  deleteSession,
  attachUser,
  requireAuth,
  requireStaff,
} = require("./auth");

const app = express();
const port = process.env.PORT || 5000;

const ORDER_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];
const PAYMENT_METHODS = ["upi", "card", "cash"];
const PICKUP_SLOTS = ["ASAP", "15 mins", "30 mins", "Lunch break (1:00 PM)"];

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(attachUser);

// Helpers
function parsePositiveId(raw) {
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function formatCampus(row) {
  return {
    id: row.id,
    name: row.name,
    shortCode: row.short_code,
    city: row.city || "",
    description: row.description || "",
    accentColor: row.accent_color || "#173c30",
    createdAt: row.created_at,
    canteenCount: row.canteenCount || 0,
    itemCount: row.itemCount || 0,
  };
}

function makeShortCode(name, maxLen = 2) {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, maxLen)
      .map((w) => w[0].toUpperCase())
      .join("");
  }
  return String(name || "CB")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, maxLen)
    .toUpperCase() || "CB";
}

function formatCanteen(row) {
  return {
    id: row.id,
    campusId: row.campus_id ?? null,
    name: row.name,
    shortCode: row.short_code,
    building: row.building,
    location: row.location,
    hours: row.hours,
    rating: row.rating,
    avgPrep: row.avg_prep,
    specialty: row.specialty,
    description: row.description,
    accentColor: row.accent_color,
    mapX: row.map_x,
    mapY: row.map_y,
    walkMins: row.walk_mins,
    isOpen: Boolean(row.is_open),
    itemCount: row.itemCount || 0,
    availableCount: row.availableCount || 0,
    activeOrders: row.activeOrders || 0,
  };
}

function formatMenuItem(item) {
  return {
    id: item.id,
    canteenId: item.canteen_id ?? item.canteenId ?? null,
    canteenName: item.canteen_name ?? item.canteenName ?? "",
    name: item.name,
    category: item.category,
    description: item.description,
    price: item.price,
    image: item.image || "",
    available: Boolean(item.available),
    stockCount: item.stock_count ?? item.stockCount ?? 25,
    prepTime: item.prep_time ?? item.prepTime ?? 10,
    isVeg: Boolean(item.is_veg ?? item.isVeg ?? 1),
    popular: Boolean(item.popular ?? 0),
  };
}

function getOrderById(orderId) {
  const order = db
    .prepare(
      `SELECT
         o.id,
         o.order_code AS orderCode,
         o.user_id AS userId,
         o.canteen_id AS canteenId,
         COALESCE(c.name, 'Campus Canteen') AS canteenName,
         COALESCE(c.building, '') AS canteenBuilding,
         o.customer_name AS customerName,
         o.student_id AS studentId,
         o.phone,
         o.pickup_slot AS pickupSlot,
         o.notes,
         o.payment_method AS paymentMethod,
         o.payment_status AS paymentStatus,
         COALESCE(o.rejection_reason, '') AS rejectionReason,
         o.status,
         o.total,
         o.created_at AS createdAt,
         o.updated_at AS updatedAt
       FROM orders o
       LEFT JOIN canteens c ON c.id = o.canteen_id
       WHERE o.id = ?`,
    )
    .get(orderId);

  if (!order) return null;

  const items = db
    .prepare(
      `SELECT
         id,
         menu_item_id AS menuItemId,
         item_name AS name,
         quantity,
         unit_price AS unitPrice,
         ROUND(quantity * unit_price, 2) AS lineTotal
       FROM order_items
       WHERE order_id = ?
       ORDER BY id`,
    )
    .all(orderId);

  return {
    ...order,
    orderCode: order.orderCode || `CB-${1000 + order.id}`,
    updatedAt: order.updatedAt || order.createdAt,
    items,
  };
}

function getOrdersWithItems(whereClause = "", params = []) {
  const orders = db
    .prepare(
      `SELECT
         o.id,
         o.order_code AS orderCode,
         o.user_id AS userId,
         o.canteen_id AS canteenId,
         COALESCE(c.name, 'Campus Canteen') AS canteenName,
         COALESCE(c.building, '') AS canteenBuilding,
         o.customer_name AS customerName,
         o.student_id AS studentId,
         o.phone,
         o.pickup_slot AS pickupSlot,
         o.notes,
         o.payment_method AS paymentMethod,
         o.payment_status AS paymentStatus,
         COALESCE(o.rejection_reason, '') AS rejectionReason,
         o.status,
         o.total,
         o.created_at AS createdAt,
         o.updated_at AS updatedAt
       FROM orders o
       LEFT JOIN canteens c ON c.id = o.canteen_id
       ${whereClause}
       ORDER BY o.id DESC`,
    )
    .all(...params);

  if (orders.length === 0) return [];

  const getItems = db.prepare(
    `SELECT
       id,
       menu_item_id AS menuItemId,
       item_name AS name,
       quantity,
       unit_price AS unitPrice,
       ROUND(quantity * unit_price, 2) AS lineTotal
     FROM order_items
     WHERE order_id = ?
     ORDER BY id`,
  );

  return orders.map((order) => ({
    ...order,
    orderCode: order.orderCode || `CB-${1000 + order.id}`,
    updatedAt: order.updatedAt || order.createdAt,
    items: getItems.all(order.id),
  }));
}

// Health
app.get("/", (_req, res) => {
  res.json({
    name: "CampusBite API",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

// ==================== AUTH ====================

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const studentId = String(req.body?.studentId || "").trim();
  const rawRole = String(req.body?.role || "student").trim().toLowerCase();
  const role = ["student", "teacher", "shopkeeper"].includes(rawRole)
    ? rawRole
    : "student";

  if (name.length < 2) {
    return res.status(400).json({ error: "Name must be at least 2 characters." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters." });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, student_id)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(name, email, passwordHash, role, studentId);

  const userId = Number(result.lastInsertRowid);
  const session = createSession(userId);
  const user = db
    .prepare(
      `SELECT id, name, email, role, student_id AS studentId, created_at AS createdAt
       FROM users WHERE id = ?`,
    )
    .get(userId);

  res.status(201).json({ token: session.token, user });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const userRow = db
    .prepare(
      `SELECT id, name, email, password_hash, role, student_id AS studentId, created_at AS createdAt
       FROM users WHERE email = ?`,
    )
    .get(email);

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }

  const session = createSession(userRow.id);
  res.json({
    token: session.token,
    user: {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
      studentId: userRow.studentId,
      createdAt: userRow.createdAt,
    },
  });
});

app.post("/api/auth/logout", (req, res) => {
  deleteSession(req.authToken);
  res.json({ ok: true });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// ==================== CAMPUSES ====================

app.get("/api/campuses", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
         cp.*,
         (SELECT COUNT(*) FROM canteens c WHERE c.campus_id = cp.id) AS canteenCount,
         (SELECT COUNT(*) FROM menu_items m JOIN canteens c ON c.id = m.canteen_id WHERE c.campus_id = cp.id) AS itemCount
       FROM campuses cp
       ORDER BY cp.id ASC`,
    )
    .all();

  res.json(rows.map(formatCampus));
});

app.post("/api/campuses", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const city = String(req.body?.city || "").trim();
  const description = String(req.body?.description || "").trim();
  const shortCode =
    String(req.body?.shortCode || "").trim().toUpperCase().slice(0, 4) ||
    makeShortCode(name, 3);
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.accentColor || ""))
    ? String(req.body.accentColor)
    : "#173c30";

  if (name.length < 3) {
    return res.status(400).json({ error: "College name must be at least 3 characters." });
  }

  const existing = db
    .prepare("SELECT id FROM campuses WHERE LOWER(name) = LOWER(?)")
    .get(name);
  if (existing) {
    return res.status(409).json({ error: "A campus with this name already exists." });
  }

  const createCampusTx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO campuses (name, short_code, city, description, accent_color)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(name, shortCode, city, description, accentColor);
    const campusId = Number(result.lastInsertRowid);

    // Optional starter canteens provided during onboarding
    const initialCanteens = Array.isArray(req.body?.canteens)
      ? req.body.canteens
      : [];
    const insertCanteen = db.prepare(`
      INSERT INTO canteens
        (campus_id, name, short_code, building, location, hours, rating, avg_prep, specialty, description, accent_color, map_x, map_y, walk_mins, is_open)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const insertItem = db.prepare(`
      INSERT INTO menu_items (canteen_id, name, category, description, price, image, available, prep_time, is_veg, popular)
      VALUES (?, ?, ?, ?, ?, '', 1, ?, ?, 0)
    `);

    const defaultPositions = [
      [47, 44],
      [25, 32],
      [74, 34],
      [28, 72],
      [72, 70],
    ];

    initialCanteens.forEach((c, idx) => {
      const cname = String(c?.name || "").trim();
      if (!cname) return;
      const [dx, dy] = defaultPositions[idx % defaultPositions.length];
      const mapX = Number.isFinite(Number(c.mapX))
        ? Math.min(92, Math.max(8, Number(c.mapX)))
        : dx;
      const mapY = Number.isFinite(Number(c.mapY))
        ? Math.min(90, Math.max(12, Number(c.mapY)))
        : dy;
      const cColor = /^#[0-9a-fA-F]{6}$/.test(String(c.accentColor || ""))
        ? String(c.accentColor)
        : accentColor;
      const cShort =
        String(c.shortCode || "").trim().toUpperCase().slice(0, 3) ||
        makeShortCode(cname, 2);

      // Ensure unique canteen name globally
      let finalName = cname;
      if (db.prepare("SELECT id FROM canteens WHERE name = ?").get(finalName)) {
        finalName = `${cname} (${shortCode})`;
      }

      const cRes = insertCanteen.run(
        campusId,
        finalName,
        cShort,
        String(c.building || "Main Block").trim(),
        String(c.location || "Ground Floor").trim(),
        String(c.hours || "8:00 AM – 8:00 PM").trim(),
        4.6,
        Number.isFinite(Number(c.avgPrep)) ? Math.max(1, Math.round(Number(c.avgPrep))) : 8,
        String(c.specialty || "Campus favorites").trim(),
        String(c.description || "Freshly prepared food on campus.").trim(),
        cColor,
        mapX,
        mapY,
        Number.isFinite(Number(c.walkMins)) ? Math.max(1, Math.round(Number(c.walkMins))) : 3,
      );
      const canteenId = Number(cRes.lastInsertRowid);

      const items = Array.isArray(c.items) ? c.items : [];
      for (const item of items) {
        const iname = String(item?.name || "").trim();
        const iprice = Number(item?.price);
        if (!iname || !Number.isFinite(iprice) || iprice < 0) continue;
        insertItem.run(
          canteenId,
          iname,
          String(item.category || "Snacks").trim(),
          String(item.description || "").trim(),
          Math.round(iprice * 100) / 100,
          Number.isFinite(Number(item.prepTime)) ? Math.max(1, Math.round(Number(item.prepTime))) : 8,
          item.isVeg === false ? 0 : 1,
        );
      }
    });

    return campusId;
  });

  const campusId = createCampusTx();
  const row = db
    .prepare(
      `SELECT
         cp.*,
         (SELECT COUNT(*) FROM canteens c WHERE c.campus_id = cp.id) AS canteenCount,
         (SELECT COUNT(*) FROM menu_items m JOIN canteens c ON c.id = m.canteen_id WHERE c.campus_id = cp.id) AS itemCount
       FROM campuses cp
       WHERE cp.id = ?`,
    )
    .get(campusId);

  res.status(201).json(formatCampus(row));
});

// ==================== CANTEENS ====================

app.get("/api/canteens", (req, res) => {
  const conditions = [];
  const params = [];

  if (req.query.campusId && req.query.campusId !== "all") {
    const campusId = parsePositiveId(req.query.campusId);
    if (!campusId) {
      return res.status(400).json({ error: "Invalid campusId filter." });
    }
    conditions.push("c.campus_id = ?");
    params.push(campusId);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT
         c.*,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id) AS itemCount,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id AND m.available = 1) AS availableCount,
         (SELECT COUNT(*) FROM orders o WHERE o.canteen_id = c.id AND o.status IN ('pending', 'accepted', 'preparing', 'ready')) AS activeOrders
       FROM canteens c
       ${where}
       ORDER BY c.id ASC`,
    )
    .all(...params);

  res.json(rows.map(formatCanteen));
});

app.post("/api/canteens", (req, res) => {
  const name = String(req.body?.name || "").trim();
  const building = String(req.body?.building || "Main Block").trim();
  const location = String(req.body?.location || "Ground Floor").trim();
  const hours = String(req.body?.hours || "8:00 AM – 8:00 PM").trim();
  const specialty = String(req.body?.specialty || "Snacks, Meals & Drinks").trim();
  const description =
    String(req.body?.description || "").trim() ||
    `Freshly prepared food served at ${building}.`;
  const shortCode =
    String(req.body?.shortCode || "").trim().toUpperCase().slice(0, 3) ||
    makeShortCode(name, 2);
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(req.body?.accentColor || ""))
    ? String(req.body.accentColor)
    : "#173c30";
  const avgPrep = Number.isFinite(Number(req.body?.avgPrep))
    ? Math.max(1, Math.round(Number(req.body.avgPrep)))
    : 8;
  const walkMins = Number.isFinite(Number(req.body?.walkMins))
    ? Math.max(1, Math.round(Number(req.body.walkMins)))
    : 3;
  const mapX = Number.isFinite(Number(req.body?.mapX))
    ? Math.min(92, Math.max(8, Number(req.body.mapX)))
    : 50;
  const mapY = Number.isFinite(Number(req.body?.mapY))
    ? Math.min(90, Math.max(12, Number(req.body.mapY)))
    : 50;

  if (name.length < 2) {
    return res.status(400).json({ error: "Canteen name must be at least 2 characters." });
  }

  let campusId = parsePositiveId(req.body?.campusId);
  if (!campusId) {
    const first = db.prepare("SELECT id FROM campuses ORDER BY id ASC LIMIT 1").get();
    campusId = first ? first.id : null;
  } else {
    const exists = db.prepare("SELECT id FROM campuses WHERE id = ?").get(campusId);
    if (!exists) {
      return res.status(400).json({ error: "Selected campus was not found." });
    }
  }

  const dup = db.prepare("SELECT id FROM canteens WHERE LOWER(name) = LOWER(?)").get(name);
  if (dup) {
    return res.status(409).json({ error: "A canteen with this name already exists." });
  }

  const initialItems = Array.isArray(req.body?.items) ? req.body.items : [];

  const createCanteenTx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO canteens
          (campus_id, name, short_code, building, location, hours, rating, avg_prep, specialty, description, accent_color, map_x, map_y, walk_mins, is_open)
         VALUES (?, ?, ?, ?, ?, ?, 4.6, ?, ?, ?, ?, ?, ?, ?, 1)`,
      )
      .run(
        campusId,
        name,
        shortCode,
        building,
        location,
        hours,
        avgPrep,
        specialty,
        description,
        accentColor,
        mapX,
        mapY,
        walkMins,
      );

    const canteenId = Number(result.lastInsertRowid);
    const insertItem = db.prepare(`
      INSERT INTO menu_items (canteen_id, name, category, description, price, image, available, prep_time, is_veg, popular)
      VALUES (?, ?, ?, ?, ?, '', 1, ?, ?, 0)
    `);

    for (const item of initialItems) {
      const iname = String(item?.name || "").trim();
      const iprice = Number(item?.price);
      if (!iname || !Number.isFinite(iprice) || iprice < 0) continue;
      insertItem.run(
        canteenId,
        iname,
        String(item.category || "Snacks").trim(),
        String(item.description || "").trim(),
        Math.round(iprice * 100) / 100,
        Number.isFinite(Number(item.prepTime)) ? Math.max(1, Math.round(Number(item.prepTime))) : 8,
        item.isVeg === false ? 0 : 1,
      );
    }

    return canteenId;
  });

  const canteenId = createCanteenTx();
  const row = db
    .prepare(
      `SELECT
         c.*,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id) AS itemCount,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id AND m.available = 1) AS availableCount,
         (SELECT COUNT(*) FROM orders o WHERE o.canteen_id = c.id AND o.status IN ('pending', 'accepted', 'preparing', 'ready')) AS activeOrders
       FROM canteens c
       WHERE c.id = ?`,
    )
    .get(canteenId);

  res.status(201).json(formatCanteen(row));
});

// Public user-friendly endpoint to add a dish to a canteen
app.post("/api/canteens/:id/items", (req, res) => {
  const canteenId = parsePositiveId(req.params.id);
  if (!canteenId) {
    return res.status(400).json({ error: "Invalid canteen ID." });
  }
  const canteen = db.prepare("SELECT id FROM canteens WHERE id = ?").get(canteenId);
  if (!canteen) {
    return res.status(404).json({ error: "Canteen not found." });
  }

  const name = String(req.body?.name || "").trim();
  const category = String(req.body?.category || "Snacks").trim();
  const description = String(req.body?.description || "").trim();
  const image = String(req.body?.image || "").trim();
  const price = Number(req.body?.price);
  const prepTime = Number.isFinite(Number(req.body?.prepTime))
    ? Math.max(1, Math.round(Number(req.body.prepTime)))
    : 8;
  const isVeg = req.body?.isVeg === false ? 0 : 1;
  const popular = req.body?.popular ? 1 : 0;

  if (name.length < 2) {
    return res.status(400).json({ error: "Dish name must be at least 2 characters." });
  }
  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: "Enter a valid non-negative price." });
  }

  const result = db
    .prepare(
      `INSERT INTO menu_items (canteen_id, name, category, description, price, image, available, prep_time, is_veg, popular)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    )
    .run(canteenId, name, category, description, Math.round(price * 100) / 100, image, prepTime, isVeg, popular);

  const created = db
    .prepare(
      `SELECT m.id, m.canteen_id, c.name AS canteen_name, m.name, m.category, m.description, m.price, m.image, m.available, m.prep_time, m.is_veg, m.popular
       FROM menu_items m
       LEFT JOIN canteens c ON c.id = m.canteen_id
       WHERE m.id = ?`,
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json(formatMenuItem(created));
});

app.get("/api/canteens/:id", (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid canteen ID." });
  }

  const row = db
    .prepare(
      `SELECT
         c.*,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id) AS itemCount,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id AND m.available = 1) AS availableCount,
         (SELECT COUNT(*) FROM orders o WHERE o.canteen_id = c.id AND o.status IN ('pending', 'accepted', 'preparing', 'ready')) AS activeOrders
       FROM canteens c
       WHERE c.id = ?`,
    )
    .get(id);

  if (!row) {
    return res.status(404).json({ error: "Canteen not found." });
  }

  res.json(formatCanteen(row));
});

app.patch("/api/canteens/:id", requireStaff, (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid canteen ID." });
  }

  const existing = db.prepare("SELECT * FROM canteens WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Canteen not found." });
  }

  const isOpen =
    req.body?.isOpen !== undefined ? (req.body.isOpen ? 1 : 0) : existing.is_open;
  db.prepare("UPDATE canteens SET is_open = ? WHERE id = ?").run(isOpen, id);

  const row = db
    .prepare(
      `SELECT
         c.*,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id) AS itemCount,
         (SELECT COUNT(*) FROM menu_items m WHERE m.canteen_id = c.id AND m.available = 1) AS availableCount,
         (SELECT COUNT(*) FROM orders o WHERE o.canteen_id = c.id AND o.status IN ('pending', 'accepted', 'preparing', 'ready')) AS activeOrders
       FROM canteens c
       WHERE c.id = ?`,
    )
    .get(id);

  res.json(formatCanteen(row));
});

// ==================== MENU ====================

app.get("/api/menu", (req, res) => {
  const conditions = [];
  const params = [];

  if (req.query.canteenId && req.query.canteenId !== "all") {
    const canteenId = parsePositiveId(req.query.canteenId);
    if (!canteenId) {
      return res.status(400).json({ error: "Invalid canteenId filter." });
    }
    conditions.push("m.canteen_id = ?");
    params.push(canteenId);
  }

  if (req.query.category && req.query.category !== "All") {
    conditions.push("m.category = ?");
    params.push(String(req.query.category));
  }

  if (req.query.available === "true" || req.query.available === "1") {
    conditions.push("m.available = 1");
  }

  if (req.query.veg === "true" || req.query.veg === "1") {
    conditions.push("m.is_veg = 1");
  }

  if (req.query.search) {
    const q = `%${String(req.query.search).trim()}%`;
    conditions.push("(m.name LIKE ? OR m.description LIKE ? OR m.category LIKE ?)");
    params.push(q, q, q);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const items = db
    .prepare(
      `SELECT m.id, m.canteen_id, c.name AS canteen_name, m.name, m.category, m.description, m.price, m.image, m.available, m.stock_count, m.prep_time, m.is_veg, m.popular
       FROM menu_items m
       LEFT JOIN canteens c ON c.id = m.canteen_id
       ${where}
       ORDER BY m.popular DESC, m.id ASC`,
    )
    .all(...params)
    .map(formatMenuItem);

  res.json(items);
});

app.post("/api/menu", requireStaff, (req, res) => {
  const name = String(req.body?.name || "").trim();
  const category = String(req.body?.category || "").trim();
  const description = String(req.body?.description || "").trim();
  const image = String(req.body?.image || "").trim();
  const price = Number(req.body?.price);
  const available = req.body?.available === undefined ? 1 : req.body.available ? 1 : 0;
  const prepTime = Number.isFinite(Number(req.body?.prepTime))
    ? Math.max(1, Math.round(Number(req.body.prepTime)))
    : 10;
  const isVeg = req.body?.isVeg === undefined ? 1 : req.body.isVeg ? 1 : 0;
  const popular = req.body?.popular ? 1 : 0;

  let canteenId = parsePositiveId(req.body?.canteenId);
  if (!canteenId) {
    const first = db.prepare("SELECT id FROM canteens ORDER BY id ASC LIMIT 1").get();
    canteenId = first ? first.id : null;
  } else {
    const exists = db.prepare("SELECT id FROM canteens WHERE id = ?").get(canteenId);
    if (!exists) {
      return res.status(400).json({ error: "Selected canteen does not exist." });
    }
  }

  if (!name || !category) {
    return res.status(400).json({ error: "Name and category are required." });
  }
  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: "Price must be a non-negative number." });
  }

  const result = db
    .prepare(
      `INSERT INTO menu_items (canteen_id, name, category, description, price, image, available, prep_time, is_veg, popular)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      canteenId,
      name,
      category,
      description,
      Math.round(price * 100) / 100,
      image,
      available,
      prepTime,
      isVeg,
      popular,
    );

  const created = db
    .prepare(
      `SELECT m.id, m.canteen_id, c.name AS canteen_name, m.name, m.category, m.description, m.price, m.image, m.available, m.prep_time, m.is_veg, m.popular
       FROM menu_items m
       LEFT JOIN canteens c ON c.id = m.canteen_id
       WHERE m.id = ?`,
    )
    .get(Number(result.lastInsertRowid));

  res.status(201).json(formatMenuItem(created));
});

app.patch("/api/menu/:id", requireStaff, (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  const existing = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Menu item not found." });
  }

  const canteenId =
    req.body?.canteenId !== undefined
      ? parsePositiveId(req.body.canteenId) || existing.canteen_id
      : existing.canteen_id;
  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const category =
    req.body?.category !== undefined ? String(req.body.category).trim() : existing.category;
  const description =
    req.body?.description !== undefined
      ? String(req.body.description).trim()
      : existing.description;
  const image =
    req.body?.image !== undefined ? String(req.body.image).trim() : existing.image || "";
  const price =
    req.body?.price !== undefined ? Number(req.body.price) : existing.price;
  const stockCount =
    req.body?.stockCount !== undefined && Number.isFinite(Number(req.body.stockCount))
      ? Math.max(0, Math.round(Number(req.body.stockCount)))
      : existing.stock_count ?? 25;
  const available =
    req.body?.available !== undefined
      ? req.body.available
        ? 1
        : 0
      : stockCount === 0
        ? 0
        : existing.available;
  const prepTime =
    req.body?.prepTime !== undefined
      ? Math.max(1, Math.round(Number(req.body.prepTime)))
      : existing.prep_time;
  const isVeg =
    req.body?.isVeg !== undefined ? (req.body.isVeg ? 1 : 0) : existing.is_veg;
  const popular =
    req.body?.popular !== undefined ? (req.body.popular ? 1 : 0) : existing.popular;

  if (!name || !category) {
    return res.status(400).json({ error: "Name and category cannot be empty." });
  }
  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({ error: "Price must be a non-negative number." });
  }

  db.prepare(
    `UPDATE menu_items
     SET canteen_id = ?, name = ?, category = ?, description = ?, price = ?, image = ?, available = ?, stock_count = ?, prep_time = ?, is_veg = ?, popular = ?
     WHERE id = ?`,
  ).run(
    canteenId,
    name,
    category,
    description,
    Math.round(price * 100) / 100,
    image,
    available,
    stockCount,
    prepTime,
    isVeg,
    popular,
    id,
  );

  const updated = db
    .prepare(
      `SELECT m.id, m.canteen_id, c.name AS canteen_name, m.name, m.category, m.description, m.price, m.image, m.available, m.stock_count, m.prep_time, m.is_veg, m.popular
       FROM menu_items m
       LEFT JOIN canteens c ON c.id = m.canteen_id
       WHERE m.id = ?`,
    )
    .get(id);

  res.json(formatMenuItem(updated));
});

app.delete("/api/menu/:id", requireStaff, (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "Invalid menu item ID." });
  }

  const existing = db.prepare("SELECT id FROM menu_items WHERE id = ?").get(id);
  if (!existing) {
    return res.status(404).json({ error: "Menu item not found." });
  }

  const referenced = db
    .prepare("SELECT COUNT(*) AS count FROM order_items WHERE menu_item_id = ?")
    .get(id);

  if (referenced.count > 0) {
    db.prepare("UPDATE menu_items SET available = 0 WHERE id = ?").run(id);
    return res.json({
      deleted: false,
      markedUnavailable: true,
      message: "Item has order history, so it was marked unavailable instead of deleted.",
    });
  }

  db.prepare("DELETE FROM menu_items WHERE id = ?").run(id);
  res.json({ deleted: true });
});

// ==================== ORDERS ====================

app.get("/api/orders", requireAuth, (req, res) => {
  const status = req.query.status ? String(req.query.status) : "";
  const conditions = [];
  const params = [];

  if (req.user.role !== "staff") {
    conditions.push("o.user_id = ?");
    params.push(req.user.id);
  }

  if (req.query.canteenId && req.query.canteenId !== "all") {
    const canteenId = parsePositiveId(req.query.canteenId);
    if (!canteenId) {
      return res.status(400).json({ error: "Invalid canteenId filter." });
    }
    conditions.push("o.canteen_id = ?");
    params.push(canteenId);
  }

  if (status && status !== "all") {
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ error: "Invalid status filter." });
    }
    conditions.push("o.status = ?");
    params.push(status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  res.json(getOrdersWithItems(where, params));
});

app.get("/api/orders/track/:codeOrId", (req, res) => {
  const raw = String(req.params.codeOrId || "").trim().toUpperCase();
  if (!raw) {
    return res.status(400).json({ error: "Enter an order number or code." });
  }

  const numericPart = raw.startsWith("#") ? raw.slice(1) : raw;
  let row = db
    .prepare("SELECT id FROM orders WHERE UPPER(order_code) = ?")
    .get(numericPart);

  if (!row) {
    const id = parsePositiveId(numericPart);
    if (id) {
      row = db.prepare("SELECT id FROM orders WHERE id = ?").get(id);
    }
  }

  if (!row) {
    return res.status(404).json({ error: `Order "${raw}" was not found.` });
  }

  res.json(getOrderById(row.id));
});

app.post("/api/orders", (req, res) => {
  if (!req.body || !Array.isArray(req.body.items) || req.body.items.length === 0) {
    return res.status(400).json({
      error: "Provide at least one menu item in the items array.",
    });
  }

  const requestedItems = new Map();

  for (const item of req.body.items) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      !Number.isSafeInteger(item.menuItemId) ||
      item.menuItemId <= 0 ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      return res.status(400).json({
        error: "Each item needs a positive integer menuItemId and quantity.",
      });
    }

    const quantity = (requestedItems.get(item.menuItemId) || 0) + item.quantity;
    if (!Number.isSafeInteger(quantity) || quantity > 99) {
      return res.status(400).json({
        error: "Quantity per item must be between 1 and 99.",
      });
    }

    requestedItems.set(item.menuItemId, quantity);
  }

  const orderItems = [];
  let totalInCents = 0;
  let derivedCanteenId = parsePositiveId(req.body.canteenId);

  for (const [menuItemId, quantity] of requestedItems) {
    const menuItem = db
      .prepare("SELECT id, canteen_id, name, price, available FROM menu_items WHERE id = ?")
      .get(menuItemId);

    if (!menuItem) {
      return res.status(400).json({
        error: `Menu item ${menuItemId} was not found.`,
      });
    }

    if (!menuItem.available) {
      return res.status(409).json({
        error: `${menuItem.name} is currently unavailable.`,
      });
    }

    if (!derivedCanteenId) {
      derivedCanteenId = menuItem.canteen_id;
    }

    const unitPriceInCents = Math.round(menuItem.price * 100);
    totalInCents += unitPriceInCents * quantity;

    orderItems.push({
      menuItemId,
      name: menuItem.name,
      quantity,
      unitPrice: unitPriceInCents / 100,
    });
  }

  const customerName =
    String(req.body.customerName || "").trim() || req.user?.name || "Guest";
  const studentId =
    String(req.body.studentId || "").trim() || req.user?.studentId || "";
  const phone = String(req.body.phone || "").trim();
  const pickupSlot = PICKUP_SLOTS.includes(req.body.pickupSlot)
    ? req.body.pickupSlot
    : "ASAP";
  const notes = String(req.body.notes || "").trim().slice(0, 240);
  const paymentMethod = PAYMENT_METHODS.includes(req.body.paymentMethod)
    ? req.body.paymentMethod
    : "cash";
  const paymentStatus = paymentMethod === "cash" ? "pending" : "paid";
  const now = new Date().toISOString();

  const createOrder = db.transaction(() => {
    const orderResult = db
      .prepare(
        `INSERT INTO orders
          (user_id, canteen_id, customer_name, student_id, phone, pickup_slot, notes, payment_method, payment_status, total, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        req.user ? req.user.id : null,
        derivedCanteenId,
        customerName,
        studentId,
        phone,
        pickupSlot,
        notes,
        paymentMethod,
        paymentStatus,
        totalInCents / 100,
        now,
        now,
      );

    const orderId = Number(orderResult.lastInsertRowid);
    const orderCode = `CB-${1000 + orderId}`;
    db.prepare("UPDATE orders SET order_code = ? WHERE id = ?").run(orderCode, orderId);

    const insertOrderItem = db.prepare(
      `INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price)
       VALUES (@orderId, @menuItemId, @name, @quantity, @unitPrice)`,
    );

    for (const item of orderItems) {
      insertOrderItem.run({ ...item, orderId });
    }

    return orderId;
  });

  const orderId = createOrder();
  res.status(201).json(getOrderById(orderId));
});

app.get("/api/orders/:id", (req, res) => {
  const orderId = parsePositiveId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Order ID must be a positive integer." });
  }

  const order = getOrderById(orderId);
  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  res.json(order);
});

app.patch("/api/orders/:id/status", (req, res) => {
  const orderId = parsePositiveId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Order ID must be a positive integer." });
  }

  const status = req.body && req.body.status;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Status must be one of: ${ORDER_STATUSES.join(", ")}.`,
    });
  }

  const existing = db
    .prepare("SELECT id, status, payment_status FROM orders WHERE id = ?")
    .get(orderId);
  if (!existing) {
    return res.status(404).json({ error: "Order not found." });
  }

  const reason =
    status === "cancelled"
      ? String(req.body?.reason || "Denied by shopkeeper — item unavailable.").trim().slice(0, 240)
      : "";

  // Decrement stock cleanly when shopkeeper accepts a pending order
  if (status === "accepted" && existing.status === "pending") {
    const orderItems = db
      .prepare("SELECT menu_item_id, item_name, quantity FROM order_items WHERE order_id = ?")
      .all(orderId);

    const outOfStock = [];
    for (const oi of orderItems) {
      const m = db
        .prepare("SELECT id, available, stock_count FROM menu_items WHERE id = ?")
        .get(oi.menu_item_id);
      if (!m || !m.available || (m.stock_count ?? 25) < oi.quantity) {
        outOfStock.push(
          `${oi.item_name} (need ${oi.quantity}, in stock: ${m ? m.stock_count ?? 0 : 0})`,
        );
      }
    }

    if (outOfStock.length > 0 && !req.body?.force) {
      return res.status(409).json({
        error: `Insufficient stock: ${outOfStock.join(", ")}. Deny the request or restock first.`,
        outOfStock,
      });
    }

    const acceptTx = db.transaction(() => {
      for (const oi of orderItems) {
        const m = db
          .prepare("SELECT id, stock_count FROM menu_items WHERE id = ?")
          .get(oi.menu_item_id);
        if (!m) continue;
        const nextStock = Math.max(0, (m.stock_count ?? 25) - oi.quantity);
        db.prepare(
          "UPDATE menu_items SET stock_count = ?, available = CASE WHEN ? = 0 THEN 0 ELSE available END WHERE id = ?",
        ).run(nextStock, nextStock, m.id);
      }
      db.prepare(
        "UPDATE orders SET status = 'accepted', rejection_reason = '', updated_at = ? WHERE id = ?",
      ).run(new Date().toISOString(), orderId);
    });
    acceptTx();
    return res.json(getOrderById(orderId));
  }

  const nextPaymentStatus =
    status === "completed" ? "paid" : existing.payment_status;

  db.prepare(
    "UPDATE orders SET status = ?, payment_status = ?, rejection_reason = CASE WHEN ? != '' THEN ? ELSE rejection_reason END, updated_at = ? WHERE id = ?",
  ).run(status, nextPaymentStatus, reason, reason, new Date().toISOString(), orderId);

  res.json(getOrderById(orderId));
});

// ==================== STAFF STATS ====================

app.get("/api/stats", requireStaff, (req, res) => {
  const todayPrefix = new Date().toISOString().slice(0, 10);
  const canteenId =
    req.query.canteenId && req.query.canteenId !== "all"
      ? parsePositiveId(req.query.canteenId)
      : null;

  const orderWhere = canteenId ? "WHERE canteen_id = ?" : "";
  const orderParams = canteenId ? [canteenId] : [];
  const joinedWhere = canteenId ? "AND o.canteen_id = ?" : "";
  const menuWhere = canteenId ? "WHERE canteen_id = ?" : "";

  const summary = db
    .prepare(
      `SELECT
         COUNT(*) AS totalOrders,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) AS totalRevenue,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingCount,
         SUM(CASE WHEN status = 'accepted' THEN 1 ELSE 0 END) AS acceptedCount,
         SUM(CASE WHEN status = 'preparing' THEN 1 ELSE 0 END) AS preparingCount,
         SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) AS readyCount,
         SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedCount,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelledCount
       FROM orders
       ${orderWhere}`,
    )
    .get(...orderParams);

  const today = db
    .prepare(
      `SELECT
         COUNT(*) AS ordersToday,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) AS revenueToday
       FROM orders
       WHERE created_at LIKE ? ${canteenId ? "AND canteen_id = ?" : ""}`,
    )
    .get(`${todayPrefix}%`, ...orderParams);

  const topItems = db
    .prepare(
      `SELECT
         oi.item_name AS name,
         SUM(oi.quantity) AS unitsSold,
         ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled' ${joinedWhere}
       GROUP BY oi.item_name
       ORDER BY unitsSold DESC, revenue DESC
       LIMIT 6`,
    )
    .all(...orderParams);

  const categoryBreakdown = db
    .prepare(
      `SELECT
         COALESCE(m.category, 'Other') AS category,
         SUM(oi.quantity) AS unitsSold,
         ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN menu_items m ON m.id = oi.menu_item_id
       WHERE o.status != 'cancelled' ${joinedWhere}
       GROUP BY category
       ORDER BY revenue DESC`,
    )
    .all(...orderParams);

  const menuCount = db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN available = 1 THEN 1 ELSE 0 END) AS available
       FROM menu_items
       ${menuWhere}`,
    )
    .get(...orderParams);

  res.json({
    totalOrders: summary.totalOrders || 0,
    totalRevenue: Math.round((summary.totalRevenue || 0) * 100) / 100,
    ordersToday: today.ordersToday || 0,
    revenueToday: Math.round((today.revenueToday || 0) * 100) / 100,
    statusCounts: {
      pending: summary.pendingCount || 0,
      accepted: summary.acceptedCount || 0,
      preparing: summary.preparingCount || 0,
      ready: summary.readyCount || 0,
      completed: summary.completedCount || 0,
      cancelled: summary.cancelledCount || 0,
    },
    activeQueue:
      (summary.pendingCount || 0) +
      (summary.acceptedCount || 0) +
      (summary.preparingCount || 0) +
      (summary.readyCount || 0),
    menuTotal: menuCount.total || 0,
    menuAvailable: menuCount.available || 0,
    topItems,
    categoryBreakdown,
  });
});

// 404 & Error handler
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

app.listen(port, () => {
  console.log(`CampusBite backend listening on port ${port}`);
});
