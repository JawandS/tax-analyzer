import { useState, type CSSProperties } from 'react'
import {
  GraduationCap,
  HandHeart,
  HeartPulse,
  ShieldCheck,
  BusFront,
  Zap,
  Landmark,
  Trees,
  House,
  Ellipsis,
  Users,
  Shield,
  Cross,
  BriefcaseBusiness,
  Medal,
  Wallet,
  Percent,
  Scale,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { type Row, type View, label, dollars, money } from './model.ts'

const styles: Record<string, [LucideIcon, string]> = {
  education: [GraduationCap, '#356fe2'],
  welfare: [HandHeart, '#159e85'],
  health: [HeartPulse, '#e9813c'],
  safety: [ShieldCheck, '#8a65d8'],
  transport: [BusFront, '#d95777'],
  utilities: [Zap, '#159ab8'],
  government: [Landmark, '#ca8f17'],
  parks: [Trees, '#659548'],
  housing: [House, '#5264b2'],
  other: [Ellipsis, '#738196'],
  social: [Users, '#356fe2'],
  defense: [Shield, '#8a65d8'],
  medicare: [Cross, '#159e85'],
  training: [BriefcaseBusiness, '#5264b2'],
  veterans: [Medal, '#d95777'],
  income: [Wallet, '#159ab8'],
  interest: [Percent, '#ca8f17'],
  justice: [Scale, '#659548'],
}
export function CategoryIcon({ id }: { id: string }) {
  const [Icon, color] = styles[id]
  return (
    <span className="category-icon" style={{ '--color': color } as CSSProperties}>
      <Icon size={20} />
    </span>
  )
}
type Props = { view: View; rows: Row[]; total: number; open: (row: Row) => void }
export function Table({ view, rows, total, open }: Props) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Category</th>
            <th>Spending</th>
            <th>Share</th>
            <th>Per $100</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} onClick={() => open(r)}>
              <td>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    open(r)
                  }}
                >
                  <CategoryIcon id={r.id} />
                  {label(r.id, view.level)}
                </button>
              </td>
              <td>{dollars(r.value)}</td>
              <td>{(r.cents / 100).toFixed(2)}%</td>
              <td>
                {money(r.cents)} <ChevronRight size={15} />
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Total</th>
            <td>{dollars(total)}</td>
            <td>100%</td>
            <td>$100.00</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function Banknote() {
  return (
    <svg
      aria-hidden="true"
      className="bill"
      width="68"
      height="47"
      viewBox="0 0 68 47"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    >
      <g stroke="#5077b5" fill="#eef4ff">
        <path d="M2 14L55 2l7 28L9 42z" />
        <path d="M4 12l55-5 3 30-55 5z" />
      </g>
      <rect x="7" y="13" width="57" height="31" rx="2" fill="#f2f6fe" />
      <path d="M11 22q5 0 5-5h39q0 5 5 5v13q-5 0-5 5H16q0-5-5-5z" strokeWidth="1.3" fill="#dce8fd" />
      <ellipse cx="35.5" cy="28.5" rx="10" ry="11.5" fill="white" strokeWidth="1.3" />
      <path
        d="M39 24.5c-1.3-3-7-2.3-7 .8 0 3.8 7.3 1.9 7.3 6 0 3.2-6.4 4-7.8.5M35.5 21v15M18 28.5h1.5M52 28.5h1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function Flow({ view, rows, open }: Props) {
  const [active, setActive] = useState('')
  // Limit the thickest ribbon to 105px, keeping the source and ends on one scale.
  const scale = Math.min(245, (105 * 10000) / rows[0].cents)
  const gap = 2
  const thickness = rows.map((r) => (scale * r.cents) / 10000)
  const heights = thickness.map((h) => Math.max(48, h + 15))
  const height = heights.reduce((a, b) => a + b)
  const sourceHeight = scale + gap * (rows.length - 1)
  const start = (height - sourceHeight) * 0.39
  let y = start,
    top = 0
  const flows = rows.map((r, i) => {
    const h = thickness[i],
      end = top + (heights[i] - h) / 2
    const path = `M0 ${y} C430 ${y} 535 ${end} 1000 ${end} V${end + h} C535 ${end + h} 430 ${y + h} 0 ${y + h} Z`
    y += h + gap
    top += heights[i]
    return { ...r, path, h, end, color: styles[r.id][1] }
  })
  return (
    <div className="flow" style={{ height }} onMouseLeave={() => setActive('')}>
      <div
        className="origin"
        style={{ '--origin-offset': start + sourceHeight / 2 - height / 2 + 'px' } as CSSProperties}
      >
        <Banknote />
        <strong>$100</strong>
        <span>Your taxes</span>
      </div>
      <div className="stream" aria-hidden="true">
        <span className="source" style={{ top: start, height: sourceHeight }} />
        <svg width="100%" height="100%" viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none">
          {flows.map(({ id, path, color }, i) => (
            <g
              key={id}
              className={active && active !== id ? 'muted' : ''}
              onMouseMove={() => setActive(id)}
              onMouseLeave={() => setActive('')}
              onClick={() => open(rows[i])}
            >
              <defs>
                <linearGradient id={id}>
                  <stop stopColor={color} stopOpacity=".32" />
                  <stop offset="1" stopColor={color} stopOpacity=".72" />
                </linearGradient>
              </defs>
              <path d={path} fill={active === id ? color : `url(#${id})`} />
            </g>
          ))}
        </svg>
      </div>
      <div className="destinations">
        {flows.map(({ id, h, color, cents }, i) => (
          <button
            key={id}
            style={{ height: heights[i] }}
            className={active === id ? 'selected' : ''}
            onClick={() => open(rows[i])}
            onMouseMove={() => setActive(id)}
            onMouseLeave={() => setActive('')}
            onFocus={(e) => {
              if (e.target.matches(':focus-visible')) setActive(id)
            }}
            onBlur={() => setActive('')}
          >
            <span aria-hidden="true" className="end" style={{ height: h, background: color }} />
            <CategoryIcon id={id} />
            <span>{label(id, view.level)}</span>
            <strong>{money(cents)}</strong>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </div>
  )
}
