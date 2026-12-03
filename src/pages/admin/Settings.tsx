import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'
import { BRAND_NAME, TERMINAL_NAME } from '../../config/brand'

/** Kept for a future settings surface; route currently redirects to /admin. */
export default function Settings() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-ink">Settings</h1>
      <Card>
        <SectionHeader title="Kiosk" />
        <div className="mt-6 space-y-3 rounded-[var(--radius-card)] bg-soft px-5 py-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Brand</span>
            <span className="font-medium text-ink">{BRAND_NAME}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Terminal</span>
            <span className="font-medium text-ink">{TERMINAL_NAME || '-'}</span>
          </div>
        </div>
      </Card>
    </div>
  )
}
