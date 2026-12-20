import detailData from './details.json' with { type: 'json' }
import data from './budgets.json' with { type: 'json' }
import locations from './places.json' with { type: 'json' }

export const places: Record<string, string> = locations
export const levels: Record<string, string> = {
  combined: 'State & local',
  state: 'State only',
  local: 'Local only',
  federal: 'Federal',
}
export const years = (level: string) =>
  level === 'federal' ? ['2025', '2024', '2023', '2022'] : ['2024', '2023', '2022']
export const names: Record<string, string> = {
  education: 'Education',
  welfare: 'Public welfare',
  health: 'Health & hospitals',
  safety: 'Public safety',
  transport: 'Transportation',
  utilities: 'Utilities & sanitation',
  government: 'Government & debt',
  parks: 'Parks & environment',
  housing: 'Housing & community',
  other: 'Other spending',
  social: 'Social Security',
  defense: 'National defense',
  medicare: 'Medicare',
  training: 'Education & jobs',
  veterans: 'Veterans’ benefits',
  income: 'Income security',
  interest: 'Net interest',
  justice: 'Justice',
}
export function label(id: string, level: string) {
  return level === 'federal' && id === 'health' ? 'Health' : names[id]
}
export type View = { place: string; level: string; year: string; table: boolean }
export function readView(search: string): View {
  const params = new URLSearchParams(search)
  const p = params.get('place') || ''
  const l = params.get('level') || ''
  let level = Object.hasOwn(levels, l) ? l : 'combined'
  const place = level === 'federal' ? 'US' : Object.hasOwn(places, p) ? p : 'CA'
  if (place === 'DC' && level === 'state') level = 'local'
  const year = years(level).find((y) => y === params.get('year')) || years(level)[0]
  return { place, level, year, table: params.get('view') === 'table' }
}
export function link(view: View) {
  const { place, level, year, table } = view
  return '?' + new URLSearchParams({ place, level, year, ...(table ? { view: 'table' } : {}) })
}

export type Budget = Record<string, number>
export const budgets: Record<string, Budget> = data
export function budget({ place, level, year }: View) {
  return budgets[[place, level, year].join('-')]
}
export type Row = { id: string; value: number; cents: number; parts: string[] }
export const money = (cents: number) => '$' + (cents / 100).toFixed(2)
export const dollars = (amount: number) => '$' + (amount * 1000).toLocaleString('en-US')
export function breakdown(values: Budget) {
  const total = Object.values(values).reduce((a, b) => a + b, 0)
  const rows: Row[] = []
  const other: Row = { id: 'other', value: 0, cents: 0, parts: [] }
  for (const [id, value] of Object.entries(values)) {
    if (id === 'other' || value * 100 < total) {
      other.value += value
      if (value) other.parts.push(id)
    } else rows.push({ id, value, cents: 0, parts: [id] })
  }
  if (other.value * 100 < total) {
    // Keep even a small residual intact by including the smallest remaining function.
    const smallest = rows.reduce((a, b) => (a.value < b.value ? a : b))
    rows.splice(rows.indexOf(smallest), 1)
    other.parts.push(smallest.id)
    other.value += smallest.value
  }
  rows.push(other)
  allocate(rows, total, 10000)
  return { rows, total }
}

export const details: Record<string, Record<string, Budget>> = detailData
export function subdivisions({ place, level, year }: View, row: Row, total: number) {
  const items = details[[place, level, year].join('-')]?.[row.id]
  if (!items) return []
  const children = Object.entries(items).map(([id, value]) => ({ id, value, cents: 0, parts: [id] }))
  allocate(children, total, row.cents)
  return children
}

function allocate(rows: Row[], total: number, target: number) {
  // Assign spare pennies to the largest fractional remainders, using integer arithmetic.
  let spare = target
  for (const row of rows) {
    row.cents = Math.floor((row.value * 10000) / total)
    spare -= row.cents
  }
  const remainder = (r: Row) => (r.value * 10000) % total
  rows.sort((a, b) => remainder(b) - remainder(a))
  for (let i = 0; i < spare; i++) rows[i].cents++
  rows.sort((a, b) => b.value - a.value)
}
