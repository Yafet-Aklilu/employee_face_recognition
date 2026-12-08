import { useEffect, useState, type FormEvent } from 'react'
import Card from '../../components/ui/Card'
import PillButton from '../../components/ui/PillButton'
import SectionHeader from '../../components/ui/SectionHeader'
import StatusChip from '../../components/ui/StatusChip'
import {
  addEmployee,
  deleteEmployee,
  setEmployeeStatus,
  subscribeToEmployees,
  updateEmployee,
} from '../../lib/employees'
import {
  cancelRegistration,
  DEFAULT_KIOSK_CONTROL,
  dismissLastResult,
  requestRegistration,
  subscribeToControl,
  type KioskControl,
} from '../../lib/kiosk'
import type { Employee, EmployeeInput } from '../../types/employee'

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5]
const DEFAULT_FORM: EmployeeInput = {
  name: '',
  role: '',
  shiftStart: '09:00',
  shiftEnd: '17:00',
  workDays: DEFAULT_WORK_DAYS,
}

function isShiftEndAfterStart(start: string, end: string) {
  return end > start
}

function formatWorkDays(workDays: number[]) {
  if (workDays.length === 0) return '-'
  return [...workDays]
    .sort((a, b) => a - b)
    .map((day) => DAY_LABELS[day] ?? String(day))
    .join(', ')
}

function employeeToInput(employee: Employee): EmployeeInput {
  return {
    name: employee.name,
    role: employee.role,
    shiftStart: employee.shiftStart,
    shiftEnd: employee.shiftEnd,
    workDays: [...employee.workDays],
  }
}

const inputClass =
  'w-full rounded-[var(--radius-input)] border border-line bg-soft px-4 py-3 text-sm text-ink outline-none transition focus:border-ink'

export default function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState<EmployeeInput>(DEFAULT_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null)
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null)
  const [control, setControl] = useState<KioskControl>(DEFAULT_KIOSK_CONTROL)
  const [registerBusyId, setRegisterBusyId] = useState<string | null>(null)
  const [dismissBusy, setDismissBusy] = useState(false)

  useEffect(() => {
    const unsubscribe = subscribeToEmployees(
      (next) => {
        setEmployees(next)
        setLoading(false)
        setError(null)
      },
      (err) => {
        setLoading(false)
        setError(err.message || 'Failed to load employees.')
      },
    )
    return unsubscribe
  }, [])

  useEffect(() => {
    const unsubscribe = subscribeToControl(
      (next) => {
        setControl(next)
      },
      (err) => {
        setError(err.message || 'Failed to load kiosk control.')
      },
    )
    return unsubscribe
  }, [])

  const activeRegistrationId =
    control.mode === 'register' ? control.employeeId : null

  async function handleRegisterFace(employee: Employee) {
    setRegisterBusyId(employee.id)
    setError(null)
    try {
      await requestRegistration(employee.id, employee.name)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to start face registration.',
      )
    } finally {
      setRegisterBusyId(null)
    }
  }

  async function handleCancelRegistration() {
    setError(null)
    try {
      await cancelRegistration()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel face registration.',
      )
    }
  }

  async function handleDismissDuplicate() {
    setDismissBusy(true)
    setError(null)
    try {
      await dismissLastResult()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to dismiss duplicate warning.',
      )
    } finally {
      setDismissBusy(false)
    }
  }

  function openAddModal() {
    setEditing(null)
    setForm(DEFAULT_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  function openEditModal(employee: Employee) {
    setEditing(employee)
    setForm(employeeToInput(employee))
    setFormError(null)
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
    setFormError(null)
  }

  function toggleWorkDay(day: number) {
    setForm((current) => {
      const exists = current.workDays.includes(day)
      return {
        ...current,
        workDays: exists
          ? current.workDays.filter((value) => value !== day)
          : [...current.workDays, day].sort((a, b) => a - b),
      }
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)

    const name = form.name.trim()
    if (!name) {
      setFormError('Name is required.')
      return
    }

    if (!isShiftEndAfterStart(form.shiftStart, form.shiftEnd)) {
      setFormError('Shift end must be after shift start.')
      return
    }

    setSaving(true)
    try {
      const payload: EmployeeInput = {
        ...form,
        name,
        role: form.role.trim(),
      }

      if (editing) {
        await updateEmployee(editing.id, payload)
      } else {
        await addEmployee(payload)
      }

      setModalOpen(false)
      setEditing(null)
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save employee.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleStatus(employee: Employee) {
    const nextStatus = employee.status === 'active' ? 'inactive' : 'active'
    setStatusBusyId(employee.id)
    setError(null)
    try {
      await setEmployeeStatus(employee.id, nextStatus)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update employee status.',
      )
    } finally {
      setStatusBusyId(null)
    }
  }

  async function handleDeleteEmployee(employee: Employee) {
    const confirmed = window.confirm(
      `Delete ${employee.name}? This removes their profile, face data, and all attendance records.`,
    )
    if (!confirmed) return

    setDeleteBusyId(employee.id)
    setError(null)
    try {
      await deleteEmployee(employee.id)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete employee.',
      )
    } finally {
      setDeleteBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold text-ink">Employees</h1>
        <PillButton onClick={openAddModal}>Add employee</PillButton>
      </div>

      {error ? (
        <p className="rounded-[var(--radius-input)] bg-danger-tint px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <Card padding="md">
        <SectionHeader title="Directory" />

        <div className="mt-5">
          {loading ? (
            <div className="rounded-[var(--radius-card)] bg-soft px-6 py-16 text-center text-sm text-ink-muted">
              Loading employees
            </div>
          ) : employees.length === 0 ? (
            <div className="rounded-[var(--radius-card)] bg-soft px-6 py-16 text-center">
              <p className="text-sm font-medium text-ink">No employees yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="hidden grid-cols-[1.2fr_1fr_1fr_1.2fr_0.8fr_1fr_1.4fr] gap-3 px-4 text-xs font-medium tracking-wide text-ink-muted uppercase md:grid">
                <span>Name</span>
                <span>Role</span>
                <span>Shift</span>
                <span>Work days</span>
                <span>Status</span>
                <span>Face</span>
                <span>Actions</span>
              </div>
              {employees.map((employee) => (
                <div
                  key={employee.id}
                  className="grid gap-3 rounded-[1.25rem] bg-soft/80 px-4 py-3 text-sm md:grid-cols-[1.2fr_1fr_1fr_1.2fr_0.8fr_1fr_1.4fr] md:items-center"
                >
                  <div className="flex items-center gap-3 font-medium text-ink">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-xs font-semibold">
                      {employee.name.charAt(0)}
                    </span>
                    {employee.name}
                  </div>
                  <span className="text-ink-muted">{employee.role || '-'}</span>
                  <span className="text-ink-muted">
                    {employee.shiftStart} - {employee.shiftEnd}
                  </span>
                  <span className="text-ink-muted">
                    {formatWorkDays(employee.workDays)}
                  </span>
                  <div>
                    <StatusChip
                      tone={
                        employee.status === 'active' ? 'success' : 'neutral'
                      }
                    >
                      {employee.status === 'active' ? 'Active' : 'Inactive'}
                    </StatusChip>
                  </div>
                  <span className="text-ink-muted">
                    {employee.faceRegistered ? 'Registered' : 'Not registered'}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {control.lastResult?.status === 'duplicate' &&
                    control.lastResult.employeeId === employee.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusChip tone="danger" className="text-xs">
                          Face matches {control.lastResult.matchedEmployeeName}
                        </StatusChip>
                        <PillButton
                          variant="secondary"
                          className="min-h-9 px-3 text-xs"
                          disabled={dismissBusy}
                          onClick={() => {
                            void handleDismissDuplicate()
                          }}
                        >
                          Dismiss
                        </PillButton>
                      </div>
                    ) : null}
                    <PillButton
                      variant="secondary"
                      className="min-h-9 px-3 text-xs"
                      onClick={() => openEditModal(employee)}
                    >
                      Edit
                    </PillButton>
                    <PillButton
                      variant="secondary"
                      className="min-h-9 px-3 text-xs"
                      disabled={statusBusyId === employee.id}
                      onClick={() => handleToggleStatus(employee)}
                    >
                      {employee.status === 'active' ? 'Deactivate' : 'Activate'}
                    </PillButton>
                    <PillButton
                      variant="secondary"
                      className="min-h-9 px-3 text-xs text-danger"
                      disabled={
                        deleteBusyId === employee.id ||
                        activeRegistrationId === employee.id
                      }
                      onClick={() => {
                        void handleDeleteEmployee(employee)
                      }}
                    >
                      {deleteBusyId === employee.id ? 'Deleting…' : 'Delete'}
                    </PillButton>
                    {activeRegistrationId === employee.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusChip tone="warning" className="text-xs">
                          Waiting for kiosk...
                        </StatusChip>
                        <PillButton
                          variant="secondary"
                          className="min-h-9 px-3 text-xs"
                          onClick={() => {
                            void handleCancelRegistration()
                          }}
                        >
                          Cancel
                        </PillButton>
                      </div>
                    ) : (
                      <PillButton
                        variant="secondary"
                        className="min-h-9 px-3 text-xs"
                        disabled={
                          activeRegistrationId !== null ||
                          registerBusyId === employee.id
                        }
                        onClick={() => {
                          void handleRegisterFace(employee)
                        }}
                      >
                        {employee.faceRegistered
                          ? 'Re-register face'
                          : 'Register face'}
                      </PillButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 px-4 backdrop-blur-sm">
          <Card className="w-full max-w-lg" padding="lg">
            <h2 className="text-xl font-semibold text-ink">
              {editing ? 'Edit employee' : 'Add employee'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Set schedule details for this employee.
            </p>

            <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label
                  htmlFor="employee-name"
                  className="mb-1.5 block text-xs font-medium text-ink-muted"
                >
                  Name
                </label>
                <input
                  id="employee-name"
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="employee-role"
                  className="mb-1.5 block text-xs font-medium text-ink-muted"
                >
                  Role
                </label>
                <input
                  id="employee-role"
                  value={form.role}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      role: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="shift-start"
                    className="mb-1.5 block text-xs font-medium text-ink-muted"
                  >
                    Shift start
                  </label>
                  <input
                    id="shift-start"
                    type="time"
                    required
                    value={form.shiftStart}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        shiftStart: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label
                    htmlFor="shift-end"
                    className="mb-1.5 block text-xs font-medium text-ink-muted"
                  >
                    Shift end
                  </label>
                  <input
                    id="shift-end"
                    type="time"
                    required
                    value={form.shiftEnd}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        shiftEnd: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <fieldset>
                <legend className="mb-2 text-xs font-medium text-ink-muted">
                  Work days
                </legend>
                <div className="flex flex-wrap gap-2">
                  {DAY_LABELS.map((label, day) => {
                    const checked = form.workDays.includes(day)
                    return (
                      <label
                        key={label}
                        className={[
                          'cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition',
                          checked
                            ? 'bg-primary-gradient text-white'
                            : 'bg-soft text-ink-muted hover:text-ink',
                        ].join(' ')}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWorkDay(day)}
                          className="sr-only"
                        />
                        {label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>

              {formError ? (
                <p className="rounded-[var(--radius-input)] bg-danger-tint px-3 py-2 text-sm text-danger">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <PillButton
                  type="button"
                  variant="secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </PillButton>
                <PillButton type="submit" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editing
                      ? 'Save changes'
                      : 'Add employee'}
                </PillButton>
              </div>
            </form>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
