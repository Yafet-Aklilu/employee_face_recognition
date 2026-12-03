import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'
import { BRAND } from '../../config/brand'

export default function Settings() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure kiosk and system options.
        </p>
      </div>
      <Card>
        <SectionHeader
          title="Kiosk"
          subtitle="Terminal identity and device preferences."
        />
        <div className="mt-6 space-y-3 rounded-[1.25rem] bg-soft px-5 py-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Brand</span>
            <span className="font-medium text-ink">{BRAND.name}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Terminal</span>
            <span className="font-medium text-ink">{BRAND.terminalLabel}</span>
          </div>
        </div>
      </Card>
    </div>
  )
}
