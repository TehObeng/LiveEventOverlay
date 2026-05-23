import Link from 'next/link';

export default function LuckyDrawPage() {
  return (
    <main className="landing">
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <p className="hero-badge">Event module</p>
            <h1 className="hero-title">Lucky Draw</h1>
            <p className="hero-subtitle">
              Prize reveal and winner-board support is being integrated into this app. This entry page keeps
              the public route stable while the target-native draw APIs and display state are added.
            </p>
            <div className="hero-actions">
              <Link href="/admin/lucky-draw" className="btn btn-primary btn-lg">
                Open lucky draw control
              </Link>
              <Link href="/admin" className="btn btn-ghost btn-lg">
                Back to admin dashboard
              </Link>
            </div>
          </div>

          <div className="hero-panel glass-card">
            <h2>Integration slice</h2>
            <ol>
              <li>
                <strong>Route shell</strong>
                <span>Public and admin lucky draw routes are now reserved in LiveEventOverlay.</span>
              </li>
              <li>
                <strong>Next</strong>
                <span>Add prize categories, draw sessions, manual reveal, and display state APIs.</span>
              </li>
              <li>
                <strong>Later</strong>
                <span>Port winner boards, animation presets, random draw pools, and theme support.</span>
              </li>
            </ol>
          </div>
        </div>
      </section>
    </main>
  );
}
