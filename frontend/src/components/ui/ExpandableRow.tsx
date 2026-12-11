'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ExpandableRowProps {
  /** Unique identifier for this row */
  id: string
  /** Content to show in the summary row */
  summary: React.ReactNode
  /** Content to show when expanded */
  children: React.ReactNode
  /** Whether the row is initially expanded */
  defaultExpanded?: boolean
  /** Additional class names for the container */
  className?: string
  /** Additional class names for the summary row */
  summaryClassName?: string
  /** Additional class names for the expanded content */
  contentClassName?: string
  /** Callback when expansion state changes */
  onToggle?: (expanded: boolean) => void
}

export function ExpandableRow({
  id,
  summary,
  children,
  defaultExpanded = false,
  className,
  summaryClassName,
  contentClassName,
  onToggle,
}: ExpandableRowProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    onToggle?.(expanded)
  }, [expanded, onToggle])

  const handleToggle = () => {
    setExpanded((prev) => !prev)
  }

  return (
    <div className={cn('expandable-row', className)}>
      <button
        type="button"
        className={cn('expandable-row__summary', summaryClassName)}
        onClick={handleToggle}
        aria-expanded={expanded}
        aria-controls={`${id}-content`}
        id={`${id}-trigger`}
      >
        <span className="expandable-row__summary-content">{summary}</span>
        <span className={cn('expandable-row__chevron', expanded && 'expandable-row__chevron--open')}>
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </span>
      </button>
      <div
        id={`${id}-content`}
        ref={contentRef}
        className={cn('expandable-row__content', contentClassName)}
        role="region"
        aria-labelledby={`${id}-trigger`}
        hidden={!expanded}
        style={{
          overflow: 'hidden',
          maxHeight: expanded ? 'none' : 0,
          transition: 'max-height 0.2s ease-out, opacity 0.2s ease-out',
          opacity: expanded ? 1 : 0,
        }}
      >
        <div className="expandable-row__content-inner">{children}</div>
      </div>
    </div>
  )
}

export default ExpandableRow