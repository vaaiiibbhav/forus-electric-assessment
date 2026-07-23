import { NavLink } from 'react-router-dom';
import { Button } from '../ui/Button';
import { cn } from '../../lib/cn';
import { useAuth } from '../../hooks/useAuth';

/** First letters of the first and last word, e.g. "Demo Manager" → "DM". */
function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? '';
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

const NAV = [
  { to: '/dashboard', label: 'Stock' },
  { to: '/orders', label: 'Orders' },
  { to: '/shipping', label: 'Shipping' },
];

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="bg-ink-800 text-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {/* The mark is the stock gauge: bars against a reorder line. */}
          <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#172433" />
            <rect x="6" y="9" width="14" height="4" rx="2" fill="#0E7C86" />
            <rect x="6" y="16" width="8" height="4" rx="2" fill="#D68910" />
            <rect x="6" y="23" width="18" height="4" rx="2" fill="#0E7C86" />
            <rect x="24" y="7" width="1.5" height="18" rx="0.75" fill="#64798F" />
          </svg>
          <div className="leading-none">
            <p className="text-sm font-semibold tracking-tight">Stockroom</p>
            <p className="mt-0.5 text-[0.6875rem] text-ink-300">Inventory management</p>
          </div>
        </div>

        <nav className="ml-2 flex items-center gap-1 sm:ml-4" aria-label="Primary">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-ink-300 hover:bg-white/5 hover:text-white',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user && (
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-full bg-signal-500 text-xs font-semibold text-white"
              >
                {initials(user.name)}
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-[0.8125rem] font-medium">{user.name}</p>
                <p className="text-[0.6875rem] text-ink-300">{user.email}</p>
              </div>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="text-ink-300 hover:bg-white/10 hover:text-white"
          >
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
