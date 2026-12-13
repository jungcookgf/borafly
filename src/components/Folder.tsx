import { folderTones } from '../lib/utils'
import { useBlobUrl } from '../lib/store'
import type { Course } from '../lib/types'

export function FolderArt({ color, paper = true }: { color: string; paper?: boolean }) {
  const t = folderTones(color)
  return (
    <svg viewBox="0 0 260 200" className="folder-art" aria-hidden>
      {/* back panel with the tab on the left */}
      <path
        d="M4 22a14 14 0 0 1 14-14h66c6 0 10 3 13 8l6 9h139a14 14 0 0 1 14 14v140a14 14 0 0 1-14 14H18A14 14 0 0 1 4 179z"
        fill={t.back}
        stroke={t.line}
        strokeWidth="3"
      />
      {/* a sheet of paper peeking out */}
      {paper && (
        <g>
          <rect x="26" y="34" width="208" height="120" rx="6" fill="#FFFDF6" stroke={t.line} strokeWidth="3" transform="rotate(-2 130 94)" />
          <path d="M48 58h110 M48 72h150 M48 86h90" stroke={t.line === '#17171C' ? '#E8DCE2' : '#D8D8D8'} strokeWidth="5" strokeLinecap="round" transform="rotate(-2 130 94)" />
        </g>
      )}
      {/* front panel */}
      <path
        d="M4 66a14 14 0 0 1 14-14h224a14 14 0 0 1 14 14v113a14 14 0 0 1-14 14H18a14 14 0 0 1-14-14z"
        fill={t.body}
        stroke={t.line}
        strokeWidth="3"
      />
    </svg>
  )
}

export function FolderCard({ course, onClick }: { course: Course; onClick: () => void }) {
  const t = folderTones(course.color)
  const icon = useBlobUrl(course.icon)
  return (
    <button className="folder-card" onClick={onClick}>
      <FolderArt color={course.color} />
      {icon && <img className="folder-icon" src={icon} alt="" />}
      <span className="folder-chip" style={{ background: t.chip, color: t.chipText, borderColor: t.line === '#17171C' ? '#17171C' : '#3a3a3a' }}>
        {course.name.toUpperCase()}
      </span>
    </button>
  )
}
