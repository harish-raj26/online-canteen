const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");

const db = new Database(path.join(__dirname, "campusbite.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || "").split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(key, "hex");
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((col) => col.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS campuses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    short_code TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    accent_color TEXT NOT NULL DEFAULT '#173c30',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS canteens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    short_code TEXT NOT NULL,
    building TEXT NOT NULL,
    location TEXT NOT NULL,
    hours TEXT NOT NULL,
    rating REAL NOT NULL DEFAULT 4.5,
    avg_prep INTEGER NOT NULL DEFAULT 10,
    specialty TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    accent_color TEXT NOT NULL DEFAULT '#173c30',
    map_x REAL NOT NULL DEFAULT 50,
    map_y REAL NOT NULL DEFAULT 50,
    walk_mins INTEGER NOT NULL DEFAULT 3,
    is_open INTEGER NOT NULL DEFAULT 1 CHECK (is_open IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL CHECK (price >= 0),
    available INTEGER NOT NULL DEFAULT 1 CHECK (available IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    status TEXT NOT NULL DEFAULT 'pending',
    total REAL NOT NULL CHECK (total >= 0),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL CHECK (unit_price >= 0)
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'staff')),
    student_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_order_items_order_id
    ON order_items(order_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id
    ON sessions(user_id);
`);

// Safe additive migrations
ensureColumn("menu_items", "prep_time", "INTEGER NOT NULL DEFAULT 10");
ensureColumn("menu_items", "is_veg", "INTEGER NOT NULL DEFAULT 1 CHECK (is_veg IN (0, 1))");
ensureColumn("menu_items", "popular", "INTEGER NOT NULL DEFAULT 0 CHECK (popular IN (0, 1))");
ensureColumn("menu_items", "image", "TEXT NOT NULL DEFAULT ''");
ensureColumn("menu_items", "stock_count", "INTEGER NOT NULL DEFAULT 25");
ensureColumn("menu_items", "canteen_id", "INTEGER REFERENCES canteens(id)");
ensureColumn("canteens", "campus_id", "INTEGER REFERENCES campuses(id)");

ensureColumn("orders", "order_code", "TEXT");
ensureColumn("orders", "user_id", "INTEGER REFERENCES users(id) ON DELETE SET NULL");
ensureColumn("orders", "canteen_id", "INTEGER REFERENCES canteens(id)");
ensureColumn("orders", "customer_name", "TEXT NOT NULL DEFAULT 'Guest'");
ensureColumn("orders", "student_id", "TEXT NOT NULL DEFAULT ''");
ensureColumn("orders", "phone", "TEXT NOT NULL DEFAULT ''");
ensureColumn("orders", "pickup_slot", "TEXT NOT NULL DEFAULT 'ASAP'");
ensureColumn("orders", "notes", "TEXT NOT NULL DEFAULT ''");
ensureColumn("orders", "payment_method", "TEXT NOT NULL DEFAULT 'cash'");
ensureColumn("orders", "payment_status", "TEXT NOT NULL DEFAULT 'pending'");
ensureColumn("orders", "rejection_reason", "TEXT NOT NULL DEFAULT ''");
ensureColumn("orders", "updated_at", "TEXT");

db.exec("CREATE INDEX IF NOT EXISTS idx_canteens_campus_id ON canteens(campus_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_menu_items_canteen_id ON menu_items(canteen_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code)");
db.exec("CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)");
db.exec("CREATE INDEX IF NOT EXISTS idx_orders_canteen_id ON orders(canteen_id)");

// Seed canteens across the virtual campus map
const canteenSeeds = [
  {
    name: "Main Quad Canteen",
    short_code: "MQ",
    building: "Central Academic Block",
    location: "Ground Floor, North Courtyard",
    hours: "8:00 AM – 8:00 PM",
    rating: 4.6,
    avg_prep: 8,
    specialty: "Wraps, Sandwiches & Chai",
    description: "The campus hub for quick lunch wraps, grilled sandwiches, and hot chai between lectures.",
    accent_color: "#173c30",
    map_x: 47,
    map_y: 44,
    walk_mins: 2,
    is_open: 1,
  },
  {
    name: "Tech Brew Café",
    short_code: "TB",
    building: "CS & IT Block",
    location: "Atrium Lobby, Wing A",
    hours: "8:30 AM – 9:30 PM",
    rating: 4.8,
    avg_prep: 5,
    specialty: "Cold Coffee, Shakes & Desserts",
    description: "Favorite hangout for coders — artisan cold coffee, warm brownies, and light bites.",
    accent_color: "#2b5b7a",
    map_x: 24,
    map_y: 30,
    walk_mins: 4,
    is_open: 1,
  },
  {
    name: "South Courtyard Kitchen",
    short_code: "SC",
    building: "Mechanical & Civil Wing",
    location: "East Veranda, Opp. Workshop",
    hours: "7:30 AM – 6:30 PM",
    rating: 4.7,
    avg_prep: 11,
    specialty: "Dosas, Idli & South Indian Meals",
    description: "Crispy dosas, fluffy idlis, hot sambar, and authentic filter coffee served all day.",
    accent_color: "#7a4d22",
    map_x: 74,
    map_y: 33,
    walk_mins: 5,
    is_open: 1,
  },
  {
    name: "Hostel Night Canteen",
    short_code: "HN",
    building: "Student Hostel Zone",
    location: "Beside Hostel Block B Gate",
    hours: "11:00 AM – 1:00 AM",
    rating: 4.5,
    avg_prep: 12,
    specialty: "Maggi, Fried Rice & Rolls",
    description: "Late-night savior serving spicy rolls, cheesy maggi, momos, and sizzling fried rice.",
    accent_color: "#5b3b75",
    map_x: 27,
    map_y: 74,
    walk_mins: 6,
    is_open: 1,
  },
  {
    name: "Juice & Fresh Bar",
    short_code: "JF",
    building: "Sports Complex",
    location: "Pavilion Corner, Near Courts",
    hours: "7:00 AM – 8:30 PM",
    rating: 4.9,
    avg_prep: 4,
    specialty: "Fresh Juices, Smoothies & Bowls",
    description: "Post-workout hydration with cold-pressed juices, protein shakes, and fresh fruit bowls.",
    accent_color: "#2b7346",
    map_x: 74,
    map_y: 71,
    walk_mins: 5,
    is_open: 1,
  },
];

// Each menu item is mapped to its natural canteen
const sampleItems = [
  // Main Quad Canteen
  {
    canteenName: "Main Quad Canteen",
    name: "Campus Veg Sandwich",
    category: "Snacks",
    description: "Grilled sandwich with fresh cucumber, tomato, mint chutney & cheese.",
    price: 80,
    available: 1,
    prep_time: 8,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Main Quad Canteen",
    name: "Paneer Wrap",
    category: "Meals",
    description: "Smoky spiced paneer and crisp veggies rolled in warm flatbread.",
    price: 120,
    available: 1,
    prep_time: 12,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Main Quad Canteen",
    name: "Masala Chai",
    category: "Drinks",
    description: "Freshly brewed Indian spiced milk tea with ginger and cardamom.",
    price: 20,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Main Quad Canteen",
    name: "Samosa",
    category: "Snacks",
    description: "Two golden crispy potato samosas served with mint & tamarind chutney.",
    price: 30,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Main Quad Canteen",
    name: "Veg Burger",
    category: "Snacks",
    description: "Crispy vegetable patty layered with lettuce, tomato, and house sauce.",
    price: 90,
    available: 1,
    prep_time: 10,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Main Quad Canteen",
    name: "Gulab Jamun",
    category: "Desserts",
    description: "Two warm melt-in-the-mouth milk dumplings soaked in rose syrup.",
    price: 40,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 0,
  },

  // Tech Brew Café
  {
    canteenName: "Tech Brew Café",
    name: "Cold Coffee",
    category: "Drinks",
    description: "Thick chilled coffee blended with milk, cocoa, and a scoop of cream.",
    price: 70,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Tech Brew Café",
    name: "Chocolate Brownie",
    category: "Desserts",
    description: "Warm fudgy dark chocolate brownie with toasted walnut crunch.",
    price: 65,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Tech Brew Café",
    name: "Iced Caramel Latte",
    category: "Drinks",
    description: "Double espresso poured over chilled milk and golden caramel syrup.",
    price: 95,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Tech Brew Café",
    name: "Peri Peri Cheese Toast",
    category: "Snacks",
    description: "Toasted sourdough topped with melted mozzarella and peri peri spice.",
    price: 85,
    available: 1,
    prep_time: 7,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Tech Brew Café",
    name: "Pesto Club Sandwich",
    category: "Meals",
    description: "Triple-decker basil pesto toast layered with grilled veggies & feta.",
    price: 130,
    available: 1,
    prep_time: 9,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Tech Brew Café",
    name: "Blueberry Muffin",
    category: "Desserts",
    description: "Soft bakery muffin bursting with juicy wild blueberries.",
    price: 55,
    available: 1,
    prep_time: 3,
    is_veg: 1,
    popular: 0,
  },

  // South Courtyard Kitchen
  {
    canteenName: "South Courtyard Kitchen",
    name: "Masala Dosa",
    category: "Meals",
    description: "Crisp fermented crepe stuffed with spiced potato filling and chutneys.",
    price: 95,
    available: 1,
    prep_time: 12,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "South Courtyard Kitchen",
    name: "Steamed Idli Sambar",
    category: "Meals",
    description: "Three soft rice cakes served with piping hot drumstick sambar.",
    price: 55,
    available: 1,
    prep_time: 6,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "South Courtyard Kitchen",
    name: "Medu Vada Plate",
    category: "Snacks",
    description: "Two crispy lentil fritters paired with coconut and tomato chutneys.",
    price: 60,
    available: 1,
    prep_time: 7,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "South Courtyard Kitchen",
    name: "Filter Coffee",
    category: "Drinks",
    description: "Authentic frothy South Indian brass-tumbler degree filter coffee.",
    price: 30,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "South Courtyard Kitchen",
    name: "Ghee Onion Uttapam",
    category: "Meals",
    description: "Thick savory pancake loaded with caramelized onions, chili & ghee.",
    price: 105,
    available: 1,
    prep_time: 11,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "South Courtyard Kitchen",
    name: "Mysore Pak",
    category: "Desserts",
    description: "Classic melt-in-mouth roasted gram flour and pure ghee sweet.",
    price: 45,
    available: 1,
    prep_time: 3,
    is_veg: 1,
    popular: 0,
  },

  // Hostel Night Canteen
  {
    canteenName: "Hostel Night Canteen",
    name: "Veg Fried Rice",
    category: "Meals",
    description: "Wok-tossed basmati rice with crunchy veggies, garlic, and soy glaze.",
    price: 110,
    available: 1,
    prep_time: 14,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Hostel Night Canteen",
    name: "Chicken Tikka Roll",
    category: "Meals",
    description: "Char-grilled chicken tikka with pickled onions wrapped in paratha.",
    price: 145,
    available: 1,
    prep_time: 14,
    is_veg: 0,
    popular: 1,
  },
  {
    canteenName: "Hostel Night Canteen",
    name: "Cheese Masala Maggi",
    category: "Snacks",
    description: "Double masala Maggi noodles topped with butter and melted cheddar.",
    price: 65,
    available: 1,
    prep_time: 8,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Hostel Night Canteen",
    name: "Steamed Veg Momos",
    category: "Snacks",
    description: "Eight juicy Himalayan dumplings served with fiery red garlic chutney.",
    price: 80,
    available: 1,
    prep_time: 10,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Hostel Night Canteen",
    name: "Aloo Paratha Combo",
    category: "Meals",
    description: "Two stuffed tandoori parathas with fresh curd, butter, and pickle.",
    price: 100,
    available: 1,
    prep_time: 13,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Hostel Night Canteen",
    name: "Oreo Thickshake",
    category: "Drinks",
    description: "Creamy late-night milkshake blended with crushed Oreo cookies.",
    price: 85,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 0,
  },

  // Juice & Fresh Bar
  {
    canteenName: "Juice & Fresh Bar",
    name: "Fresh Lime Soda",
    category: "Drinks",
    description: "Sparkling lime soda served chilled — sweet, salty, or mixed.",
    price: 50,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Juice & Fresh Bar",
    name: "Mango Mint Cooler",
    category: "Drinks",
    description: "Fresh Alphonso mango pulp shaken with crushed mint and chilled lime.",
    price: 75,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Juice & Fresh Bar",
    name: "Watermelon Cold Press",
    category: "Drinks",
    description: "100% pure cold-pressed watermelon juice with zero added sugar.",
    price: 60,
    available: 1,
    prep_time: 3,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Juice & Fresh Bar",
    name: "Banana Peanut Smoothie",
    category: "Drinks",
    description: "Energy-packed post-gym blend with ripe banana, peanut butter & oats.",
    price: 110,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 1,
  },
  {
    canteenName: "Juice & Fresh Bar",
    name: "Seasonal Fruit Bowl",
    category: "Snacks",
    description: "Chilled bowl of papaya, apple, melon, grapes & chia honey drizzle.",
    price: 90,
    available: 1,
    prep_time: 5,
    is_veg: 1,
    popular: 0,
  },
  {
    canteenName: "Juice & Fresh Bar",
    name: "Berry Yogurt Parfait",
    category: "Desserts",
    description: "Layered Greek yogurt, crunchy granola, berries, and wildflower honey.",
    price: 120,
    available: 1,
    prep_time: 4,
    is_veg: 1,
    popular: 0,
  },
];

const seedDatabase = db.transaction(() => {
  // Seed default campus
  const findCampus = db.prepare("SELECT id FROM campuses WHERE name = ?");
  const insertCampus = db.prepare(`
    INSERT INTO campuses (name, short_code, city, description, accent_color)
    VALUES (@name, @short_code, @city, @description, @accent_color)
  `);

  let defaultCampusRow = findCampus.get("CampusBite University");
  let defaultCampusId;
  if (!defaultCampusRow) {
    const res = insertCampus.run({
      name: "CampusBite University",
      short_code: "CBU",
      city: "Bengaluru",
      description: "Main engineering & sciences campus with 5 popular food spots.",
      accent_color: "#173c30",
    });
    defaultCampusId = Number(res.lastInsertRowid);
  } else {
    defaultCampusId = defaultCampusRow.id;
  }

  const findCanteen = db.prepare("SELECT id FROM canteens WHERE name = ?");
  const insertCanteen = db.prepare(`
    INSERT INTO canteens
      (campus_id, name, short_code, building, location, hours, rating, avg_prep, specialty, description, accent_color, map_x, map_y, walk_mins, is_open)
    VALUES
      (@campus_id, @name, @short_code, @building, @location, @hours, @rating, @avg_prep, @specialty, @description, @accent_color, @map_x, @map_y, @walk_mins, @is_open)
  `);
  const updateCanteen = db.prepare(`
    UPDATE canteens
    SET short_code = @short_code, building = @building, location = @location, hours = @hours,
        rating = @rating, avg_prep = @avg_prep, specialty = @specialty, description = @description,
        accent_color = @accent_color, map_x = @map_x, map_y = @map_y, walk_mins = @walk_mins,
        campus_id = COALESCE(campus_id, @campus_id)
    WHERE name = @name
  `);

  const canteenIdByName = new Map();
  for (const canteen of canteenSeeds) {
    const existing = findCanteen.get(canteen.name);
    if (!existing) {
      const result = insertCanteen.run({ ...canteen, campus_id: defaultCampusId });
      canteenIdByName.set(canteen.name, Number(result.lastInsertRowid));
    } else {
      updateCanteen.run({ ...canteen, campus_id: defaultCampusId });
      canteenIdByName.set(canteen.name, existing.id);
    }
  }

  db.prepare("UPDATE canteens SET campus_id = ? WHERE campus_id IS NULL").run(
    defaultCampusId,
  );

  const defaultCanteenId = canteenIdByName.get("Main Quad Canteen");

  // Backfill menu items & assign to natural canteens
  const findMenuItem = db.prepare("SELECT id FROM menu_items WHERE name = ?");
  const insertMenuItem = db.prepare(`
    INSERT INTO menu_items (canteen_id, name, category, description, price, available, prep_time, is_veg, popular)
    VALUES (@canteen_id, @name, @category, @description, @price, @available, @prep_time, @is_veg, @popular)
  `);
  const updateItemMeta = db.prepare(`
    UPDATE menu_items
    SET canteen_id = @canteen_id, prep_time = @prep_time, is_veg = @is_veg, popular = @popular
    WHERE name = @name
  `);

  for (const item of sampleItems) {
    const canteen_id = canteenIdByName.get(item.canteenName) || defaultCanteenId;
    if (!findMenuItem.get(item.name)) {
      insertMenuItem.run({ ...item, canteen_id });
    } else {
      updateItemMeta.run({ ...item, canteen_id });
    }
  }

  // Ensure any custom menu item without a canteen gets Main Quad
  db.prepare("UPDATE menu_items SET canteen_id = ? WHERE canteen_id IS NULL").run(
    defaultCanteenId,
  );

  // Backfill order codes, updated_at, and canteen_id on pre-existing orders
  const missingOrders = db
    .prepare(
      "SELECT id, created_at, order_code, updated_at, canteen_id FROM orders WHERE order_code IS NULL OR order_code = '' OR canteen_id IS NULL",
    )
    .all();
  const backfillOrder = db.prepare(
    "UPDATE orders SET order_code = ?, updated_at = ?, canteen_id = ? WHERE id = ?",
  );
  for (const row of missingOrders) {
    backfillOrder.run(
      row.order_code || `CB-${1000 + row.id}`,
      row.updated_at || row.created_at,
      row.canteen_id || defaultCanteenId,
      row.id,
    );
  }

  // Seed default users
  const findUser = db.prepare("SELECT id FROM users WHERE email = ?");
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, student_id)
    VALUES (@name, @email, @password_hash, @role, @student_id)
  `);

  if (!findUser.get("staff@campusbite.edu")) {
    insertUser.run({
      name: "Canteen Manager",
      email: "staff@campusbite.edu",
      password_hash: hashPassword("staff123"),
      role: "staff",
      student_id: "STAFF-01",
    });
  }

  if (!findUser.get("student@campusbite.edu")) {
    insertUser.run({
      name: "Aarav Sharma",
      email: "student@campusbite.edu",
      password_hash: hashPassword("student123"),
      role: "student",
      student_id: "CB2026-104",
    });
  }
});

seedDatabase();

module.exports = {
  db,
  hashPassword,
  verifyPassword,
};
