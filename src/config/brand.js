/**
 * Centralized white-label brand configuration.
 * Switches between production ("Senari Restaurant") and Live Demo ("Golden Dragon Bistro")
 * when `import.meta.env.VITE_DEMO_MODE === 'true'`, preserving clean `main` branch merges.
 */
export const IS_DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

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

/**
 * Active brand constants resolved for the current build mode.
 */
export const BRAND = {
  ...active,
  logoPath: `${import.meta.env.BASE_URL || '/'}images/logo.jpeg`,
  whatsappUrl: `https://wa.me/${active.whatsappNumber}?text=${encodeURIComponent(active.whatsappGreeting)}`,
};

export default BRAND;
