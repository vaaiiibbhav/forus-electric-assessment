import type { ReactNode } from 'react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * Shared frame for login and signup. The left panel states what the product
 * does using the same gauge language as the dashboard, so the reorder mark is
 * already familiar by the time the table appears.
 */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-ink-800 p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#172433" />
            <rect x="6" y="9" width="14" height="4" rx="2" fill="#0E7C86" />
            <rect x="6" y="16" width="8" height="4" rx="2" fill="#D68910" />
            <rect x="6" y="23" width="18" height="4" rx="2" fill="#0E7C86" />
            <rect x="24" y="7" width="1.5" height="18" rx="0.75" fill="#64798F" />
          </svg>
          <span className="text-sm font-semibold tracking-tight">Stockroom</span>
        </div>

        <div className="max-w-sm">
          <p className="text-2xl leading-snug font-semibold tracking-tight">
            Every part measured against the point where you need to reorder it.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-300">
            Quantities alone don’t tell you much. Two hundred screws is plenty; two hundred
            controllers is a problem. Stockroom reads each part against its own reorder point.
          </p>

          {/* The dashboard's gauge, shown at rest so the mark is legible before first use. */}
          <ul className="mt-8 space-y-3">
            {[
              { label: 'M3 screws', fill: 100, tone: '#2E9E6B' },
              { label: 'ESP32 modules', fill: 34, tone: '#D68910' },
              { label: 'JST connectors', fill: 0, tone: '#E5695E' },
            ].map((item) => (
              <li key={item.label} className="flex items-center gap-3">
                <span className="w-32 text-xs text-ink-300">{item.label}</span>
                <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-ink-700">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${item.fill * 0.55}%`, backgroundColor: item.tone }}
                  />
                  <span className="absolute inset-y-0 left-[55%] w-px bg-ink-400" />
                </span>
              </li>
            ))}
          </ul>
          <p className="eyebrow mt-3 text-ink-400">↑ the line is the reorder point</p>
        </div>

        <p className="text-xs text-ink-400">Inventory management · Tier 1</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <h1 className="text-xl font-semibold tracking-tight text-ink-900">{title}</h1>
          <p className="mt-1 text-sm text-ink-400">{subtitle}</p>

          <div className="mt-7">{children}</div>

          <p className="mt-6 text-center text-sm text-ink-400">{footer}</p>
        </div>
      </main>
    </div>
  );
}
