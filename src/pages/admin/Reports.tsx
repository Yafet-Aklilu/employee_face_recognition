import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'

/** Kept for a future reports surface; route currently redirects to /admin. */
export default function Reports() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-ink">Reports</h1>
      <Card>
        <SectionHeader title="Monthly reports" />
        <div className="mt-8 rounded-[var(--radius-card)] bg-soft px-6 py-12 text-center text-sm text-ink-muted">
          No reports yet.
        </div>
      </Card>
    </div>
  )
}
