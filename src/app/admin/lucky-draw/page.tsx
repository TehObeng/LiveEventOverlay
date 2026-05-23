import Link from 'next/link';

const nextSteps = [
  'Add LiveEventOverlay-native prize category and draw session storage.',
  'Expose manual reveal and undo endpoints through the existing admin API style.',
  'Connect a public display page to lucky draw display state.',
];

export default function AdminLuckyDrawPage() {
  return (
    <main className="admin-page">
      <section className="admin-shell" style={{ maxWidth: 980, margin: '0 auto' }}>
        <div className="admin-topbar">
          <div>
            <p className="text-sm text-secondary">LiveEventOverlay module integration</p>
            <h1>Lucky Draw Control</h1>
          </div>
          <div className="admin-actions-row">
            <Link href="/admin" className="btn btn-ghost btn-sm">
              Admin dashboard
            </Link>
            <Link href="/lucky-draw" className="btn btn-primary btn-sm">
              Public lucky draw route
            </Link>
          </div>
        </div>

        <div className="admin-panel" style={{ padding: 24 }}>
          <h2>Lucky draw app integration started</h2>
          <p className="text-secondary" style={{ marginTop: 8 }}>
            This route is intentionally lightweight for the first integration slice. The source LuckyDrawSystem
            pages depend on Prisma, Tailwind UI, display-state tables, themes, media assets, and audit logs. The
            next slice should port that behavior into LiveEventOverlay&apos;s Supabase/local-mock backend instead of
            copying the Prisma stack directly.
          </p>

          <div className="stat-grid" style={{ marginTop: 24 }}>
            <article className="stat-card">
              <span>Public route</span>
              <strong>/lucky-draw</strong>
            </article>
            <article className="stat-card">
              <span>Admin route</span>
              <strong>/admin/lucky-draw</strong>
            </article>
            <article className="stat-card">
              <span>Backend style</span>
              <strong>Supabase/mock</strong>
            </article>
          </div>

          <div style={{ marginTop: 24 }}>
            <h3>Next integration steps</h3>
            <ol style={{ marginTop: 12, paddingLeft: 22 }}>
              {nextSteps.map((step) => (
                <li key={step} style={{ marginBottom: 8 }}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}
