import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShoppingCart, UtensilsCrossed, Search, X, Pin, Sparkles, Leaf, LayoutGrid } from 'lucide-react'; // 🌟 Added UI Icons
import SearchableSelect from '../../components/ui/SearchableSelect';
import ModernPagination from '../../components/ui/ModernPagination';
import ReceiptModal from '../../components/pos/ReceiptModal';
import MenuCard from '../../components/pos/MenuCard';
import CartPanel from '../../components/pos/CartPanel';
import MobileCartDrawer from '../../components/pos/MobileCartDrawer';
import { toast } from 'react-toastify';
import { useFoodStore } from '../../utils/foodStore';
import { useCartStore } from '../../utils/cartStore';
import { useSettingsStore } from '../../utils/settingsStore';
import { useCustomerStore } from '../../utils/customerStore';
import { useFilteredFoods } from '../../hooks/useFilteredFoods';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { orderApi } from '../../api/order.api';
import { printThermalReceipt } from '../../components/ui/ThermalReceipt';

const ITEMS_PER_PAGE = 15;

function nextInvoiceNumber() {
  const key = 'pos-quick-invoice-seq';
  const seq = parseInt(sessionStorage.getItem(key) ?? '0', 10) + 1;
  sessionStorage.setItem(key, String(seq));
  return `QR-${String(seq).padStart(4, '0')}`;
}

export default function QuickPOSPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const defaultOrderType = useSettingsStore(s => s.defaultOrderType);
  const maxDiscountPercent = useSettingsStore(s => s.maxDiscountPercent);
  const foods = useFoodStore(s => s.foods);
  const fetchFoods = useFoodStore(s => s.fetchAll);
  const customers = useCustomerStore(s => s.customers);
  const fetchCustomers = useCustomerStore(s => s.fetchAll);

  useEffect(() => { fetchFoods(); fetchCustomers(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derive category names from foods ──────────────────────────────────
  const categoryNames = useMemo(() => {
    const names = new Set();
    foods.forEach(f => { if (f.category?.name) names.add(f.category.name); });
    return Array.from(names).sort();
  }, [foods]);

  const categoryFilterOptions = useMemo(() => {
    return [{ value: '', label: 'All Categories' }, ...categoryNames.map(c => ({ value: c, label: c }))];
  }, [categoryNames]);

  // ── Edit mode from URL query param ────────────────────────────────────
  const editOrder = location.state?.editOrder ?? null;
  const isEditMode = editOrder !== null;

  // ── Compute customer options from real store data ─────────────────────
  const customerOptions = useMemo(() => {
    const options = [{ value: 'walk-in', label: 'Walk-in Customer', id: null }];
    customers.forEach(c => {
      options.push({ value: String(c.id), label: `${c.name} (${c.phone})`, id: c.id });
    });
    return options;
  }, [customers]);

  // ── Cart store selectors ──────────────────────────────────────────────
  const cartItems = useCartStore(s => s.cartItems);
  const cartCount = useMemo(() => cartItems.reduce((s, i) => s + i.quantity, 0), [cartItems]);
  const cartOrderType = useCartStore(s => s.orderType);
  const cartDiscount = useCartStore(s => s.discount);
  const cartDiscountType = useCartStore(s => s.discountType);
  const cartCustomerCash = useCartStore(s => s.customerCash);
  const cartIsPaying = useCartStore(s => s.isPaying);
  const addToCart = useCartStore(s => s.addToCart);
  const increaseQuantity = useCartStore(s => s.increaseQuantity);
  const decreaseQuantity = useCartStore(s => s.decreaseQuantity);
  const removeFromCart = useCartStore(s => s.removeFromCart);
  const clearCart = useCartStore(s => s.clearCart);
  const setOrderType = useCartStore(s => s.setOrderType);
  const setDiscount = useCartStore(s => s.setDiscount);
  const setDiscountType = useCartStore(s => s.setDiscountType);
  const setCustomerCash = useCartStore(s => s.setCustomerCash);
  const setCustomerName = useCartStore(s => s.setCustomerName);
  const hydrateFromOrder = useCartStore(s => s.hydrateFromOrder);
  const submitOrder = useCartStore(s => s.submitOrder);
  const updateOrder = useCartStore(s => s.updateOrder);

  // ── Local state ───────────────────────────────────────────────────────
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState('walk-in');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [quickFilterTag, setQuickFilterTag] = useState('all'); // 🌟 Extra food filter tags (featured, new, healthy)
  const [currentPage, setCurrentPage] = useState(1);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [editId, setEditId] = useState(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const discountInputRef = useRef(null);
  const customerCashInputRef = useRef(null);
  const searchRef = useRef(null);
  // ── Edit mode hydration from URL param ───────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const eid = params.get('editId');
    if (eid) {
      setEditId(eid);
      setIsUpdating(true);
      orderApi.getById(eid)
        .then(json => {
          if (json.success && json.data) {
            const order = json.data;
            hydrateFromOrder(order);
            // Prepopulate the customer dropdown with the order's customerId
            if (order.customerId) {
              setSelectedCustomer(String(order.customerId));
            }
          }
        })
        .catch(err => console.error('[QuickPOS] Edit fetch error:', err));
    }
  }, [location.search, hydrateFromOrder]);

  // 🌟 Smart Prefix-Aware & Debounced Auto-Add:
  // Prevents jumping to "002" when typing "2" if "22", "20", etc. also exist.
  useEffect(() => {
    const rawQ = searchQuery.trim().toLowerCase();
    if (!rawQ || !foods || foods.length === 0) return;

    const numQ = rawQ.replace(/^0+/, '');

    // 1. Check for all items whose code STARTS with or MATCHES the typed number/code
    const candidateMatches = foods.filter(item => {
      if (!item.code) return false;
      const itemCode = String(item.code).trim().toLowerCase();
      const itemNumCode = itemCode.replace(/^0+/, '');

      // Check if user is actively typing a longer code (e.g., '2' matching '2', '002', '22', '201')
      const isPrefix = itemCode.startsWith(rawQ) || (numQ !== '' && itemNumCode.startsWith(numQ));
      const isExact = itemCode === rawQ || (numQ !== '' && itemNumCode === numQ);
      return isPrefix || isExact;
    });

    // 2. If multiple candidates share this number prefix (e.g. "002" and "22" when typing "2"),
    // DO NOT auto-add. Let the grid display them so cashier can type the next digit or click.
    if (candidateMatches.length > 1) {
      return;
    }

    // 3. Debounce auto-add (350ms) to allow cashier time to type the next character
    const timer = setTimeout(() => {
      // Find the single exact match
      const exactMatch = foods.find(item => {
        if (!item.code) return false;
        const itemCode = String(item.code).trim().toLowerCase();
        const itemNumCode = itemCode.replace(/^0+/, '');
        return itemCode === rawQ || (numQ !== '' && itemNumCode === numQ);
      });

      if (exactMatch && candidateMatches.length === 1) {
        addToCart(exactMatch);
        setSearchQuery(''); // Reset search input immediately
        toast.success(`Added ${exactMatch.name} (${exactMatch.code || ''}) to ticket`);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery, foods, addToCart]);

  // ── Filtered foods ────────────────────────────────────────────────────
  // 🌟 Forward quickFilterTag to hook so grid filters correctly
  const filteredItems = useFilteredFoods({ foods, selectedCategory, categoryFilter, searchQuery, quickFilterTag });

  // 🌟 Reset pagination to page 1 whenever quick filter tag changes
  useEffect(() => { setCurrentPage(1); }, [selectedCategory, categoryFilter, searchQuery, quickFilterTag]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));
  const paginatedItems = filteredItems.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const getQty = (id) => cartItems.find((i) => i.id === id)?.quantity ?? 0;

  const editInvoiceNum = isEditMode ? `INV-${String(editOrder.id).padStart(3, '0')}` : null;

  // ── Handle Pay / Submit ──────────────────────────────────────────────
  const handlePayRef = useRef(null);
  const handlePay = useCallback(async () => {
    if (cartItems.length === 0) return;

    // Resolve selected customer
    const selectedOpt = customerOptions.find(o => o.value === selectedCustomer);
    const customerId = selectedOpt?.id || null;
    const customerName = selectedOpt?.label?.split(' (')[0] || 'Walk-in Customer';

    setCustomerName(customerName);

    let result;
    if (isUpdating) {
      result = await updateOrder({
        orderId: editId,
        orderType: cartOrderType,
        customerName,
        customerId,
        amountPaid: cartCustomerCash,
      });
    } else {
      result = await submitOrder({
        orderType: cartOrderType,
        customerName,
        customerId,
        amountPaid: cartCustomerCash,
      });
    }

    if (result) {
      setMobileCartOpen(false);
      
      // Re-fetch customers so stats update instantly
      fetchCustomers();

      if (isUpdating || isEditMode) {
        // Edit / Update නම්: Print නොකර කෙලින්ම invoices page එකට redirect කරයි
        toast.success('Invoice updated successfully');
        navigate('/pos/invoices');
      } else {
        // New Order නම්: Modal එක open නොවී Direct Browser Print එක trigger වේ
        printThermalReceipt(result);
        clearCart(); // අවශ්‍ය නම් cart එක clear කර තැබිය හැක
      }
    } else {
      toast.error('Failed to submit order');
    }
  }, [cartItems, cartOrderType, submitOrder, updateOrder, isEditMode, editInvoiceNum, navigate, selectedCustomer, setCustomerName, cartCustomerCash, isUpdating, editId, customerOptions, fetchCustomers]);
  handlePayRef.current = handlePay;

  // ── Keyboard shortcuts ───────────────────────────────────────────────
  useKeyboardShortcuts({
    searchRef, discountInputRef, customerCashInputRef,
    setOrderType, setDiscountType, setDiscount, handlePayRef,
  });

  const pageTitle = isUpdating ? 'Update Invoice' : (isEditMode ? `Edit ${editInvoiceNum}` : 'Quick Invoice');
  const ctaLabel = isUpdating ? 'UPDATE INVOICE' : (isEditMode ? 'UPDATE' : 'PAY & PRINT');

  const cartProps = {
    cartItems, onIncrease: increaseQuantity, onDecrease: decreaseQuantity,
    onRemove: removeFromCart, onClear: clearCart, isPaying: cartIsPaying,
    orderType: cartOrderType, onOrderType: setOrderType,
    selectedCustomer, onCustomerChange: setSelectedCustomer,
    discount: cartDiscount, discountType: cartDiscountType,
    onDiscount: setDiscount, onDiscountType: setDiscountType, discountInputRef,
    customerCash: cartCustomerCash, onCustomerCash: setCustomerCash, customerCashInputRef,
    ctaLabel, maxDiscountPercent, onPay: handlePay, customerOptions,
  };

  return (
    <div className="flex flex-col h-full w-full min-w-0 overflow-hidden">
      {/* 🌟 Compact Header */}
      <div className="shrink-0 flex items-center justify-between px-3 py-1 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <h1 className="text-sm font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
          {pageTitle}
        </h1>
        <button onClick={() => setMobileCartOpen(true)}
          className="md:hidden relative p-2 rounded-xl bg-amber-500 text-white shadow-md active:scale-95">
          <ShoppingCart size={20} />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </button>
      </div>

{/* 🌟 Responsive Exact Height (36px / h-9) Controls: Auto-wraps gracefully on narrow screen split views */}
      <div className="shrink-0 flex flex-wrap lg:flex-nowrap items-center gap-2 px-3 py-2 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
        {/* Search Input - Strict h-9 with flexible min-width */}
        <div className="flex-1 min-w-[160px] relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search foods or code…"
            className="w-full pl-8 pr-8 h-9 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 transition-all box-border"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* 🌟 Compact Horizontal Scrollable Filter Bar */}
        <div className="w-full sm:w-auto shrink-0 flex items-center gap-1 p-0.5 h-9 bg-gray-100 dark:bg-gray-800/80 rounded-xl border border-gray-200 dark:border-gray-700/60 box-border overflow-x-auto max-w-full no-scrollbar">
          {[
            { id: 'all', label: 'All Items', Icon: LayoutGrid },
            { id: 'featured', label: 'Pinned', Icon: Pin },
            { id: 'new', label: 'New', Icon: Sparkles },
            { id: 'healthy', label: 'Healthy', Icon: Leaf },
          ].map(({ id, label, Icon }) => {
            const isActive = quickFilterTag === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setQuickFilterTag(id)}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3 h-full rounded-[10px] text-xs font-semibold whitespace-nowrap transition-all duration-150 select-none ${
                  isActive
                    ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/30'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-white/50 dark:hover:bg-gray-700/50'
                }`}
              >
                <Icon size={12} className={isActive && id === 'featured' ? 'fill-white rotate-45' : id === 'featured' ? 'rotate-45' : ''} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Category Select - Adaptive Width */}
        <div className="w-full sm:w-44 shrink-0">
          <SearchableSelect
            options={categoryFilterOptions}
            value={categoryFilter}
            onChange={(val) => { setCategoryFilter(val); setSelectedCategory('All'); }}
            placeholder="All Categories"
            clearable
            triggerClassName="h-9 min-h-[36px] max-h-[36px] py-0 text-xs rounded-xl flex items-center bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 box-border"
          />
        </div>
      </div>

      {/* 🌟 Flexible Workspace: Adjusts layout dynamically based on available width without breaking pagination */}
      <div className="flex-1 flex overflow-hidden min-w-0">
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <div className="flex-1 overflow-y-auto p-2.5 sm:p-3">
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-400">
                <UtensilsCrossed size={40} className="opacity-30" />
                <p className="text-sm font-medium">No items found</p>
              </div>
            ) : (
              <div className="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {paginatedItems.map((item) => (
                  <MenuCard key={item.id} item={item} qty={getQty(item.id)} onAdd={() => addToCart(item)} />
                ))}
              </div>
            )}
          </div>
          {totalPages > 1 && (
            <div className="shrink-0 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
              <ModernPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredItems.length}
                itemsPerPage={ITEMS_PER_PAGE}
                onPageChange={setCurrentPage}
              />
            </div>
          )}
        </div>
        <div className="hidden md:flex shrink-0 w-80 lg:w-96">
          <CartPanel {...cartProps} />
        </div>
      </div>

      <MobileCartDrawer open={mobileCartOpen} onClose={() => setMobileCartOpen(false)} {...cartProps} />
    </div>
  );
}