import { useEffect, useRef } from 'react';
import { RotateCcw, MessageCircle, Shield, Sparkles } from 'lucide-react';
import { IS_DEMO_MODE, BRAND } from '../config/brand';
import { useAuthStore, selectRole } from '../utils/authStore';
import { authenticateDemoRole, resetDemoDb } from '../demo/mockApi';

const DEMO_ROLES = [
  { role: 'ADMIN', label: 'Admin' },
  { role: 'MANAGER', label: 'Manager' },
  { role: 'CASHIER', label: 'Cashier' },
];

/**
 * Fixed top Demo Mode banner (`z-[90]`) with dynamic `--demo-banner-height`
 * CSS variable measurement, instant Role Switcher, Reset Demo Data action,
 * and Nebula Infinite WhatsApp CTA.
 */
export default function DemoBanner() {
  const bannerRef = useRef(null);
  const currentRole = useAuthStore(selectRole) || 'ADMIN';

  // Measure banner height into --demo-banner-height so layouts offset cleanly
  useEffect(() => {
    if (!IS_DEMO_MODE) return undefined;
    const el = bannerRef.current;
    if (!el) return undefined;

    const updateHeight = () => {
      const h = el.getBoundingClientRect().height;
      document.documentElement.style.setProperty('--demo-banner-height', `${Math.ceil(h)}px`);
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);

    return () => {
      observer.disconnect();
      document.documentElement.style.setProperty('--demo-banner-height', '0px');
    };
  }, []);

  if (!IS_DEMO_MODE) return null;

  /**
   * Switches the active demo staff role immediately without a login prompt.
   * @param {'ADMIN'|'MANAGER'|'CASHIER'} role
   */
  const handleRoleSwitch = (role) => {
    const user = authenticateDemoRole(role);
    useAuthStore.setState({
      user,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  };

  /**
   * Restores localStorage demo seed data and reloads the app.
   */
  const handleResetDemo = () => {
    resetDemoDb();
    authenticateDemoRole(currentRole || 'ADMIN');
    window.location.reload();
  };

  return (
    <div
      ref={bannerRef}
      role="region"
      aria-label="Live Demo Controls"
      className="fixed top-0 left-0 right-0 z-[90]
                 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950
                 text-white border-b border-amber-500/30 shadow-md"
    >
      <div className="max-w-7xl mx-auto px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Left: Demo Label */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold tracking-wide shrink-0">
            <Sparkles size={11} />
            LIVE DEMO
          </span>
          <span className="font-medium text-slate-200 truncate">
            Live Interactive Demo — {BRAND.name} POS by Nebula Infinite (Sample Data)
          </span>
        </div>

        {/* Right: Role Switcher + Reset + WhatsApp */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-800/90 border border-slate-700/80 rounded-lg p-0.5">
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 text-[11px] text-slate-400">
              <Shield size={11} className="text-amber-400" />
              Role:
            </span>
            {DEMO_ROLES.map(({ role, label }) => {
              const active = currentRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleRoleSwitch(role)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg
                       bg-slate-800 hover:bg-slate-700 text-slate-200
                       border border-slate-700 font-medium transition-colors"
            title="Reset all demo data to initial sample state"
          >
            <RotateCcw size={12} />
            <span>Reset Demo Data</span>
          </button>

          <a
            href="https://wa.me/94783233760"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg
                       bg-[#25D366] hover:bg-[#1ebe5d] text-slate-950 font-bold transition-colors"
          >
            <MessageCircle size={12} />
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}
