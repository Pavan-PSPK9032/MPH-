import { normaliseTokens, readableOn } from '../lib/theme';

/** A small, real preview of a theme using its design tokens. */
export default function ThemePreview({ theme, tokens: rawTokens, compact = false, className = '' }) {
  const tokens = normaliseTokens(rawTokens || theme?.tokens || {});
  const c = tokens.colors;
  const onButton = readableOn(c.button);
  const radius = tokens.radius;
  return (
    <div
      className={`overflow-hidden rounded-xl ${className}`}
      style={{
        background: c.background,
        color: c.text,
        fontFamily: `'${tokens.fonts.body}', system-ui, sans-serif`,
        border: `1px solid ${c.border}`
      }}
    >
      <div className="flex items-center justify-between px-4 py-3" style={{ background: c.header, color: readableOn(c.header), borderBottom: `1px solid ${c.border}` }}>
        <span className="flex items-center gap-2 text-xs font-bold" style={{ fontFamily: `'${tokens.fonts.heading}', serif` }}>
          <span className="inline-block h-4 w-4 rounded" style={{ background: c.primary }} />
          Maranatha Prayer House
        </span>
        <span className="hidden gap-2 text-[0.55rem] opacity-80 sm:flex"><span>Home</span><span>Events</span><span>Give</span></span>
      </div>
      <div className="relative px-4 py-6 text-center" style={{ background: `linear-gradient(140deg, ${c.secondary}, ${c.background})` }}>
        <p className="text-[0.5rem] font-semibold uppercase tracking-[0.3em]" style={{ color: c.primary }}>Welcome home</p>
        <h4 className="mt-1 text-lg leading-tight" style={{ fontFamily: `'${tokens.fonts.heading}', serif` }}>A place to belong</h4>
        <div className="mt-3 flex justify-center gap-2">
          <span className="rounded-full px-3 py-1 text-[0.55rem] font-semibold" style={{ background: c.button, color: onButton }}>Join us</span>
          <span className="rounded-full px-3 py-1 text-[0.55rem] font-semibold" style={{ border: `1px solid ${c.primary}`, color: c.primary }}>Watch</span>
        </div>
      </div>
      {!compact && (
        <div className="grid grid-cols-3 gap-2 p-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className="p-2" style={{ background: c.card, borderRadius: radius, border: `1px solid ${c.border}` }}>
              <div className="mb-1.5 h-5 rounded" style={{ background: n === 1 ? c.accent : c.secondary, borderRadius: Math.max(2, radius - 8) }} />
              <div className="h-1.5 w-3/4 rounded" style={{ background: c.muted, opacity: 0.35 }} />
            </div>
          ))}
        </div>
      )}
      <div className="px-4 py-2 text-[0.5rem]" style={{ background: c.footer, color: readableOn(c.footer) }}>© Maranatha Prayer House</div>
    </div>
  );
}
