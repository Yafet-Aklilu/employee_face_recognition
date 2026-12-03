import Card from '../../components/ui/Card'
import PillButton from '../../components/ui/PillButton'
import SectionHeader from '../../components/ui/SectionHeader'

export default function Reports() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Reports</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Attendance reports and exports.
        </p>
      </div>
      <Card>
        <SectionHeader
          title="Monthly reports"
          subtitle="Generate and export attendance summaries."
          action={<PillButton>Export</PillButton>}
        />
        <div className="mt-8 rounded-[1.25rem] bg-soft px-6 py-12 text-center text-sm text-ink-muted">
          Reports will be available once attendance data is connected.
        </div>
      </Card>
    </div>
  )
}
