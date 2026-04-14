import { useMemo, useState } from 'react'
import seedMessages from './messages.json'

type Impact = 'Low' | 'Medium' | 'High' | 'Critical'
type Status = 'UNTAGGED' | 'TAGGED' | 'INVALID'

type Message = {
  id: number
  loggedBy: string
  message: string
  toxicityTypes?: string[]
  customType?: string
  impact?: Impact
  comment?: string
  status: Status
  updatedBy?: string
  updatedAt?: string
}

const TOXICITY_OPTIONS = [
  'Harassment',
  'Hate',
  'Threats',
  'Trolling',
  'Slurs',
  'Abuse',
  'Personal Attack',
  'Discrimination',
  'Spamming',
  'Toxic Behavior',
  'Bullying',
  'Cheating',
  'Custom',
] as const

const PAGE_SIZE = 12

const initialMessages: Message[] = seedMessages.map((item) => ({
  ...item,
  status: 'UNTAGGED',
}))

function formatDate(date: string | undefined) {
  if (!date) return '—'
  return new Date(date).toLocaleString()
}

function App() {
  const [messages, setMessages] = useState<Message[]>(initialMessages)
  const [activeTab, setActiveTab] = useState<'queue' | 'reports'>('queue')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedRows, setSelectedRows] = useState<number[]>([])
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<'ALL' | Status>('ALL')
  const [impactFilter, setImpactFilter] = useState<'ALL' | Impact>('ALL')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({
    toxicityTypes: [] as string[],
    customType: '',
    impact: '' as '' | Impact,
    comment: '',
  })

  const selectedMessage = messages.find((message) => message.id === selectedId) ?? null

  const filteredMessages = useMemo(() => {
    return messages.filter((message) => {
      const matchesStatus = statusFilter === 'ALL' || message.status === statusFilter
      const matchesImpact = impactFilter === 'ALL' || message.impact === impactFilter
      const query = search.trim().toLowerCase()
      const matchesSearch =
        query.length === 0 ||
        message.loggedBy.toLowerCase().includes(query) ||
        message.message.toLowerCase().includes(query)
      return matchesStatus && matchesImpact && matchesSearch
    })
  }, [impactFilter, messages, search, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filteredMessages.length / PAGE_SIZE))
  const pageItems = filteredMessages.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const counts = useMemo(() => ({
    total: messages.length,
    tagged: messages.filter((message) => message.status === 'TAGGED').length,
    untagged: messages.filter((message) => message.status === 'UNTAGGED').length,
    invalid: messages.filter((message) => message.status === 'INVALID').length,
  }), [messages])

  const processedReports = useMemo(
    () => messages.filter((message) => message.status === 'TAGGED'),
    [messages],
  )

  const resetForm = () => {
    setForm({ toxicityTypes: [], customType: '', impact: '', comment: '' })
  }

  const openEditor = (message: Message) => {
    setSelectedId(message.id)
    setForm({
      toxicityTypes: message.toxicityTypes ?? [],
      customType: message.customType ?? '',
      impact: message.impact ?? '',
      comment: message.comment ?? '',
    })
  }

  const closeEditor = () => {
    setSelectedId(null)
    resetForm()
  }

  const persistUpdate = (targetIds: number[], nextStatus: Status) => {
    const cleanedTypes = form.toxicityTypes.includes('Custom')
      ? [...form.toxicityTypes.filter((item) => item !== 'Custom'), form.customType.trim()].filter(Boolean)
      : form.toxicityTypes

    setMessages((current) =>
      current.map((message) => {
        if (!targetIds.includes(message.id)) return message
        return {
          ...message,
          toxicityTypes: nextStatus === 'INVALID' ? [] : cleanedTypes,
          customType: form.customType.trim(),
          impact: nextStatus === 'INVALID' ? undefined : (form.impact || undefined),
          comment: form.comment.trim(),
          status: nextStatus,
          updatedAt: new Date().toISOString(),
          updatedBy: 'Moderator',
        }
      }),
    )
    setSelectedRows([])
    closeEditor()
  }

  const submitSingle = () => {
    if (!selectedMessage) return
    if (form.toxicityTypes.length === 0 || !form.impact) return
    if (form.toxicityTypes.includes('Custom') && form.customType.trim().length === 0) return
    persistUpdate([selectedMessage.id], 'TAGGED')
  }

  const submitBulkTag = () => {
    if (selectedRows.length === 0) return
    if (form.toxicityTypes.length === 0 || !form.impact) return
    if (form.toxicityTypes.includes('Custom') && form.customType.trim().length === 0) return
    persistUpdate(selectedRows, 'TAGGED')
  }

  const markInvalid = () => {
    const targetIds = selectedId !== null ? [selectedId] : selectedRows
    if (targetIds.length === 0) return
    persistUpdate(targetIds, 'INVALID')
  }

  const toggleRow = (id: number) => {
    setSelectedRows((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  const toggleType = (value: string) => {
    setForm((current) => ({
      ...current,
      toxicityTypes: current.toxicityTypes.includes(value)
        ? current.toxicityTypes.filter((item) => item !== value)
        : [...current.toxicityTypes, value],
    }))
  }

  const bulkSelectionLabel =
    selectedRows.length === 0 ? 'No rows selected' : `${selectedRows.length} selected for bulk action`

  return (
    <div className="app-shell">
      <header className="hero">
        <div>
          <h1>Toxic Message Tagging & Review</h1>
          <p>Moderation queue with fast tagging, bulk actions, and processed report tracking.</p>
        </div>
        <div className="chips">
          <span className="chip-total">Total {counts.total}</span>
          <span className="chip-untagged">Untagged {counts.untagged}</span>
          <span className="chip-tagged">Tagged {counts.tagged}</span>
          <span className="chip-invalid">Invalid {counts.invalid}</span>
        </div>
      </header>

      <nav className="tabs">
        <button className={activeTab === 'queue' ? 'active' : ''} onClick={() => setActiveTab('queue')}>
          Message Queue
        </button>
        <button className={activeTab === 'reports' ? 'active' : ''} onClick={() => setActiveTab('reports')}>
          Processed Reports
        </button>
      </nav>

      {activeTab === 'queue' ? (
        <section className="panel">
          <div className="toolbar">
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Search by player or message"
            />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'ALL' | Status)}>
              <option value="ALL">All statuses</option>
              <option value="UNTAGGED">Untagged</option>
              <option value="TAGGED">Tagged</option>
              <option value="INVALID">Invalid</option>
            </select>
            <select value={impactFilter} onChange={(event) => setImpactFilter(event.target.value as 'ALL' | Impact)}>
              <option value="ALL">All impacts</option>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
            <button className="secondary" onClick={() => resetForm()}>
              Reset form
            </button>
          </div>

          <div className="bulk-bar">
            <span>{bulkSelectionLabel}</span>
            <button className="secondary" disabled={selectedRows.length === 0} onClick={() => setSelectedId(null)}>
              Bulk mode
            </button>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th></th>
                  <th>#</th>
                  <th>Logged By</th>
                  <th>Message</th>
                  <th>Toxicity Type</th>
                  <th>Impact</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((message) => (
                  <tr key={message.id} className={`status-${message.status.toLowerCase()}`}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedRows.includes(message.id)}
                        onChange={() => toggleRow(message.id)}
                      />
                    </td>
                    <td>{message.id}</td>
                    <td>{message.loggedBy}</td>
                    <td className="message-cell">{message.message}</td>
                    <td>{message.toxicityTypes?.join(', ') || '—'}</td>
                    <td>
                      <span className={`impact impact-${message.impact?.toLowerCase() ?? 'empty'}`}>
                        {message.impact ?? '—'}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge badge-${message.status.toLowerCase()}`}>
                        {message.status}
                      </span>
                    </td>
                    <td>
                      <button onClick={() => openEditor(message)}>
                        {message.status === 'UNTAGGED' ? 'Tag' : 'Edit'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>
              Previous
            </button>
            <span>
              Page {page} of {pageCount}
            </span>
            <button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>
              Next
            </button>
          </div>
        </section>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Message</th>
                  <th>Logged By</th>
                  <th>Toxicity Type</th>
                  <th>Impact</th>
                  <th>Comment</th>
                  <th>Updated By</th>
                  <th>Date & Time</th>
                </tr>
              </thead>
              <tbody>
                {processedReports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="empty-state">
                      No processed reports yet.
                    </td>
                  </tr>
                ) : (
                  processedReports.map((message) => (
                    <tr key={message.id}>
                      <td className="message-cell">{message.message}</td>
                      <td>{message.loggedBy}</td>
                      <td>{message.toxicityTypes?.join(', ') || '—'}</td>
                      <td>
                        <span className={`impact impact-${message.impact?.toLowerCase() ?? 'empty'}`}>
                          {message.impact ?? '—'}
                        </span>
                      </td>
                      <td>{message.comment || '—'}</td>
                      <td>{message.updatedBy || '—'}</td>
                      <td>{formatDate(message.updatedAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <aside className="drawer">
        <div className="drawer-header">
          <h2>{selectedMessage ? 'Tag / Edit Message' : 'Bulk Tagging Panel'}</h2>
          {selectedMessage ? <button onClick={closeEditor}>Close</button> : null}
        </div>

        <div className="card muted">
          {selectedMessage ? (
            <>
              <p><strong>Logged By:</strong> {selectedMessage.loggedBy}</p>
              <p><strong>Message:</strong> {selectedMessage.message}</p>
            </>
          ) : (
            <p>{bulkSelectionLabel}. Apply the same classification to the selected rows.</p>
          )}
        </div>

        <div className="form-section">
          <label>Toxicity Type</label>
          <div className="checkbox-grid">
            {TOXICITY_OPTIONS.map((option) => (
              <label key={option} className="check-item">
                <input
                  type="checkbox"
                  checked={form.toxicityTypes.includes(option)}
                  onChange={() => toggleType(option)}
                />
                {option}
              </label>
            ))}
          </div>
          {form.toxicityTypes.includes('Custom') ? (
            <input
              placeholder="Specify custom toxicity type"
              value={form.customType}
              onChange={(event) => setForm((current) => ({ ...current, customType: event.target.value }))}
            />
          ) : null}
        </div>

        <div className="form-section">
          <label>Impact</label>
          <div className="radio-row">
            {(['Low', 'Medium', 'High', 'Critical'] as Impact[]).map((level) => (
              <label key={level}>
                <input
                  type="radio"
                  name="impact"
                  checked={form.impact === level}
                  onChange={() => setForm((current) => ({ ...current, impact: level }))}
                />
                {level}
              </label>
            ))}
          </div>
        </div>

        <div className="form-section">
          <label>Comment</label>
          <textarea
            rows={4}
            placeholder="Optional moderator note"
            value={form.comment}
            onChange={(event) => setForm((current) => ({ ...current, comment: event.target.value }))}
          />
        </div>

        <div className="drawer-actions">
          <button onClick={selectedMessage ? submitSingle : submitBulkTag}>Submit Tag</button>
          <button className="danger" onClick={markInvalid}>
            Mark Invalid
          </button>
        </div>
      </aside>
    </div>
  )
}

export default App
