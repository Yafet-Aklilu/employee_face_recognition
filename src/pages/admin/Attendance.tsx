import Card from '../../components/ui/Card'
import SectionHeader from '../../components/ui/SectionHeader'

export default function Attendance() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Attendance</h1>
        <p className="mt-1 text-sm text-ink-muted">
          View clock-in and clock-out records.
        </p>
      </div>
      <Card>
        <SectionHeader
          title="Attendance records"
          subtitle="Live attendance history will appear here."
        />
        <div className="mt-8 rounded-[1.25rem] bg-soft px-6 py-12 text-center text-sm text-ink-muted">
          No attendance records yet.
        </div>
      </Card>
    </div>
  )
}
