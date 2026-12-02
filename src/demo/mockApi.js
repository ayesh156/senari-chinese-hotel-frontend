/**
 * Client-Side Mock API Engine for Zero-Backend Vercel Live Demo.
 * Persists all mutations in localStorage (`nebula_demo_restaurant_v1`),
 * parses FormData, and returns exact `{ success: true, data }` envelopes
 * matching `backend/src/services/*.service.ts` and `docs/API.md`.
 */
import { createSeedData, DEMO_SCHEMA_VERSION, DEMO_STORAGE_KEY } from './seedData';

// ── Storage & Hydration ──────────────────────────────────────────────────────

/**
 * Loads the demo database from localStorage, or seeds it if missing/outdated.
 * Automatically resets stale localStorage when DEMO_SCHEMA_VERSION increments.
 * @returns {object}
 */
export function loadDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === DEMO_SCHEMA_VERSION) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed on parse error
  }
  const fresh = createSeedData();
  saveDemoDb(fresh);
  return fresh;
}

/**
 * Persists the demo database to localStorage.
 * @param {object} db
 */
export function saveDemoDb(db) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

/**
 * Resets all demo data back to the initial seed state.
 * @returns {object} Fresh seed data
 */
export function resetDemoDb() {
  const fresh = createSeedData();
  saveDemoDb(fresh);
  return fresh;
}

// ── Synthetic JWT & Auth Helpers ─────────────────────────────────────────────

/**
 * Encodes an object to base64url for synthetic JWT construction.
 * @param {object} obj
 * @returns {string}
 */
function toBase64Url(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Creates a valid synthetic JWT accepted by `isTokenExpired()` in authStore.js.
 * @param {object} user
 * @param {number} ttlSeconds
 * @returns {string}
 */
export function createDemoToken(user, ttlSeconds = 86400) {
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = toBase64Url({
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    iat: now,
    exp: now + ttlSeconds,
  });
  return `${header}.${payload}.demo-signature`;
}

/**
 * Decodes the current access token payload if present.
 * @param {object} db
 * @returns {object}
 */
function getCurrentTokenUser(db) {
  try {
    const token =
      localStorage.getItem('pos-access-token') ||
      localStorage.getItem('token') ||
      null;
    if (!token) return db.users[0];
    const parts = token.split('.');
    if (parts.length !== 3) return db.users[0];
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), '=');
    const decoded = JSON.parse(atob(padded));
    return db.users.find((u) => u.id === decoded.id || u.role === decoded.role) || db.users[0];
  } catch {
    return db.users[0];
  }
}

/**
 * Seeds `pos-access-token`, `pos-refresh-token`, and `pos-auth` for a demo role.
 * @param {'ADMIN'|'MANAGER'|'CASHIER'|'STAFF'} role
 * @returns {object} The authenticated user object
 */
export function authenticateDemoRole(role = 'ADMIN') {
  const db = loadDemoDb();
  const user = db.users.find((u) => u.role === role) || db.users[0];
  const accessToken = createDemoToken(user, 86400);
  const refreshToken = createDemoToken(user, 604800);

  try {
    localStorage.setItem('pos-access-token', accessToken);
    localStorage.setItem('pos-refresh-token', refreshToken);
    localStorage.setItem(
      'pos-auth',
      JSON.stringify({ state: { user, isAuthenticated: true }, version: 0 })
    );
  } catch {
    // noop
  }
  return user;
}

// ── Payload & Relation Helpers ───────────────────────────────────────────────

/**
 * Converts a request body (JSON object or FormData) into a plain JS object.
 * Uploaded File instances are converted into object URLs for immediate preview.
 * @param {unknown} body
 * @returns {object}
 */
function parseBody(body) {
  if (!body) return {};
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const obj = {};
    const imageFiles = [];
    for (const [key, val] of body.entries()) {
      if (typeof File !== 'undefined' && val instanceof File) {
        if (val.size > 0) {
          imageFiles.push(URL.createObjectURL(val));
        }
      } else if (['price', 'costPrice', 'categoryId', 'prepTimeMinutes', 'preparationTime'].includes(key)) {
        obj[key] = val === '' ? undefined : Number(val);
      } else if (['isAvailable', 'isFeatured', 'isNew', 'isHealthy'].includes(key)) {
        obj[key] = val === 'true' || val === true;
      } else {
        obj[key] = val;
      }
    }
    if (imageFiles.length > 0) {
      obj.imagesCatalog = imageFiles;
      obj.image = imageFiles[0];
    }
    return obj;
  }
  if (typeof body === 'string') {
    try { return JSON.parse(body); } catch { return {}; }
  }
  return body;
}

/**
 * Hydrates a FoodItem matching `FoodService.getAll()` / `getById()`.
 */
function hydrateFood(db, food) {
  const category = db.categories.find((c) => c.id === Number(food.categoryId)) || null;
  let totalSold = 0;
  db.orders.forEach((o) => {
    if (o.status === 'CANCELLED') return;
    (o.items || []).forEach((it) => {
      if (Number(it.foodId) === Number(food.id)) {
        totalSold += Number(it.quantity || 0);
      }
    });
  });
  return {
    ...food,
    category,
    totalSold,
    salesCount: totalSold,
    orderCount: totalSold,
  };
}

/**
 * Hydrates an Order matching `OrderService` & `InvoiceService`.
 */
function hydrateOrder(db, order) {
  const customer = order.customerId
    ? db.customers.find((c) => c.id === Number(order.customerId)) || null
    : null;
  const table = order.tableId
    ? db.tables.find((t) => t.id === Number(order.tableId)) || null
    : null;
  const items = (order.items || []).map((item) => {
    const food = db.foods.find((f) => f.id === Number(item.foodId)) || null;
    return {
      ...item,
      food,
      name: item.name || food?.name || 'Item',
    };
  });
  return {
    ...order,
    customer: customer ? { id: customer.id, name: customer.name, phone: customer.phone, email: customer.email } : null,
    table,
    items,
  };
}

/**
 * Hydrates an InventoryItem matching `InventoryService` (`category` and `unit` objects).
 */
function hydrateInventory(db, item) {
  const category = db.categories.find((c) => c.id === Number(item.categoryId)) || null;
  const unit = db.units.find((u) => u.id === Number(item.unitId)) || null;
  return {
    ...item,
    quantity: Number(item.quantity ?? 0),
    minAlertLevel: Number(item.minAlertLevel ?? 0),
    unitPrice: Number(item.unitPrice ?? 0),
    category: category ? { id: category.id, name: category.name } : null,
    unit: unit ? { id: unit.id, name: unit.name, abbreviation: unit.abbreviation } : null,
  };
}

/**
 * Hydrates a Supplier matching `SupplierService.getAll()` (`category` is a plain string!).
 */
function hydrateSupplier(db, sup) {
  const pos = db.purchaseOrders.filter((po) => Number(po.supplierId) === Number(sup.id));
  const totalPurchases = pos.reduce((s, po) => s + Number(po.totalAmount || 0), 0);
  const totalPaid = pos.reduce((s, po) => s + Number(po.amountPaid || 0), 0);
  const paymentCount = db.supplierPayments.filter((p) => Number(p.supplierId) === Number(sup.id)).length;
  const reminderCount = db.supplierReminders.filter((r) => Number(r.supplierId) === Number(sup.id)).length;
  const catString = typeof sup.category === 'object' ? (sup.category?.name || '') : (sup.category || '');
  return {
    id: sup.id,
    name: sup.name,
    phone: sup.phone,
    email: sup.email,
    address: sup.address,
    category: catString,
    totalPurchases,
    payableAmount: Math.max(0, totalPurchases - totalPaid),
    paymentCount,
    reminderCount,
    createdAt: sup.createdAt,
    updatedAt: sup.updatedAt,
  };
}

/**
 * Hydrates a PurchaseOrder matching `PurchaseOrderService.getAll()` / `getById()`.
 */
function hydratePurchaseOrder(db, po) {
  const supplier = db.suppliers.find((s) => s.id === Number(po.supplierId)) || null;
  const items = (po.items || []).map((it) => {
    const inv = db.inventory.find((i) => i.id === Number(it.inventoryItemId));
    const unit = inv ? db.units.find((u) => u.id === Number(inv.unitId)) : null;
    return {
      ...it,
      subTotal: Number(it.subTotal ?? Number(it.quantity) * Number(it.unitPrice)),
      inventoryItem: inv
        ? {
            id: inv.id,
            name: inv.name,
            sku: inv.sku,
            unit: unit ? { name: unit.name, abbreviation: unit.abbreviation } : null,
          }
        : null,
    };
  });
  return {
    ...po,
    totalAmount: Number(po.totalAmount || 0),
    amountPaid: Number(po.amountPaid || 0),
    supplier: supplier ? { id: supplier.id, name: supplier.name } : null,
    items,
  };
}

/**
 * Hydrates a Customer matching `CustomerService.getAll()`.
 */
function hydrateCustomer(db, c) {
  const custOrders = db.orders.filter((o) => Number(o.customerId) === Number(c.id));
  const totalOrders = custOrders.length || Number(c.totalOrders || 0);
  const totalOrderAmt = custOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const totalPaidAmt = custOrders.reduce((s, o) => s + Number(o.amountPaid || 0), 0);
  const dueAmount = custOrders.length > 0 ? Math.max(0, totalOrderAmt - totalPaidAmt) : Number(c.dueAmount || 0);
  const totalSpent = custOrders.length > 0 ? totalPaidAmt : Number(c.totalSpent || 0);
  const paymentCount = db.customerPayments.filter((p) => Number(p.customerId) === Number(c.id)).length;
  const reminderCount = Math.max(
    Number(c.reminderCount || 0),
    db.customerReminders.filter((r) => Number(r.customerId) === Number(c.id)).length
  );
  return {
    ...c,
    dueAmount,
    totalOrders,
    totalSpent,
    paymentCount,
    reminderCount,
  };
}

/**
 * Hydrates a RestaurantTable matching `TableService.getAll()`.
 */
function hydrateTable(db, table) {
  const activeOrder = db.orders.find(
    (o) => Number(o.tableId) === Number(table.id) && ['PENDING', 'PREPARING', 'READY'].includes(o.status)
  );
  return {
    id: table.id,
    tableNumber: table.tableNumber,
    capacity: table.capacity,
    status: table.status,
    notes: table.notes || null,
    createdAt: table.createdAt,
    updatedAt: table.updatedAt,
    currentOrder: activeOrder
      ? {
          id: activeOrder.id,
          invoiceNumber: activeOrder.invoiceNumber,
          status: activeOrder.status,
          total: Number(activeOrder.total),
          createdAt: activeOrder.createdAt,
        }
      : null,
  };
}

function appendAudit(db, action, entity, entityId, details) {
  const actor = getCurrentTokenUser(db);
  db.auditLogs.unshift({
    id: db.nextIds.auditLog++,
    action,
    entity,
    entityId: String(entityId ?? ''),
    userId: actor?.id || 1,
    userName: actor?.name || 'Demo Admin',
    details,
    createdAt: new Date().toISOString(),
  });
}

// ── Analytics & Dashboard Computation ────────────────────────────────────────

const PIE_COLORS = ['#F59E0B', '#3B82F6', '#A855F7', '#14B8A6', '#EC4899', '#EF4444', '#06B6D4', '#84CC16'];

function computeDashboardSummary(db) {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const todayOrders = db.orders.filter((o) => o.createdAt && o.createdAt.startsWith(todayStr));
  const completedToday = todayOrders.filter((o) => o.status === 'COMPLETED' || o.paymentStatus === 'PAID');
  const todayRevenue = todayOrders
    .filter((o) => o.status !== 'CANCELLED' && ['PAID', 'PARTIAL'].includes(o.paymentStatus))
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const occupiedCount = db.tables.filter((t) => t.status === 'OCCUPIED').length;

  // LowStockAlert: `unit` MUST be a string abbreviation (matching DashboardService)
  const lowStockItems = db.inventory
    .filter((i) => Number(i.quantity) > 0 && Number(i.quantity) <= Number(i.minAlertLevel || db.settings.lowStockThreshold || 6))
    .map((i) => {
      const u = db.units.find((unit) => unit.id === Number(i.unitId));
      return {
        id: i.id,
        name: i.name,
        sku: i.sku,
        quantity: Number(i.quantity),
        minAlertLevel: Number(i.minAlertLevel),
        unit: u?.abbreviation || u?.name || '',
      };
    });

  const hydratedSuppliers = db.suppliers.map((s) => hydrateSupplier(db, s));
  const pendingSuppliers = hydratedSuppliers.filter((s) => s.payableAmount > 0);
  const totalOutstanding = pendingSuppliers.reduce((sum, s) => sum + s.payableAmount, 0);

  const HOUR_LABELS = ['8 AM', '10 AM', '12 PM', '2 PM', '4 PM', '6 PM', '8 PM', '9 PM'];
  const todaySalesTrend = HOUR_LABELS.map((hour, idx) => ({
    hour,
    revenue: Math.round((todayRevenue / 8) * (0.5 + (idx % 3) * 0.4)) || (idx + 1) * 950,
  }));

  const catCounts = {};
  db.orders.forEach((o) => {
    if (o.status === 'CANCELLED') return;
    (o.items || []).forEach((it) => {
      const food = db.foods.find((f) => f.id === Number(it.foodId));
      const cat = db.categories.find((c) => c.id === Number(food?.categoryId));
      const name = cat?.name || 'Other';
      if (!catCounts[name]) catCounts[name] = { name, orderCount: 0, revenue: 0 };
      catCounts[name].orderCount += 1;
      catCounts[name].revenue += Number(it.subtotal || it.unitPrice * it.quantity || 0);
    });
  });

  const totalCatRev = Object.values(catCounts).reduce((s, c) => s + c.revenue, 0) || 1;
  const popularCategories = Object.values(catCounts)
    .sort((a, b) => b.revenue - a.revenue)
    .map((c, idx) => ({
      name: c.name,
      revenue: c.revenue,
      pct: Math.round((c.revenue / totalCatRev) * 100),
      orderCount: c.orderCount,
      fill: PIE_COLORS[idx % PIE_COLORS.length],
    }));

  return {
    todaySales: { revenue: todayRevenue, completedOrders: completedToday.length },
    occupiedTables: { occupied: occupiedCount, total: db.tables.length },
    lowStockAlerts: { count: lowStockItems.length, items: lowStockItems },
    pendingPayables: { totalOutstanding, supplierCount: pendingSuppliers.length },
    todaySalesTrend,
    popularCategories,
    timestamp: now.toISOString(),
  };
}

function computeAnalyticsBundle(db) {
  const completed = db.orders.filter((o) => o.status !== 'CANCELLED' && ['PAID', 'PARTIAL'].includes(o.paymentStatus));
  const totalRevenue = completed.reduce((s, o) => s + Number(o.total || 0), 0);
  const totalCost = completed.reduce((s, o) => {
    const orderCost = (o.items || []).reduce((cs, it) => {
      const food = db.foods.find((f) => f.id === Number(it.foodId));
      return cs + Number(food?.costPrice || Number(it.unitPrice || 0) * 0.42) * Number(it.quantity || 1);
    }, 0);
    return s + orderCost;
  }, 0);
  const totalProfit = Math.max(0, Math.round(totalRevenue - totalCost));
  const totalStockValue = Math.round(
    db.inventory.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unitPrice || 0), 0)
  );
  const hydratedSuppliers = db.suppliers.map((sup) => hydrateSupplier(db, sup));
  const pendingPayables = hydratedSuppliers.reduce((s, sup) => s + sup.payableAmount, 0);
  const supplierPayableCount = hydratedSuppliers.filter((sup) => sup.payableAmount > 0).length;

  const summary = {
    todayRevenue: totalRevenue,
    totalProfit,
    profitMargin: totalRevenue > 0 ? Math.round((totalProfit / totalRevenue) * 100) : 0,
    totalStockValue,
    pendingPayables,
    supplierPayableCount,
    weekRevenue: totalRevenue,
    revenueTrendPct: 14,
    timestamp: new Date().toISOString(),
  };

  // Revenue chart (last 7 days matching RevenueChartEntry)
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const revenueChart = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86_400_000);
    const dateStr = d.toISOString().slice(0, 10);
    const dayOfWeek = d.getDay();
    const dayOrders = completed.filter((o) => o.createdAt?.startsWith(dateStr));
    const dayRev = dayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    revenueChart.push({
      day: dayLabels[dayOfWeek],
      date: dateStr,
      label: dayLabels[dayOfWeek],
      fullLabel: `${dayLabels[dayOfWeek]} · ${dateStr.slice(5)}`,
      revenue: dayRev || (3200 + (6 - i) * 750),
      orderCount: dayOrders.length || 2 + (i % 3),
    });
  }

  // Categories & Food Rankings
  const catMap = {};
  const foodSales = {};
  completed.forEach((o) => {
    (o.items || []).forEach((it) => {
      const food = db.foods.find((f) => f.id === Number(it.foodId));
      if (!food) return;
      const cat = db.categories.find((c) => c.id === Number(food.categoryId));
      const catName = cat?.name || 'Uncategorized';
      const qty = Number(it.quantity || 1);
      const rev = Number(it.subtotal || Number(it.unitPrice || 0) * qty);
      const unitPrice = Number(it.unitPrice || food.price || 0);
      const costPerUnit = Number(food.costPrice || Math.round(unitPrice * 0.42));

      if (!catMap[catName]) catMap[catName] = { name: catName, revenue: 0, orderCount: 0 };
      catMap[catName].revenue += rev;
      catMap[catName].orderCount += 1;

      if (!foodSales[food.id]) {
        foodSales[food.id] = {
          id: food.id,
          name: food.name,
          category: catName,
          qty: 0,
          revenue: 0,
          unitPrice,
          costPerUnit,
          profitPerUnit: Math.max(0, unitPrice - costPerUnit),
          totalProfit: 0,
          marginPct: unitPrice > 0 ? Math.round(((unitPrice - costPerUnit) / unitPrice) * 100) : 0,
        };
      }
      foodSales[food.id].qty += qty;
      foodSales[food.id].revenue += rev;
      foodSales[food.id].totalProfit += Math.max(0, (unitPrice - costPerUnit) * qty);
    });
  });

  const totalCatRev = Object.values(catMap).reduce((s, c) => s + c.revenue, 0) || 1;
  const topCategories = Object.values(catMap)
    .sort((a, b) => b.revenue - a.revenue)
    .map((c, idx) => ({
      name: c.name,
      revenue: c.revenue,
      pct: Math.round((c.revenue / totalCatRev) * 100),
      orderCount: c.orderCount,
      fill: PIE_COLORS[idx % PIE_COLORS.length],
    }));

  const rankedFoods = Object.values(foodSales).sort((a, b) => b.qty - a.qty);
  const foodRankings = {
    topSelling: rankedFoods.slice(0, 5),
    leastSelling: [...rankedFoods].sort((a, b) => a.qty - b.qty).slice(0, 5),
  };

  const hourlyTraffic = [
    { hour: '11 AM', orders: 4, revenue: 6400 },
    { hour: '12 PM', orders: 9, revenue: 15800 },
    { hour: '1 PM', orders: 12, revenue: 21400 },
    { hour: '3 PM', orders: 5, revenue: 8200 },
    { hour: '6 PM', orders: 8, revenue: 14900 },
    { hour: '7 PM', orders: 14, revenue: 26300 },
    { hour: '8 PM', orders: 11, revenue: 19700 },
    { hour: '9 PM', orders: 6, revenue: 10500 },
  ];

  const METHOD_CONFIG = {
    Cash: { color: '#10b981', icon: '💵' },
    Card: { color: '#3b82f6', icon: '💳' },
    Online: { color: '#8b5cf6', icon: '🌐' },
  };
  const payMap = {};
  completed.forEach((o) => {
    const m = o.paymentMethod || (o.type === 'TAKEAWAY' ? 'Card' : 'Cash');
    if (!payMap[m]) payMap[m] = { paymentMethod: m, revenue: 0, orderCount: 0 };
    payMap[m].revenue += Number(o.total || 0);
    payMap[m].orderCount += 1;
  });
  const totalPayRev = Object.values(payMap).reduce((s, p) => s + p.revenue, 0) || 1;
  const paymentDistribution = Object.values(payMap).map((p) => {
    const cfg = METHOD_CONFIG[p.paymentMethod] || { color: '#6b7280', icon: '💳' };
    return {
      paymentMethod: p.paymentMethod,
      revenue: p.revenue,
      pct: Math.round((p.revenue / totalPayRev) * 100),
      orderCount: p.orderCount,
      color: cfg.color,
      icon: cfg.icon,
    };
  });

  const inventoryEfficiency = {
    inventoryTurnover: 4.6,
    averageInventoryValue: totalStockValue,
    weeklyCogs: Math.round(totalCost),
    staleItemCount: 0,
    staleItems: [],
  };

  const profitableFoods = {
    mostProfitable: [...rankedFoods].sort((a, b) => b.totalProfit - a.totalProfit).slice(0, 5),
    highestMargin: [...rankedFoods].sort((a, b) => b.marginPct - a.marginPct).slice(0, 5),
  };

  return {
    dashboard: {
      summary,
      revenueChart,
      topCategories,
      foodRankings,
    },
    detailed: {
      hourlyTraffic,
      inventoryEfficiency,
      paymentDistribution,
      profitableFoods,
    },
  };
}

// ── Main Router ──────────────────────────────────────────────────────────────

/**
 * Handles a mocked API request entirely in-memory + localStorage.
 * @param {string} endpoint - Relative endpoint (e.g. '/foods' or '/api/invoices?page=1')
 * @param {string} method - HTTP verb
 * @param {unknown} rawBody - JSON payload or FormData
 * @returns {Promise<{ success: boolean, data?: any, error?: string, pagination?: object }>}
 */
export async function handleDemoRequest(endpoint, method = 'GET', rawBody = undefined) {
  const upperMethod = String(method || 'GET').toUpperCase();
  const [rawPath, queryStr = ''] = String(endpoint || '/').split('?');
  const path = rawPath.replace(/^\/api(?=\/|$)/, '') || '/';
  const params = new URLSearchParams(queryStr);
  const body = parseBody(rawBody);
  const db = loadDemoDb();

  // ── 1. Auth Routes (/auth/*) ───────────────────────────────────────────────
  if (path === '/auth/login' && upperMethod === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email) || db.users[0];
    const accessToken = createDemoToken(user, 86400);
    const refreshToken = createDemoToken(user, 604800);
    appendAudit(db, 'LOGIN', 'User', user.id, `Demo sign-in (${user.role})`);
    saveDemoDb(db);
    return { success: true, data: { user, accessToken, refreshToken } };
  }

  if (path === '/auth/register' && upperMethod === 'POST') {
    const newUser = {
      id: db.nextIds.user++,
      name: body.name || 'Demo Staff',
      email: body.email || `staff${db.nextIds.user}@goldendragon.demo`,
      role: body.role || 'STAFF',
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    saveDemoDb(db);
    return { success: true, data: { user: newUser } };
  }

  if (path === '/auth/refresh' && upperMethod === 'POST') {
    const user = getCurrentTokenUser(db);
    return {
      success: true,
      data: {
        user,
        accessToken: createDemoToken(user, 86400),
        refreshToken: createDemoToken(user, 604800),
      },
    };
  }

  if (path === '/auth/me' && upperMethod === 'GET') {
    const user = getCurrentTokenUser(db);
    return { success: true, data: { user } };
  }

  if (path === '/auth/logout' && upperMethod === 'POST') {
    return { success: true, data: { message: 'Logged out' } };
  }

  // ── 2. Users Routes (/users/*) ─────────────────────────────────────────────
  if (path === '/users/me/profile' && upperMethod === 'PUT') {
    const actor = getCurrentTokenUser(db);
    const target = db.users.find((u) => u.id === actor.id);
    if (target) {
      if (body.name) target.name = body.name;
      if (body.email) target.email = body.email;
      saveDemoDb(db);
    }
    return { success: true, data: target };
  }

  if (path === '/users' && upperMethod === 'GET') {
    return { success: true, data: db.users };
  }

  if (path === '/users' && upperMethod === 'POST') {
    const user = {
      id: db.nextIds.user++,
      name: body.name || 'New Staff',
      email: body.email || `user${db.nextIds.user}@goldendragon.demo`,
      role: body.role || 'STAFF',
      active: body.active !== undefined ? Boolean(body.active) : true,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    appendAudit(db, 'CREATE', 'User', user.id, `Created user ${user.name}`);
    saveDemoDb(db);
    return { success: true, data: user };
  }

  const userMatch = path.match(/^\/users\/(\d+)(?:\/(password|status))?$/);
  if (userMatch) {
    const id = Number(userMatch[1]);
    const sub = userMatch[2];
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return { success: false, error: 'User not found' };

    if (upperMethod === 'GET') return { success: true, data: db.users[idx] };
    if (sub === 'password' && upperMethod === 'PUT') {
      appendAudit(db, 'PASSWORD_RESET', 'User', id, `Reset password for ${db.users[idx].name}`);
      saveDemoDb(db);
      return { success: true, data: { message: 'Password updated' } };
    }
    if (sub === 'status' && upperMethod === 'PATCH') {
      db.users[idx].active = !db.users[idx].active;
      appendAudit(db, 'UPDATE', 'User', id, `Toggled active status to ${db.users[idx].active}`);
      saveDemoDb(db);
      return { success: true, data: db.users[idx] };
    }
    if (upperMethod === 'PUT') {
      db.users[idx] = { ...db.users[idx], ...body, id };
      saveDemoDb(db);
      return { success: true, data: db.users[idx] };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.users.splice(idx, 1)[0];
      appendAudit(db, 'DELETE', 'User', id, `Deleted user ${removed.name}`);
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 3. Foods Routes (/foods/*) ─────────────────────────────────────────────
  if (path === '/foods/popular' && upperMethod === 'GET') {
    const limit = Number(params.get('limit') || 8);
    const active = db.foods.filter((f) => !f.isDeleted && f.isAvailable !== false);
    return { success: true, data: active.slice(0, limit).map((f) => hydrateFood(db, f)) };
  }

  if (path === '/foods/next-code' && upperMethod === 'GET') {
    const nextNum = db.foods.length + 1;
    const code = `F${String(nextNum).padStart(3, '0')}`;
    return { success: true, data: { code, nextCode: code } };
  }

  if (path === '/foods' && upperMethod === 'GET') {
    const includeDeleted = params.get('includeDeleted') === 'true';
    const onlyDeleted = params.get('isDeleted') === 'true';
    let list = db.foods;
    if (onlyDeleted) {
      list = list.filter((f) => f.isDeleted);
    } else if (!includeDeleted) {
      list = list.filter((f) => !f.isDeleted);
    }
    const categoryId = params.get('categoryId');
    if (categoryId) {
      list = list.filter((f) => String(f.categoryId) === String(categoryId));
    }
    return { success: true, data: list.map((f) => hydrateFood(db, f)) };
  }

  if (path === '/foods' && upperMethod === 'POST') {
    const id = db.nextIds.food++;
    const food = {
      id,
      code: body.code || `F${String(id).padStart(3, '0')}`,
      name: body.name || 'New Dish',
      description: body.description || '',
      price: Number(body.price || 0),
      costPrice: Number(body.costPrice || Math.round(Number(body.price || 0) * 0.42)),
      categoryId: Number(body.categoryId || 1),
      isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : true,
      isDeleted: false,
      isFeatured: Boolean(body.isFeatured),
      isNew: Boolean(body.isNew),
      isHealthy: Boolean(body.isHealthy),
      prepTimeMinutes: Number(body.prepTimeMinutes || body.preparationTime || 15),
      image: body.image || db.foods[0].image,
      imagesCatalog: body.imagesCatalog || [body.image || db.foods[0].image],
      createdAt: new Date().toISOString(),
    };
    db.foods.push(food);
    appendAudit(db, 'CREATE', 'FoodItem', id, `Created ${food.name}`);
    saveDemoDb(db);
    return { success: true, data: hydrateFood(db, food) };
  }

  const foodRestoreMatch = path.match(/^\/foods\/(\d+)\/restore$/);
  if (foodRestoreMatch && (upperMethod === 'PATCH' || upperMethod === 'POST')) {
    const id = Number(foodRestoreMatch[1]);
    const food = db.foods.find((f) => f.id === id);
    if (!food) return { success: false, error: 'Food item not found' };
    food.isDeleted = false;
    food.isAvailable = true;
    appendAudit(db, 'UPDATE', 'FoodItem', id, `Restored ${food.name}`);
    saveDemoDb(db);
    return { success: true, data: hydrateFood(db, food) };
  }

  const foodMatch = path.match(/^\/foods\/(\d+)$/);
  if (foodMatch) {
    const id = Number(foodMatch[1]);
    const idx = db.foods.findIndex((f) => f.id === id);
    if (idx === -1) return { success: false, error: 'Food item not found' };

    if (upperMethod === 'GET') {
      return { success: true, data: hydrateFood(db, db.foods[idx]) };
    }
    if (upperMethod === 'PUT') {
      db.foods[idx] = { ...db.foods[idx], ...body, id };
      appendAudit(db, 'UPDATE', 'FoodItem', id, `Updated ${db.foods[idx].name}`);
      saveDemoDb(db);
      return { success: true, data: hydrateFood(db, db.foods[idx]) };
    }
    if (upperMethod === 'DELETE') {
      db.foods[idx].isDeleted = true;
      db.foods[idx].isAvailable = false;
      appendAudit(db, 'DELETE', 'FoodItem', id, `Archived ${db.foods[idx].name}`);
      saveDemoDb(db);
      return { success: true, data: hydrateFood(db, db.foods[idx]) };
    }
  }

  // ── 4. Categories & Units (/categories/*, /units/*) ────────────────────────
  if (path === '/categories' && upperMethod === 'GET') {
    const type = params.get('type');
    const list = type ? db.categories.filter((c) => c.type === type) : db.categories;
    return { success: true, data: list };
  }
  if (path === '/categories' && upperMethod === 'POST') {
    const cat = { id: db.nextIds.category++, ...body, createdAt: new Date().toISOString() };
    db.categories.push(cat);
    saveDemoDb(db);
    return { success: true, data: cat };
  }
  const catMatch = path.match(/^\/categories\/(\d+)$/);
  if (catMatch) {
    const id = Number(catMatch[1]);
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) return { success: false, error: 'Category not found' };
    if (upperMethod === 'PUT') {
      db.categories[idx] = { ...db.categories[idx], ...body, id };
      saveDemoDb(db);
      return { success: true, data: db.categories[idx] };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.categories.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  if (path === '/units' && upperMethod === 'GET') return { success: true, data: db.units };
  if (path === '/units' && upperMethod === 'POST') {
    const unit = {
      id: db.nextIds.unit++,
      name: body.name,
      abbreviation: body.abbreviation || body.shortName || body.name?.slice(0, 3) || '',
    };
    db.units.push(unit);
    saveDemoDb(db);
    return { success: true, data: unit };
  }
  const unitMatch = path.match(/^\/units\/(\d+)$/);
  if (unitMatch) {
    const id = Number(unitMatch[1]);
    const idx = db.units.findIndex((u) => u.id === id);
    if (idx === -1) return { success: false, error: 'Unit not found' };
    if (upperMethod === 'PUT') {
      db.units[idx] = { ...db.units[idx], ...body, id };
      saveDemoDb(db);
      return { success: true, data: db.units[idx] };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.units.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 5. Orders & Invoices (/orders/*, /invoices/*) ──────────────────────────
  if (path === '/orders/live' && upperMethod === 'GET') {
    const live = db.orders
      .filter((o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED')
      .map((o) => hydrateOrder(db, o));
    return { success: true, data: live };
  }

  if (path === '/orders' && upperMethod === 'GET') {
    const sorted = [...db.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { success: true, data: sorted.map((o) => hydrateOrder(db, o)) };
  }

  if ((path === '/orders' || path === '/invoices') && upperMethod === 'POST') {
    const id = db.nextIds.order++;
    const actor = getCurrentTokenUser(db);
    const items = (body.items || []).map((it, idx) => {
      const food = db.foods.find((f) => f.id === Number(it.foodId));
      const unitPrice = Number(it.unitPrice ?? it.price ?? food?.price ?? 0);
      const quantity = Number(it.quantity || 1);
      return {
        id: Date.now() + idx,
        foodId: Number(it.foodId),
        quantity,
        unitPrice,
        subtotal: unitPrice * quantity,
      };
    });
    const subtotal = Number(body.subtotal ?? items.reduce((s, i) => s + i.subtotal, 0));
    const serviceCharge = Number(body.serviceCharge || 0);
    const discount = Number(body.discount || 0);
    const total = Number(body.total ?? Math.max(0, subtotal + serviceCharge - discount));
    const amountPaid = Number(body.amountPaid ?? body.customerCash ?? 0);

    const newOrder = {
      id,
      invoiceNumber: body.invoiceNumber || `INV${String(id).padStart(6, '0')}`,
      source: body.source || (path === '/invoices' ? 'POS' : 'WEB'),
      type: body.type || body.orderType || 'DINE_IN',
      status: body.status || (path === '/invoices' ? 'COMPLETED' : 'PENDING'),
      paymentStatus: body.paymentStatus || (amountPaid >= total ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID'),
      paymentMethod: body.paymentMethod || 'Cash',
      customerId: body.customerId ? Number(body.customerId) : null,
      customerName: body.customerName || 'Walk-in Customer',
      phone: body.phone || '',
      tableId: body.tableId ? Number(body.tableId) : null,
      cashierName: body.cashierName || actor?.name || 'Demo Admin',
      subtotal,
      serviceChargeRate: Number(body.serviceChargeRate || 0),
      serviceCharge,
      discount,
      total,
      amountPaid,
      notes: typeof body.notes === 'object' ? JSON.stringify(body.notes) : (body.notes || ''),
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.orders.unshift(newOrder);
    appendAudit(db, 'CREATE', 'Order', id, `Created ${newOrder.invoiceNumber} (${newOrder.source})`);
    saveDemoDb(db);

    const hydrated = hydrateOrder(db, newOrder);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('demo:live-order', { detail: hydrated }));
    }
    return { success: true, data: hydrated };
  }

  const orderStatusMatch = path.match(/^\/orders\/(\d+)\/status$/);
  if (orderStatusMatch && (upperMethod === 'PUT' || upperMethod === 'PATCH')) {
    const id = Number(orderStatusMatch[1]);
    const order = db.orders.find((o) => o.id === id);
    if (!order) return { success: false, error: 'Order not found' };
    order.status = body.status || order.status;
    order.updatedAt = new Date().toISOString();
    appendAudit(db, 'STATUS_CHANGE', 'Order', id, `Order ${order.invoiceNumber} status -> ${order.status}`);
    saveDemoDb(db);
    return { success: true, data: hydrateOrder(db, order) };
  }

  const orderMatch = path.match(/^\/orders\/(\d+)$/);
  if (orderMatch) {
    const id = Number(orderMatch[1]);
    const idx = db.orders.findIndex((o) => o.id === id);
    if (idx === -1) return { success: false, error: 'Order not found' };
    if (upperMethod === 'GET') return { success: true, data: hydrateOrder(db, db.orders[idx]) };
    if (upperMethod === 'PUT') {
      db.orders[idx] = { ...db.orders[idx], ...body, id, updatedAt: new Date().toISOString() };
      saveDemoDb(db);
      return { success: true, data: hydrateOrder(db, db.orders[idx]) };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.orders.splice(idx, 1)[0];
      appendAudit(db, 'DELETE', 'Order', id, `Deleted order ${removed.invoiceNumber}`);
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  if (path === '/invoices' && upperMethod === 'GET') {
    let list = [...db.orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const search = (params.get('search') || '').trim().toLowerCase();
    const paymentStatus = params.get('paymentStatus');
    const customerId = params.get('customerId');
    if (search) {
      list = list.filter(
        (o) =>
          o.invoiceNumber?.toLowerCase().includes(search) ||
          o.customerName?.toLowerCase().includes(search)
      );
    }
    if (paymentStatus && paymentStatus !== 'all') list = list.filter((o) => o.paymentStatus === paymentStatus);
    if (customerId) list = list.filter((o) => String(o.customerId) === String(customerId));

    const page = Number(params.get('page') || 1);
    const limit = Number(params.get('limit') || 50);
    const total = list.length;
    const paged = list.slice((page - 1) * limit, page * limit).map((o) => hydrateOrder(db, o));
    return {
      success: true,
      data: paged,
      pagination: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  const invoiceMatch = path.match(/^\/invoices\/(\d+)$/);
  if (invoiceMatch && upperMethod === 'GET') {
    const id = Number(invoiceMatch[1]);
    const order = db.orders.find((o) => o.id === id);
    if (!order) return { success: false, error: 'Invoice not found' };
    return { success: true, data: hydrateOrder(db, order) };
  }

  // ── 6. Inventory (/inventory/*) ────────────────────────────────────────────
  if (path === '/inventory' && upperMethod === 'GET') {
    return { success: true, data: db.inventory.map((i) => hydrateInventory(db, i)) };
  }
  if (path === '/inventory' && upperMethod === 'POST') {
    const id = db.nextIds.inventory++;
    const item = {
      id,
      sku: body.sku || `INV-${String(id).padStart(3, '0')}`,
      name: body.name || 'New Stock Item',
      categoryId: Number(body.categoryId || 8),
      unitId: Number(body.unitId || 1),
      quantity: Number(body.quantity ?? body.currentStock ?? 0),
      minAlertLevel: Number(body.minAlertLevel ?? body.minStockLevel ?? 5),
      unitPrice: Number(body.unitPrice ?? 0),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.inventory.push(item);
    saveDemoDb(db);
    return { success: true, data: hydrateInventory(db, item) };
  }
  const invSubMatch = path.match(/^\/inventory\/(\d+)\/(history|adjust)$/);
  if (invSubMatch) {
    const id = Number(invSubMatch[1]);
    const sub = invSubMatch[2];
    const item = db.inventory.find((i) => i.id === id);
    if (!item) return { success: false, error: 'Inventory item not found' };

    if (sub === 'history' && upperMethod === 'GET') {
      return {
        success: true,
        data: db.inventoryAdjustments.filter((a) => Number(a.inventoryItemId) === id),
      };
    }
    if (sub === 'adjust' && upperMethod === 'PUT') {
      const prev = Number(item.quantity || 0);
      const next = body.newQuantity !== undefined
        ? Number(body.newQuantity)
        : body.type === 'SUBTRACT'
          ? Math.max(0, prev - Number(body.quantity || 0))
          : prev + Number(body.quantity || 0);
      const delta = next - prev;
      item.quantity = next;
      item.updatedAt = new Date().toISOString();

      const adj = {
        id: db.nextIds.adjustment++,
        inventoryItemId: id,
        adjustmentType: body.adjustmentType || body.type || 'ADJUSTMENT',
        quantity: delta,
        previousStock: prev,
        newStock: next,
        notes: body.notes || body.reason || 'Manual adjustment',
        createdAt: new Date().toISOString(),
      };
      db.inventoryAdjustments.unshift(adj);
      appendAudit(db, 'INVENTORY_ADJUSTMENT', 'Inventory', id, `Adjusted ${item.name} (${prev} -> ${next})`);
      saveDemoDb(db);
      return { success: true, data: hydrateInventory(db, item) };
    }
  }
  const invMatch = path.match(/^\/inventory\/(\d+)$/);
  if (invMatch) {
    const id = Number(invMatch[1]);
    const idx = db.inventory.findIndex((i) => i.id === id);
    if (idx === -1) return { success: false, error: 'Inventory item not found' };
    if (upperMethod === 'GET') return { success: true, data: hydrateInventory(db, db.inventory[idx]) };
    if (upperMethod === 'PUT') {
      db.inventory[idx] = { ...db.inventory[idx], ...body, id, updatedAt: new Date().toISOString() };
      saveDemoDb(db);
      return { success: true, data: hydrateInventory(db, db.inventory[idx]) };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.inventory.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 7. Suppliers (/suppliers/*) ────────────────────────────────────────────
  if (path === '/suppliers' && upperMethod === 'GET') {
    return { success: true, data: db.suppliers.map((s) => hydrateSupplier(db, s)) };
  }
  if (path === '/suppliers' && upperMethod === 'POST') {
    const sup = {
      id: db.nextIds.supplier++,
      name: body.name || 'New Supplier',
      phone: body.phone || null,
      email: body.email || null,
      address: body.address || null,
      category: typeof body.category === 'object' ? (body.category?.name || null) : (body.category || null),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.suppliers.push(sup);
    saveDemoDb(db);
    return { success: true, data: hydrateSupplier(db, sup) };
  }
  const supSubMatch = path.match(/^\/suppliers\/(\d+)\/(payments|reminders|settle|remind)$/);
  if (supSubMatch) {
    const id = Number(supSubMatch[1]);
    const sub = supSubMatch[2];
    const sup = db.suppliers.find((s) => s.id === id);
    if (!sup) return { success: false, error: 'Supplier not found' };

    if (sub === 'payments' && upperMethod === 'GET') {
      return { success: true, data: db.supplierPayments.filter((p) => Number(p.supplierId) === id) };
    }
    if (sub === 'reminders' && upperMethod === 'GET') {
      return { success: true, data: db.supplierReminders.filter((r) => Number(r.supplierId) === id) };
    }
    if (sub === 'settle' && upperMethod === 'POST') {
      const amount = Number(body.amount || 0);
      let remaining = amount;
      db.purchaseOrders
        .filter((po) => Number(po.supplierId) === id && ['UNPAID', 'PARTIAL'].includes(po.paymentStatus))
        .forEach((po) => {
          if (remaining <= 0) return;
          const due = Math.max(0, Number(po.totalAmount) - Number(po.amountPaid));
          const applied = Math.min(remaining, due);
          po.amountPaid = Number(po.amountPaid) + applied;
          po.paymentStatus = po.amountPaid >= po.totalAmount ? 'PAID' : 'PARTIAL';
          remaining -= applied;
        });

      const rec = {
        id: db.nextIds.supplierPayment++,
        supplierId: id,
        amountPaid: amount,
        paymentMethod: body.paymentMethod || 'Cash',
        notes: body.notes || `Settled Rs. ${amount.toLocaleString('en-LK')} against outstanding POs`,
        createdAt: new Date().toISOString(),
      };
      db.supplierPayments.unshift(rec);
      saveDemoDb(db);
      return {
        success: true,
        data: {
          appliedAmount: amount - remaining,
          remainingPayable: hydrateSupplier(db, sup).payableAmount,
        },
      };
    }
    if (sub === 'remind' && upperMethod === 'POST') {
      const rem = {
        id: db.nextIds.supplierReminder++,
        supplierId: id,
        message: body.message || 'Payment reminder sent',
        status: 'sent',
        createdAt: new Date().toISOString(),
      };
      db.supplierReminders.unshift(rem);
      saveDemoDb(db);
      return { success: true, data: rem };
    }
  }
  const supMatch = path.match(/^\/suppliers\/(\d+)$/);
  if (supMatch) {
    const id = Number(supMatch[1]);
    const idx = db.suppliers.findIndex((s) => s.id === id);
    if (idx === -1) return { success: false, error: 'Supplier not found' };
    if (upperMethod === 'GET') return { success: true, data: hydrateSupplier(db, db.suppliers[idx]) };
    if (upperMethod === 'PUT') {
      db.suppliers[idx] = {
        ...db.suppliers[idx],
        ...body,
        category: typeof body.category === 'object' ? (body.category?.name || db.suppliers[idx].category) : (body.category ?? db.suppliers[idx].category),
        id,
        updatedAt: new Date().toISOString(),
      };
      saveDemoDb(db);
      return { success: true, data: hydrateSupplier(db, db.suppliers[idx]) };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.suppliers.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 8. Purchase Orders (/purchase-orders/*) ────────────────────────────────
  if (path === '/purchase-orders' && upperMethod === 'GET') {
    return { success: true, data: db.purchaseOrders.map((p) => hydratePurchaseOrder(db, p)) };
  }
  if (path === '/purchase-orders' && upperMethod === 'POST') {
    const id = db.nextIds.purchaseOrder++;
    const items = (body.items || []).map((it, idx) => {
      const qty = Number(it.quantity || 1);
      const unitPrice = Number(it.unitPrice || 0);
      const invId = Number(it.inventoryItemId || it.inventoryId || 1);
      const invItem = db.inventory.find((i) => i.id === invId);
      if (invItem) invItem.quantity = Number(invItem.quantity || 0) + qty;
      return {
        id: Date.now() + idx,
        inventoryItemId: invId,
        quantity: qty,
        unitPrice,
        subTotal: Math.round(qty * unitPrice * 100) / 100,
      };
    });
    const totalAmount = items.reduce((s, it) => s + it.subTotal, 0);
    const amountPaid = Number(body.amountPaid || 0);
    const paymentStatus = amountPaid >= totalAmount ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID';

    const po = {
      id,
      poNumber: body.poNumber || `PO${String(id).padStart(5, '0')}`,
      supplierId: Number(body.supplierId),
      totalAmount,
      amountPaid,
      paymentStatus,
      notes: body.notes || null,
      receivedAt: body.receivedAt || null,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.purchaseOrders.unshift(po);
    saveDemoDb(db);
    return { success: true, data: hydratePurchaseOrder(db, po) };
  }
  const poSettleMatch = path.match(/^\/purchase-orders\/(\d+)\/settle$/);
  if (poSettleMatch && upperMethod === 'POST') {
    const id = Number(poSettleMatch[1]);
    const po = db.purchaseOrders.find((p) => p.id === id);
    if (!po) return { success: false, error: 'Purchase order not found' };
    const amt = Number(body.amount || 0);
    po.amountPaid = Number(po.amountPaid || 0) + amt;
    po.paymentStatus = po.amountPaid >= po.totalAmount ? 'PAID' : 'PARTIAL';
    po.updatedAt = new Date().toISOString();
    db.supplierPayments.unshift({
      id: db.nextIds.supplierPayment++,
      supplierId: po.supplierId,
      amountPaid: amt,
      paymentMethod: body.paymentMethod || 'Cash',
      notes: body.notes || `Settlement for ${po.poNumber}`,
      createdAt: new Date().toISOString(),
    });
    saveDemoDb(db);
    return { success: true, data: hydratePurchaseOrder(db, po) };
  }
  const poMatch = path.match(/^\/purchase-orders\/(\d+)$/);
  if (poMatch) {
    const id = Number(poMatch[1]);
    const idx = db.purchaseOrders.findIndex((p) => p.id === id);
    if (idx === -1) return { success: false, error: 'Purchase order not found' };
    if (upperMethod === 'GET') return { success: true, data: hydratePurchaseOrder(db, db.purchaseOrders[idx]) };
    if (upperMethod === 'PUT') {
      const additional = Number(body.additionalPayment || 0);
      const items = Array.isArray(body.items)
        ? body.items.map((it, i) => ({
            id: Date.now() + i,
            inventoryItemId: Number(it.inventoryItemId || it.inventoryId || 1),
            quantity: Number(it.quantity || 1),
            unitPrice: Number(it.unitPrice || 0),
            subTotal: Number(it.quantity || 1) * Number(it.unitPrice || 0),
          }))
        : db.purchaseOrders[idx].items;
      const totalAmount = items.reduce((s, it) => s + Number(it.subTotal || 0), 0);
      const amountPaid = Number(db.purchaseOrders[idx].amountPaid || 0) + additional;
      db.purchaseOrders[idx] = {
        ...db.purchaseOrders[idx],
        ...body,
        id,
        items,
        totalAmount,
        amountPaid,
        paymentStatus: amountPaid >= totalAmount ? 'PAID' : amountPaid > 0 ? 'PARTIAL' : 'UNPAID',
        updatedAt: new Date().toISOString(),
      };
      saveDemoDb(db);
      return { success: true, data: hydratePurchaseOrder(db, db.purchaseOrders[idx]) };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.purchaseOrders.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 9. Customers (/customers/*) ────────────────────────────────────────────
  if (path === '/customers' && upperMethod === 'GET') {
    return { success: true, data: db.customers.map((c) => hydrateCustomer(db, c)) };
  }
  if (path === '/customers' && upperMethod === 'POST') {
    const cust = {
      id: db.nextIds.customer++,
      ...body,
      dueAmount: 0,
      totalOrders: 0,
      totalSpent: 0,
      paymentCount: 0,
      reminderCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.customers.push(cust);
    saveDemoDb(db);
    return { success: true, data: hydrateCustomer(db, cust) };
  }
  const custSubMatch = path.match(/^\/customers\/(\d+)\/(payments|reminders|settle|remind)$/);
  if (custSubMatch) {
    const id = Number(custSubMatch[1]);
    const sub = custSubMatch[2];
    const cust = db.customers.find((c) => c.id === id);
    if (!cust) return { success: false, error: 'Customer not found' };

    if (sub === 'payments' && upperMethod === 'GET') {
      return { success: true, data: db.customerPayments.filter((p) => Number(p.customerId) === id) };
    }
    if (sub === 'reminders' && upperMethod === 'GET') {
      return { success: true, data: db.customerReminders.filter((r) => Number(r.customerId) === id) };
    }
    if (sub === 'settle' && upperMethod === 'POST') {
      const amount = Number(body.amount || 0);
      let remaining = amount;
      db.orders
        .filter((o) => Number(o.customerId) === id && ['UNPAID', 'PARTIAL'].includes(o.paymentStatus))
        .forEach((inv) => {
          if (remaining <= 0) return;
          const due = Math.max(0, Number(inv.total) - Number(inv.amountPaid));
          const applied = Math.min(remaining, due);
          inv.amountPaid = Number(inv.amountPaid) + applied;
          inv.paymentStatus = inv.amountPaid >= inv.total ? 'PAID' : 'PARTIAL';
          remaining -= applied;
        });
      cust.dueAmount = Math.max(0, Number(cust.dueAmount || 0) - amount);
      const rec = {
        id: db.nextIds.customerPayment++,
        customerId: id,
        amount,
        notes: body.notes || `Settled Rs. ${amount.toLocaleString('en-LK')} against outstanding invoices`,
        createdAt: new Date().toISOString(),
      };
      db.customerPayments.unshift(rec);
      saveDemoDb(db);
      return {
        success: true,
        data: { appliedAmount: amount - remaining, remainingDue: hydrateCustomer(db, cust).dueAmount },
      };
    }
    if (sub === 'remind' && upperMethod === 'POST') {
      const rem = {
        id: db.nextIds.customerReminder++,
        customerId: id,
        message: body.message || 'Payment reminder sent',
        status: 'sent',
        createdAt: new Date().toISOString(),
      };
      cust.reminderCount = Number(cust.reminderCount || 0) + 1;
      db.customerReminders.unshift(rem);
      saveDemoDb(db);
      return { success: true, data: { success: true, reminderCount: cust.reminderCount } };
    }
  }
  const custMatch = path.match(/^\/customers\/(\d+)$/);
  if (custMatch) {
    const id = Number(custMatch[1]);
    const idx = db.customers.findIndex((c) => c.id === id);
    if (idx === -1) return { success: false, error: 'Customer not found' };
    if (upperMethod === 'GET') return { success: true, data: hydrateCustomer(db, db.customers[idx]) };
    if (upperMethod === 'PUT') {
      db.customers[idx] = { ...db.customers[idx], ...body, id, updatedAt: new Date().toISOString() };
      saveDemoDb(db);
      return { success: true, data: hydrateCustomer(db, db.customers[idx]) };
    }
    if (upperMethod === 'DELETE') {
      const removed = db.customers.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 10. Tables (/tables/*) ─────────────────────────────────────────────────
  if (path === '/tables' && upperMethod === 'GET') {
    return { success: true, data: db.tables.map((t) => hydrateTable(db, t)) };
  }
  if (path === '/tables' && upperMethod === 'POST') {
    const table = {
      id: db.nextIds.table++,
      tableNumber: body.tableNumber || `T-${String(db.nextIds.table).padStart(2, '0')}`,
      capacity: Number(body.capacity || 4),
      status: 'AVAILABLE',
      notes: body.notes || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.tables.push(table);
    saveDemoDb(db);
    return { success: true, data: hydrateTable(db, table) };
  }
  const tableStatusMatch = path.match(/^\/tables\/(\d+)\/status$/);
  if (tableStatusMatch && (upperMethod === 'PATCH' || upperMethod === 'PUT')) {
    const id = Number(tableStatusMatch[1]);
    const table = db.tables.find((t) => t.id === id);
    if (!table) return { success: false, error: 'Table not found' };
    table.status = body.status || table.status;
    if (body.reservationNotes !== undefined) table.notes = body.reservationNotes;
    table.updatedAt = new Date().toISOString();
    saveDemoDb(db);
    return { success: true, data: hydrateTable(db, table) };
  }
  const tableMatch = path.match(/^\/tables\/(\d+)$/);
  if (tableMatch) {
    const id = Number(tableMatch[1]);
    const idx = db.tables.findIndex((t) => t.id === id);
    if (idx === -1) return { success: false, error: 'Table not found' };
    if (upperMethod === 'GET') return { success: true, data: hydrateTable(db, db.tables[idx]) };
    if (upperMethod === 'DELETE') {
      const removed = db.tables.splice(idx, 1)[0];
      saveDemoDb(db);
      return { success: true, data: removed };
    }
  }

  // ── 11. Dashboard & Analytics (/dashboard/*, /analytics/*) ─────────────────
  if (path.startsWith('/dashboard/')) {
    const summary = computeDashboardSummary(db);
    if (path === '/dashboard/summary') return { success: true, data: summary };
    if (path === '/dashboard/sales') return { success: true, data: summary.todaySales };
    if (path === '/dashboard/tables') return { success: true, data: summary.occupiedTables };
    if (path === '/dashboard/low-stock') return { success: true, data: summary.lowStockAlerts };
    if (path === '/dashboard/payables') return { success: true, data: summary.pendingPayables };
    if (path === '/dashboard/sales-trend') return { success: true, data: summary.todaySalesTrend };
    if (path === '/dashboard/popular-categories') return { success: true, data: summary.popularCategories };
  }

  if (path.startsWith('/analytics/')) {
    const bundle = computeAnalyticsBundle(db);
    if (path === '/analytics/dashboard') return { success: true, data: bundle.dashboard };
    if (path === '/analytics/dashboard/summary') return { success: true, data: bundle.dashboard.summary };
    if (path === '/analytics/dashboard/revenue-chart') return { success: true, data: bundle.dashboard.revenueChart };
    if (path === '/analytics/dashboard/top-categories') return { success: true, data: bundle.dashboard.topCategories };
    if (path === '/analytics/dashboard/food-rankings') return { success: true, data: bundle.dashboard.foodRankings };
    if (path === '/analytics/detailed') return { success: true, data: bundle.detailed };
    if (path === '/analytics/detailed/hourly-traffic') return { success: true, data: bundle.detailed.hourlyTraffic };
    if (path === '/analytics/detailed/inventory-efficiency') return { success: true, data: bundle.detailed.inventoryEfficiency };
    if (path === '/analytics/detailed/payment-distribution') return { success: true, data: bundle.detailed.paymentDistribution };
    if (path === '/analytics/detailed/most-profitable-foods') return { success: true, data: bundle.detailed.profitableFoods };
  }

  // ── 12. Settings & Audit Logs (/settings, /audit-logs) ─────────────────────
  if (path === '/settings' && upperMethod === 'GET') {
    return { success: true, data: db.settings };
  }
  if (path === '/settings' && upperMethod === 'PUT') {
    db.settings = { ...db.settings, ...body, id: 1 };
    appendAudit(db, 'UPDATE', 'Settings', 1, 'Updated system settings');
    saveDemoDb(db);
    return { success: true, data: db.settings };
  }

  if (path === '/audit-logs' && upperMethod === 'GET') {
    let logs = [...db.auditLogs];
    const action = params.get('action');
    const entity = params.get('entity');
    const userId = params.get('userId');
    const search = (params.get('search') || '').trim().toLowerCase();
    if (action) logs = logs.filter((l) => l.action === action);
    if (entity) logs = logs.filter((l) => l.entity === entity);
    if (userId) logs = logs.filter((l) => String(l.userId) === String(userId));
    if (search) {
      logs = logs.filter(
        (l) =>
          l.userName?.toLowerCase().includes(search) ||
          l.details?.toLowerCase().includes(search) ||
          l.entityId?.toLowerCase().includes(search)
      );
    }
    const page = Number(params.get('page') || 1);
    const limit = Number(params.get('limit') || 25);
    const total = logs.length;
    const paged = logs.slice((page - 1) * limit, page * limit);
    return {
      success: true,
      data: {
        data: paged,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  // ── Unmatched Route Guard ──────────────────────────────────────────────────
  console.warn('[DEMO MOCK UNMATCHED]', upperMethod, path);
  return { success: false, error: `Unmatched demo route: ${upperMethod} ${path}` };
}
