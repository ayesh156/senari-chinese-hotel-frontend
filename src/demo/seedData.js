/**
 * Demo Mode Seed Dataset (`DEMO_SCHEMA_VERSION = 2`).
 * Aligned 1:1 with backend Prisma service return shapes (`unit.abbreviation`,
 * `supplier.category` string, `customer.dueAmount`, `inventory.quantity`,
 * `purchaseOrder.amountPaid`, etc.) and curated 800x600 Unsplash food images.
 */
import { BRAND } from '../config/brand';

export const DEMO_SCHEMA_VERSION = 2;
export const DEMO_STORAGE_KEY = 'nebula_demo_restaurant_v1';

// ── Relative Date Helpers ────────────────────────────────────────────────────
const minutesAgo = (m) => new Date(Date.now() - m * 60_000).toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
const daysAgo = (d) => new Date(Date.now() - d * 86_400_000).toISOString();
const daysFromNow = (d) => new Date(Date.now() + d * 86_400_000).toISOString().split('T')[0];

/**
 * Curated uniform-resolution (w=800&h=600&fit=crop&q=85) food images.
 */
const FOOD_IMAGES = {
  friedRice: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800&h=600&fit=crop&q=85',
  noodles: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800&h=600&fit=crop&q=85',
  dimSum: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?w=800&h=600&fit=crop&q=85',
  cuttlefish: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=800&h=600&fit=crop&q=85',
  sweetSour: 'https://images.unsplash.com/photo-1525755662778-989d0524087e?w=800&h=600&fit=crop&q=85',
  chiliPrawn: 'https://images.unsplash.com/photo-1559847844-5315695dadae?w=800&h=600&fit=crop&q=85',
  pepperBeef: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=800&h=600&fit=crop&q=85',
  cornSoup: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&h=600&fit=crop&q=85',
  kottu: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=800&h=600&fit=crop&q=85',
  springRolls: 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?w=800&h=600&fit=crop&q=85',
  kungPao: 'https://images.unsplash.com/photo-1525755662778-989d0524087e?w=800&h=600&fit=crop&q=85',
  lycheeTea: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&h=600&fit=crop&q=85',
  abalone: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=800&h=600&fit=crop&q=85',
};

/**
 * Builds a fresh, deep-cloned demo database state with relative dates
 * and exact backend Prisma field shapes.
 * @returns {object} Initialized demo database
 */
export function createSeedData() {
  const users = [
    { id: 1, name: 'Demo Admin', email: 'admin@goldendragon.demo', role: 'ADMIN', active: true, createdAt: daysAgo(30) },
    { id: 2, name: 'Kasun Perera', email: 'manager@goldendragon.demo', role: 'MANAGER', active: true, createdAt: daysAgo(25) },
    { id: 3, name: 'Nimali Silva', email: 'cashier@goldendragon.demo', role: 'CASHIER', active: true, createdAt: daysAgo(20) },
    { id: 4, name: 'Ruwan Fernando', email: 'staff@goldendragon.demo', role: 'STAFF', active: true, createdAt: daysAgo(15) },
  ];

  const categories = [
    { id: 1, name: 'Fried Rice', type: 'FOOD', description: 'Wok-tossed signature rice dishes', createdAt: daysAgo(30) },
    { id: 2, name: 'Noodles', type: 'FOOD', description: 'Hand-pulled & stir-fried noodles', createdAt: daysAgo(30) },
    { id: 3, name: 'Dim Sum', type: 'FOOD', description: 'Steamed & pan-seared dumplings', createdAt: daysAgo(30) },
    { id: 4, name: 'Seafood', type: 'FOOD', description: 'Fresh Southern coast seafood specials', createdAt: daysAgo(30) },
    { id: 5, name: 'Mains & Grill', type: 'FOOD', description: 'Sizzling meats & chef specials', createdAt: daysAgo(30) },
    { id: 6, name: 'Soups & Starters', type: 'FOOD', description: 'Hot broths & crispy appetizers', createdAt: daysAgo(30) },
    { id: 7, name: 'Beverages', type: 'FOOD', description: 'Chilled teas & mocktails', createdAt: daysAgo(30) },
    { id: 8, name: 'Grains & Noodles', type: 'INVENTORY', description: 'Dry staples & rice', createdAt: daysAgo(30) },
    { id: 9, name: 'Proteins & Seafood', type: 'INVENTORY', description: 'Fresh meats, prawns & cuttlefish', createdAt: daysAgo(30) },
    { id: 10, name: 'Sauces & Spices', type: 'INVENTORY', description: 'Soy, chili paste & aromatics', createdAt: daysAgo(30) },
    { id: 11, name: 'Produce', type: 'SUPPLIER', description: 'Vegetable & herb suppliers', createdAt: daysAgo(30) },
    { id: 12, name: 'Seafood', type: 'SUPPLIER', description: 'Coastal seafood & poultry suppliers', createdAt: daysAgo(30) },
    { id: 13, name: 'Dry Goods', type: 'SUPPLIER', description: 'Sauces, noodles & dry staples', createdAt: daysAgo(30) },
  ];

  const units = [
    { id: 1, name: 'Kilogram', abbreviation: 'kg' },
    { id: 2, name: 'Gram', abbreviation: 'g' },
    { id: 3, name: 'Litre', abbreviation: 'L' },
    { id: 4, name: 'Bottle', abbreviation: 'btl' },
    { id: 5, name: 'Pieces', abbreviation: 'pcs' },
    { id: 6, name: 'Pack', abbreviation: 'pack' },
  ];

  const foods = [
    {
      id: 1, code: 'F001', name: 'Yangzhou Special Fried Rice',
      description: 'Wok-tossed basmati rice with roast chicken, prawns, egg & spring onions.',
      price: 1650, costPrice: 720, categoryId: 1, isAvailable: true, isDeleted: false,
      isFeatured: true, isNew: false, isHealthy: false, prepTimeMinutes: 15,
      image: FOOD_IMAGES.friedRice, imagesCatalog: [FOOD_IMAGES.friedRice],
      createdAt: daysAgo(28),
    },
    {
      id: 2, code: 'F002', name: 'Hot Butter Cuttlefish',
      description: 'Golden crispy cuttlefish tossed in garlic chili butter & curry leaves.',
      price: 2250, costPrice: 1050, categoryId: 4, isAvailable: true, isDeleted: false,
      isFeatured: true, isNew: false, isHealthy: false, prepTimeMinutes: 18,
      image: FOOD_IMAGES.cuttlefish, imagesCatalog: [FOOD_IMAGES.cuttlefish],
      createdAt: daysAgo(28),
    },
    {
      id: 3, code: 'F003', name: 'Szechuan Chicken Noodles',
      description: 'Fiery wok-charred egg noodles with tender chicken strips & bok choy.',
      price: 1450, costPrice: 620, categoryId: 2, isAvailable: true, isDeleted: false,
      isFeatured: true, isNew: false, isHealthy: false, prepTimeMinutes: 15,
      image: FOOD_IMAGES.noodles, imagesCatalog: [FOOD_IMAGES.noodles],
      createdAt: daysAgo(26),
    },
    {
      id: 4, code: 'F004', name: 'Steamed Prawn Dim Sum (6 pcs)',
      description: 'Delicate crystal dumplings filled with spiced tiger prawns & ginger.',
      price: 1350, costPrice: 580, categoryId: 3, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: true, isHealthy: true, prepTimeMinutes: 12,
      image: FOOD_IMAGES.dimSum, imagesCatalog: [FOOD_IMAGES.dimSum],
      createdAt: daysAgo(25),
    },
    {
      id: 5, code: 'F005', name: 'Crispy Sweet & Sour Chicken',
      description: 'Golden chicken bites glazed in tangy pineapple & bell pepper sauce.',
      price: 1750, costPrice: 780, categoryId: 5, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: false, isHealthy: false, prepTimeMinutes: 16,
      image: FOOD_IMAGES.sweetSour, imagesCatalog: [FOOD_IMAGES.sweetSour],
      createdAt: daysAgo(24),
    },
    {
      id: 6, code: 'F006', name: 'Chili Garlic King Prawns',
      description: 'Jumbo prawns seared in roasted garlic, red chili & oyster glaze.',
      price: 2650, costPrice: 1250, categoryId: 4, isAvailable: true, isDeleted: false,
      isFeatured: true, isNew: false, isHealthy: false, prepTimeMinutes: 20,
      image: FOOD_IMAGES.chiliPrawn, imagesCatalog: [FOOD_IMAGES.chiliPrawn],
      createdAt: daysAgo(22),
    },
    {
      id: 7, code: 'F007', name: 'Black Pepper Sizzling Beef',
      description: 'Tender beef strips stir-fried with crushed black pepper & shallots.',
      price: 2400, costPrice: 1120, categoryId: 5, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: false, isHealthy: false, prepTimeMinutes: 18,
      image: FOOD_IMAGES.pepperBeef, imagesCatalog: [FOOD_IMAGES.pepperBeef],
      createdAt: daysAgo(20),
    },
    {
      id: 8, code: 'F008', name: 'Chicken & Sweet Corn Soup',
      description: 'Velvety Cantonese broth with shredded chicken, sweet corn & egg ribbons.',
      price: 850, costPrice: 310, categoryId: 6, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: false, isHealthy: true, prepTimeMinutes: 10,
      image: FOOD_IMAGES.cornSoup, imagesCatalog: [FOOD_IMAGES.cornSoup],
      createdAt: daysAgo(18),
    },
    {
      id: 9, code: 'F009', name: 'Dragon Wok Seafood Kottu',
      description: 'Sri Lankan street-style kottu infused with Chinese chili oil & seafood.',
      price: 1850, costPrice: 840, categoryId: 2, isAvailable: true, isDeleted: false,
      isFeatured: true, isNew: true, isHealthy: false, prepTimeMinutes: 15,
      image: FOOD_IMAGES.kottu, imagesCatalog: [FOOD_IMAGES.kottu],
      createdAt: daysAgo(16),
    },
    {
      id: 10, code: 'F010', name: 'Crispy Vegetable Spring Rolls (4 pcs)',
      description: 'Golden pastry rolls stuffed with julienned cabbage, carrots & glass noodles.',
      price: 750, costPrice: 280, categoryId: 6, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: false, isHealthy: true, prepTimeMinutes: 10,
      image: FOOD_IMAGES.springRolls, imagesCatalog: [FOOD_IMAGES.springRolls],
      createdAt: daysAgo(15),
    },
    {
      id: 11, code: 'F011', name: 'Kung Pao Cashew Chicken',
      description: 'Savory-spicy stir fry with roasted cashews, dried chilies & scallions.',
      price: 1890, costPrice: 850, categoryId: 5, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: false, isHealthy: false, prepTimeMinutes: 16,
      image: FOOD_IMAGES.kungPao, imagesCatalog: [FOOD_IMAGES.kungPao],
      createdAt: daysAgo(14),
    },
    {
      id: 12, code: 'F012', name: 'Iced Lychee & Jasmine Tea',
      description: 'Refreshing cold-brewed jasmine green tea with sweet lychee pearls.',
      price: 650, costPrice: 190, categoryId: 7, isAvailable: true, isDeleted: false,
      isFeatured: false, isNew: true, isHealthy: true, prepTimeMinutes: 5,
      image: FOOD_IMAGES.lycheeTea, imagesCatalog: [FOOD_IMAGES.lycheeTea],
      createdAt: daysAgo(12),
    },
    // Archived item for Soft Delete / Restore verification
    {
      id: 13, code: 'F013', name: 'Braised Abalone Chef Special',
      description: 'Seasonal banquet delicacy (archived sample item for restore testing).',
      price: 4200, costPrice: 2100, categoryId: 4, isAvailable: false, isDeleted: true,
      isFeatured: false, isNew: false, isHealthy: false, prepTimeMinutes: 25,
      image: FOOD_IMAGES.abalone, imagesCatalog: [FOOD_IMAGES.abalone],
      createdAt: daysAgo(30),
    },
  ];

  const tables = [
    { id: 1, tableNumber: 'T-01', capacity: 2, status: 'AVAILABLE', notes: 'Window', createdAt: daysAgo(30), updatedAt: daysAgo(1) },
    { id: 2, tableNumber: 'T-02', capacity: 4, status: 'OCCUPIED', notes: 'Main Hall', createdAt: daysAgo(30), updatedAt: minutesAgo(28) },
    { id: 3, tableNumber: 'T-03', capacity: 4, status: 'AVAILABLE', notes: 'Main Hall', createdAt: daysAgo(30), updatedAt: hoursAgo(3) },
    { id: 4, tableNumber: 'T-04', capacity: 6, status: 'RESERVED', notes: 'VIP Corner — 7:30 PM', createdAt: daysAgo(30), updatedAt: hoursAgo(1) },
    { id: 5, tableNumber: 'T-05', capacity: 4, status: 'OCCUPIED', notes: 'Garden', createdAt: daysAgo(30), updatedAt: minutesAgo(45) },
    { id: 6, tableNumber: 'T-06', capacity: 2, status: 'AVAILABLE', notes: 'Window', createdAt: daysAgo(30), updatedAt: daysAgo(1) },
    { id: 7, tableNumber: 'T-07', capacity: 8, status: 'AVAILABLE', notes: 'Family Lounge', createdAt: daysAgo(30), updatedAt: daysAgo(1) },
    { id: 8, tableNumber: 'T-08', capacity: 4, status: 'RESERVED', notes: 'Garden — 8:00 PM', createdAt: daysAgo(30), updatedAt: hoursAgo(2) },
  ];

  const customers = [
    { id: 1, name: 'Dilshan Jayawardena', phone: '077 451 2290', email: 'dilshan@example.com', address: '18 Beach Rd, Matara', nic: '199214500123', image: null, dueAmount: 2450, totalOrders: 5, totalSpent: 14800, paymentCount: 1, reminderCount: 1, createdAt: daysAgo(25), updatedAt: daysAgo(1) },
    { id: 2, name: 'Tharushi Perera', phone: '071 882 3341', email: 'tharushi@example.com', address: '42 Galle Rd, Matara', nic: null, image: null, dueAmount: 0, totalOrders: 4, totalSpent: 9600, paymentCount: 0, reminderCount: 0, createdAt: daysAgo(20), updatedAt: daysAgo(1) },
    { id: 3, name: 'Amila Wickramasinghe', phone: '076 339 1120', email: 'amila@example.com', address: '9 Station Rd, Weligama', nic: null, image: null, dueAmount: 1850, totalOrders: 3, totalSpent: 11200, paymentCount: 1, reminderCount: 0, createdAt: daysAgo(15), updatedAt: hoursAgo(3) },
    { id: 4, name: 'Sanduni Fernando', phone: '075 910 4452', email: 'sanduni@example.com', address: '105 Rahula Rd, Matara', nic: null, image: null, dueAmount: 0, totalOrders: 2, totalSpent: 6400, paymentCount: 0, reminderCount: 0, createdAt: daysAgo(10), updatedAt: minutesAgo(45) },
  ];

  const customerPayments = [
    { id: 1, customerId: 1, amount: 3500, notes: 'Settled previous dine-in balance', createdAt: daysAgo(4) },
    { id: 2, customerId: 3, amount: 2000, notes: 'Partial settlement against outstanding invoices', createdAt: daysAgo(2) },
  ];

  const customerReminders = [
    { id: 1, customerId: 1, message: `Friendly reminder: Rs. 2,450 pending at ${BRAND.name}.`, status: 'sent', createdAt: daysAgo(1) },
  ];

  const orders = [
    {
      id: 101, invoiceNumber: 'INV000101', source: 'WEB', type: 'TAKEAWAY', status: 'PENDING',
      paymentStatus: 'UNPAID', paymentMethod: 'Cash', customerId: 2, customerName: 'Tharushi Perera',
      phone: '071 882 3341', tableId: null, cashierName: 'Demo Admin',
      subtotal: 3900, serviceChargeRate: 0, serviceCharge: 0, discount: 0, total: 3900, amountPaid: 0,
      notes: JSON.stringify({ customerName: 'Tharushi Perera', phone: '071 882 3341', arrivalDate: daysFromNow(0), arrivalTime: '19:30' }),
      items: [
        { id: 1, foodId: 2, quantity: 1, unitPrice: 2250, subtotal: 2250 },
        { id: 2, foodId: 1, quantity: 1, unitPrice: 1650, subtotal: 1650 },
      ],
      createdAt: minutesAgo(12), updatedAt: minutesAgo(12),
    },
    {
      id: 102, invoiceNumber: 'INV000102', source: 'POS', type: 'DINE_IN', status: 'PREPARING',
      paymentStatus: 'UNPAID', paymentMethod: 'Cash', customerId: null, customerName: 'Walk-in Customer',
      tableId: 2, tableNumber: 'T-02', cashierName: 'Nimali Silva',
      subtotal: 4100, serviceChargeRate: 10, serviceCharge: 410, discount: 0, total: 4510, amountPaid: 0,
      notes: '',
      items: [
        { id: 3, foodId: 6, quantity: 1, unitPrice: 2650, subtotal: 2650 },
        { id: 4, foodId: 3, quantity: 1, unitPrice: 1450, subtotal: 1450 },
      ],
      createdAt: minutesAgo(28), updatedAt: minutesAgo(20),
    },
    {
      id: 103, invoiceNumber: 'INV000103', source: 'POS', type: 'DINE_IN', status: 'READY',
      paymentStatus: 'PAID', paymentMethod: 'Card', customerId: 4, customerName: 'Sanduni Fernando',
      tableId: 5, tableNumber: 'T-05', cashierName: 'Nimali Silva',
      subtotal: 3100, serviceChargeRate: 10, serviceCharge: 310, discount: 0, total: 3410, amountPaid: 3410,
      notes: '',
      items: [
        { id: 5, foodId: 4, quantity: 1, unitPrice: 1350, subtotal: 1350 },
        { id: 6, foodId: 5, quantity: 1, unitPrice: 1750, subtotal: 1750 },
      ],
      createdAt: minutesAgo(45), updatedAt: minutesAgo(10),
    },
    {
      id: 104, invoiceNumber: 'INV000104', source: 'POS', type: 'TAKEAWAY', status: 'COMPLETED',
      paymentStatus: 'PAID', paymentMethod: 'Cash', customerId: 1, customerName: 'Dilshan Jayawardena',
      tableId: null, cashierName: 'Demo Admin',
      subtotal: 4550, serviceChargeRate: 0, serviceCharge: 0, discount: 300, total: 4250, amountPaid: 5000,
      notes: '',
      items: [
        { id: 7, foodId: 7, quantity: 1, unitPrice: 2400, subtotal: 2400 },
        { id: 8, foodId: 8, quantity: 1, unitPrice: 850, subtotal: 850 },
        { id: 9, foodId: 12, quantity: 2, unitPrice: 650, subtotal: 1300 },
      ],
      createdAt: hoursAgo(2), updatedAt: hoursAgo(1),
    },
    {
      id: 105, invoiceNumber: 'INV000105', source: 'POS', type: 'DINE_IN', status: 'COMPLETED',
      paymentStatus: 'PARTIAL', paymentMethod: 'Cash', customerId: 3, customerName: 'Amila Wickramasinghe',
      tableId: 3, tableNumber: 'T-03', cashierName: 'Kasun Perera',
      subtotal: 3700, serviceChargeRate: 10, serviceCharge: 370, discount: 0, total: 4070, amountPaid: 2220,
      notes: '',
      items: [
        { id: 10, foodId: 9, quantity: 2, unitPrice: 1850, subtotal: 3700 },
      ],
      createdAt: hoursAgo(4), updatedAt: hoursAgo(3),
    },
    {
      id: 106, invoiceNumber: 'INV000106', source: 'WEB', type: 'TAKEAWAY', status: 'COMPLETED',
      paymentStatus: 'PAID', paymentMethod: 'Card', customerId: 2, customerName: 'Tharushi Perera',
      tableId: null, cashierName: 'Nimali Silva',
      subtotal: 3300, serviceChargeRate: 0, serviceCharge: 0, discount: 0, total: 3300, amountPaid: 3300,
      notes: '',
      items: [
        { id: 11, foodId: 1, quantity: 2, unitPrice: 1650, subtotal: 3300 },
      ],
      createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
    {
      id: 107, invoiceNumber: 'INV000107', source: 'POS', type: 'DINE_IN', status: 'COMPLETED',
      paymentStatus: 'PAID', paymentMethod: 'Cash', customerId: 1, customerName: 'Dilshan Jayawardena',
      tableId: 2, tableNumber: 'T-02', cashierName: 'Demo Admin',
      subtotal: 4900, serviceChargeRate: 10, serviceCharge: 490, discount: 0, total: 5390, amountPaid: 5500,
      notes: '',
      items: [
        { id: 12, foodId: 2, quantity: 1, unitPrice: 2250, subtotal: 2250 },
        { id: 13, foodId: 6, quantity: 1, unitPrice: 2650, subtotal: 2650 },
      ],
      createdAt: daysAgo(3), updatedAt: daysAgo(3),
    },
    {
      id: 108, invoiceNumber: 'INV000108', source: 'POS', type: 'TAKEAWAY', status: 'COMPLETED',
      paymentStatus: 'PAID', paymentMethod: 'Card', customerId: null, customerName: 'Walk-in Customer',
      tableId: null, cashierName: 'Kasun Perera',
      subtotal: 2640, serviceChargeRate: 0, serviceCharge: 0, discount: 0, total: 2640, amountPaid: 2640,
      notes: '',
      items: [
        { id: 14, foodId: 11, quantity: 1, unitPrice: 1890, subtotal: 1890 },
        { id: 15, foodId: 10, quantity: 1, unitPrice: 750, subtotal: 750 },
      ],
      createdAt: daysAgo(6), updatedAt: daysAgo(6),
    },
  ];

  // Matches InventoryItem Prisma model (`quantity`, `minAlertLevel`, `unitPrice`)
  const inventory = [
    { id: 1, name: 'Basmati Rice (Premium)', sku: 'INV-001', categoryId: 8, unitId: 1, quantity: 42, minAlertLevel: 15, unitPrice: 420, createdAt: daysAgo(25), updatedAt: hoursAgo(3) },
    { id: 2, name: 'Fresh Tiger Prawns', sku: 'INV-002', categoryId: 9, unitId: 1, quantity: 4.5, minAlertLevel: 8, unitPrice: 2800, createdAt: daysAgo(25), updatedAt: hoursAgo(2) },
    { id: 3, name: 'Cuttlefish Rings (Cleaned)', sku: 'INV-003', categoryId: 9, unitId: 1, quantity: 11, minAlertLevel: 6, unitPrice: 2100, createdAt: daysAgo(20), updatedAt: daysAgo(1) },
    { id: 4, name: 'Chicken Breast Fillet', sku: 'INV-004', categoryId: 9, unitId: 1, quantity: 18, minAlertLevel: 10, unitPrice: 1350, createdAt: daysAgo(20), updatedAt: daysAgo(1) },
    { id: 5, name: 'Egg Noodles (Artisan)', sku: 'INV-005', categoryId: 8, unitId: 6, quantity: 26, minAlertLevel: 10, unitPrice: 380, createdAt: daysAgo(18), updatedAt: daysAgo(2) },
    { id: 6, name: 'Dark Soy Sauce (1L)', sku: 'INV-006', categoryId: 10, unitId: 4, quantity: 3, minAlertLevel: 6, unitPrice: 950, createdAt: daysAgo(18), updatedAt: hoursAgo(5) },
    { id: 7, name: 'Chili Garlic Paste', sku: 'INV-007', categoryId: 10, unitId: 4, quantity: 9, minAlertLevel: 4, unitPrice: 780, createdAt: daysAgo(15), updatedAt: daysAgo(2) },
    { id: 8, name: 'Beef Sirloin Strips', sku: 'INV-008', categoryId: 9, unitId: 1, quantity: 12, minAlertLevel: 5, unitPrice: 2600, createdAt: daysAgo(15), updatedAt: daysAgo(1) },
  ];

  const inventoryAdjustments = [
    { id: 1, inventoryItemId: 1, adjustmentType: 'RESTOCK', quantity: 25, previousStock: 17, newStock: 42, notes: 'Weekly grain restock', createdAt: daysAgo(2) },
    { id: 2, inventoryItemId: 2, adjustmentType: 'USAGE', quantity: -3.5, previousStock: 8, newStock: 4.5, notes: 'Dinner service prep', createdAt: hoursAgo(2) },
    { id: 3, inventoryItemId: 6, adjustmentType: 'USAGE', quantity: -2, previousStock: 5, newStock: 3, notes: 'Kitchen wok station refill', createdAt: hoursAgo(5) },
  ];

  // Matches SupplierService return shape (`category` is a plain string!)
  const suppliers = [
    { id: 1, name: 'Southern Ocean Fisheries', phone: '077 234 8890', email: 'orders@southernocean.lk', address: 'Fishery Harbour, Matara', category: 'Seafood', createdAt: daysAgo(28), updatedAt: daysAgo(1) },
    { id: 2, name: 'Ruhunu Fresh Agro', phone: '071 554 1200', email: 'sales@ruhunuagro.lk', address: '22 Market Rd, Matara', category: 'Produce', createdAt: daysAgo(25), updatedAt: daysAgo(4) },
    { id: 3, name: 'Lanka Asian Imports', phone: '076 890 4412', email: 'supply@lankaasian.lk', address: '84 Pettah Rd, Colombo', category: 'Dry Goods', createdAt: daysAgo(20), updatedAt: daysAgo(1) },
  ];

  const supplierPayments = [
    { id: 1, supplierId: 1, amountPaid: 30000, paymentMethod: 'Bank Transfer', notes: 'Seafood batch #44', createdAt: daysAgo(5) },
    { id: 2, supplierId: 3, amountPaid: 10000, paymentMethod: 'Cash', notes: 'Sauce & spice advance', createdAt: daysAgo(3) },
  ];

  const supplierReminders = [
    { id: 1, supplierId: 1, message: 'Balance Rs. 18,500 scheduled for Friday settlement.', status: 'sent', createdAt: daysAgo(1) },
  ];

  // Matches PurchaseOrderService return shape (`amountPaid`, `paymentStatus`, `items[].inventoryItemId`, `subTotal`)
  const purchaseOrders = [
    {
      id: 1, poNumber: 'PO00001', supplierId: 1, paymentStatus: 'PARTIAL',
      totalAmount: 48500, amountPaid: 30000, notes: 'Fresh prawns & cuttlefish', receivedAt: daysAgo(6),
      items: [
        { id: 1, inventoryItemId: 2, quantity: 10, unitPrice: 2800, subTotal: 28000 },
        { id: 2, inventoryItemId: 3, quantity: 10, unitPrice: 2050, subTotal: 20500 },
      ],
      createdAt: daysAgo(6), updatedAt: daysAgo(5),
    },
    {
      id: 2, poNumber: 'PO00002', supplierId: 2, paymentStatus: 'PAID',
      totalAmount: 18000, amountPaid: 18000, notes: 'Weekly vegetables & rice', receivedAt: daysAgo(4),
      items: [
        { id: 3, inventoryItemId: 1, quantity: 40, unitPrice: 450, subTotal: 18000 },
      ],
      createdAt: daysAgo(4), updatedAt: daysAgo(4),
    },
    {
      id: 3, poNumber: 'PO00003', supplierId: 3, paymentStatus: 'UNPAID',
      totalAmount: 24500, amountPaid: 10000, notes: 'Imported sauces & noodles', receivedAt: daysAgo(1),
      items: [
        { id: 4, inventoryItemId: 6, quantity: 10, unitPrice: 950, subTotal: 9500 },
        { id: 5, inventoryItemId: 5, quantity: 30, unitPrice: 500, subTotal: 15000 },
      ],
      createdAt: daysAgo(1), updatedAt: daysAgo(1),
    },
  ];

  const settings = {
    id: 1,
    hotelName: BRAND.name,
    reportTagline: 'Business Intelligence & Performance Report',
    confidentialityNotice: `${BRAND.name} — Confidential`,
    currencySymbol: BRAND.currencySymbol,
    address: BRAND.address,
    phone: BRAND.phone,
    email: BRAND.email,
    tagline: BRAND.tagline,
    compactTableView: false,
    darkMode: true,
    playOrderSound: true,
    autoAcceptOrders: false,
    lowStockThreshold: 6,
    pdfOrientation: 'portrait',
    showGenerationTimestamp: true,
  };

  const auditLogs = [
    { id: 1, action: 'LOGIN', entity: 'User', entityId: '1', userId: 1, userName: 'Demo Admin', details: 'Signed into POS Live Demo', createdAt: minutesAgo(30) },
    { id: 2, action: 'CREATE', entity: 'Order', entityId: '101', userId: 1, userName: 'System Web', details: 'New WEB pre-order INV000101 (Rs. 3,900)', createdAt: minutesAgo(12) },
    { id: 3, action: 'UPDATE', entity: 'Order', entityId: '103', userId: 3, userName: 'Nimali Silva', details: 'Marked INV000103 as READY & PAID', createdAt: minutesAgo(10) },
    { id: 4, action: 'INVENTORY_ADJUSTMENT', entity: 'Inventory', entityId: '2', userId: 4, userName: 'Ruwan Fernando', details: 'Adjusted Fresh Tiger Prawns (-3.5 kg)', createdAt: hoursAgo(2) },
    { id: 5, action: 'DELETE', entity: 'FoodItem', entityId: '13', userId: 1, userName: 'Demo Admin', details: 'Archived Braised Abalone Chef Special', createdAt: daysAgo(2) },
  ];

  return {
    schemaVersion: DEMO_SCHEMA_VERSION,
    users,
    categories,
    units,
    foods,
    tables,
    customers,
    customerPayments,
    customerReminders,
    orders,
    inventory,
    inventoryAdjustments,
    suppliers,
    supplierPayments,
    supplierReminders,
    purchaseOrders,
    settings,
    auditLogs,
    nextIds: {
      user: 5, category: 14, unit: 7, food: 14, table: 9,
      customer: 5, order: 109, inventory: 9, adjustment: 4,
      supplier: 4, purchaseOrder: 4, auditLog: 6,
      customerPayment: 3, customerReminder: 2, supplierPayment: 3, supplierReminder: 2,
    },
  };
}
