/**
 * Reusable rounded card container with subtle border and shadow.
 */
export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section
      className={`rounded-xl bg-white border border-slate-200/90 shadow-xs ${className}`}
    >
      {(title || subtitle || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
          <div>
            {title && (
              <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
            )}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}
