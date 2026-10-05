import { useAutomation } from '../../context/AutomationContext'

const OPTIONS = [
  { value: 'manual', label: 'Manual', title: 'You drive every step yourself' },
  { value: 'assisted', label: 'Assisted', title: 'AI drafts each step, you approve' },
  { value: 'autopilot', label: 'Autopilot', title: 'AI runs the pipeline, you confirm the launch' },
]

export default function PipelineModeSwitch() {
  const { mode, setMode } = useAutomation()

  return (
    <div className="segmented-control pipeline-mode-switch" role="radiogroup" aria-label="Pipeline automation mode">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={mode === opt.value}
          title={opt.title}
          className={mode === opt.value ? 'is-active' : ''}
          onClick={() => setMode(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}
