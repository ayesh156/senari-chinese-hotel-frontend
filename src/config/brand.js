/**
 * Centralized white-label brand configuration.
 * Switches between production ("Senari Restaurant") and Live Demo ("Golden Dragon Bistro")
 * when `import.meta.env.VITE_DEMO_MODE === 'true'`, preserving clean `main` branch merges.
 */
export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

/**
 * Crisp gold-and-amber inline SVG emblem for Golden Dragon Bistro Live Demo.
 * Eliminates external network requests and subpath asset path issues.
 */
export const DEMO_LOGO_SVG =
  'data:image/svg+xml;utf8,' +
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0%25" stop-color="%23FBBF24"/>' +
  '<stop offset="100%25" stop-color="%23D97706"/>' +
  '</linearGradient></defs>' +
  '<rect width="64" height="64" rx="14" fill="%23111827"/>' +
  '<rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="url(%23g)" stroke-width="2.5"/>' +
  '<circle cx="32" cy="32" r="21" fill="url(%23g)" fill-opacity="0.14"/>' +
  '<text x="32" y="40" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="24" fill="url(%23g)">GD</text>' +
  '</svg>';

const PRODUCTION_BRAND = {
  name: 'Senari Restaurant',
  fullName: 'Senari Restaurant',
  shortName: 'Senari',
  posTitle: 'Senari POS System',
  tagline: 'Authentic Chinese Cuisine',
  address: 'Senari Restaurant, Mulatiyana.',
  phone: '076 280 1006',
  phoneHref: 'tel:+94762801006',
  whatsappNumber: '94762801006',
  whatsappGreeting: 'Hello Senari Chinese Hotel!',
  email: 'senarirestaurant@gmail.com',
  website: 'senarirestaurant.com',
  receiptHeader: 'Senari Restaurant',
  receiptFooter: 'Software by nebulainfinite - 078 3233 760',
  currencySymbol: 'Rs.',
  mapQuery: 'Senari+Chinese+Hotel,Sri+Lanka',
  copyright: '© 2026 NebulaInfinite Software Solutions',
};

const DEMO_BRAND = {
  name: 'Golden Dragon Bistro',
  fullName: 'Golden Dragon Bistro — Live Demo',
  shortName: 'Golden Dragon',
  posTitle: 'Golden Dragon POS — Live Demo',
  tagline: 'Powered by Nebula Infinite',
  address: 'Matara, Sri Lanka',
  phone: '+94 78 323 3760',
  phoneHref: 'tel:+94783233760',
  whatsappNumber: '94783233760',
  whatsappGreeting: 'Hello Nebula Infinite! I am exploring the Golden Dragon Bistro POS Live Demo.',
  email: 'hello@nebulainfinite.com',
  website: 'nebulainfinite.com',
  receiptHeader: 'Golden Dragon Bistro',
  receiptFooter: 'Powered by Nebula Infinite — nebulainfinite.com',
  currencySymbol: 'Rs.',
  mapQuery: 'Matara,Sri+Lanka',
  copyright: '© 2026 Nebula Infinite (nebulainfinite.com)',
};

const active = IS_DEMO_MODE ? DEMO_BRAND : PRODUCTION_BRAND;
const resolvedLogoUrl = IS_DEMO_MODE
  ? DEMO_LOGO_SVG
  : `${import.meta.env.BASE_URL || '/'}images/logo.jpeg`;

/**
 * Active brand constants resolved for the current build mode.
 */
export const BRAND = {
  ...active,
  logoUrl: resolvedLogoUrl,
  logoPath: resolvedLogoUrl,
  fallbackLogoUrl: DEMO_LOGO_SVG,
  whatsappUrl: `https://wa.me/${active.whatsappNumber}?text=${encodeURIComponent(active.whatsappGreeting)}`,
};

export default BRAND;
