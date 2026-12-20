import { useRef, useState, useEffect, type ReactNode } from 'react'
import { X, ArrowUpRight, Copy, Check } from 'lucide-react'
import {
  type Row,
  type View,
  money,
  label,
  places,
  levels,
  link,
  budget,
  subdivisions,
  dollars,
  years,
} from './model.ts'
import { CategoryIcon } from './chart.tsx'

const explanations: Record<string, string> = {
  education:
    'Public elementary and secondary schools, colleges, universities, scholarships, other education programs and libraries.',
  welfare:
    'Assistance for people and families in need, including Medicaid payments to private providers. This group also covers social insurance administration and veterans’ services.',
  health:
    'Public hospitals and health programs, including clinics, disease prevention and public health agencies. The Census Bureau counts Medicaid payments to private providers under public welfare.',
  safety: 'Police and fire departments, corrections, courts, legal services and safety inspections.',
  transport: 'Highways, public transit, airports, port facilities and public parking.',
  utilities: 'Public water, electricity and gas systems, sewers and solid waste management.',
  government:
    'Financial administration, government buildings, other administrative services and interest on general debt.',
  parks: 'Parks, recreation, conservation and management of natural resources.',
  housing: 'Housing assistance, redevelopment and community improvement programs.',
  other:
    'Public liquor stores, miscellaneous commercial activities and spending without a specific function in the Census data.',
  social: 'Retirement, survivor and disability benefits paid through Social Security.',
  defense: 'Military personnel, operations, equipment, research and other national defense activities.',
  medicare: 'Federal health coverage through Medicare for older adults and other eligible people.',
  training: 'Education, job training, employment programs and social services.',
  income:
    'Income assistance, food and housing benefits, unemployment compensation and certain retirement programs.',
  veterans:
    'Benefits and services for veterans, including health care, education and disability compensation.',
  interest:
    'Interest paid on federal debt, after accounting for federal interest income and related adjustments.',
  justice: 'Federal law enforcement, courts, correctional activities and criminal justice assistance.',
}
const federalNotes: Record<string, string> = {
  health:
    'Medicaid and other federal health programs, public health and medical research. Medicare is shown separately.',
  transport:
    'Federal support for roads, aviation, rail, public transit and other transportation systems.',
  other:
    'Energy, natural resources, commerce and housing credit, regional development, international affairs, science, agriculture and general government, net of offsetting receipts.',
}
export const census = 'https://data.census.gov/table/GOVSLOCALFINTIMESERIES.GS00LOCALFIN'
export const omb = 'https://www.whitehouse.gov/omb/information-resources/budget/historical-tables/'

export function Modal({ close, children }: { close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      aria-labelledby="title"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="content">
        <button className="close" aria-label="Close" onClick={close}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  )
}

export function Method() {
  return (
    <>
      <h2 id="title">How it works</h2>
      <p>
        Imagine the government spent exactly $100. Each ribbon shows how much would go to one category,
        in proportion to actual spending for the selected fiscal year.
      </p>
      <h3>What the $100 represents</h3>
      <p>
        Taxes fund part of that spending. Grants, fees, borrowing and other sources also contribute.
        These shares illustrate spending priorities and can’t trace an individual tax payment.
      </p>
      <h3>State and local spending</h3>
      <p>
        We use direct expenditures by function, including public utilities. Transfers between governments
        are excluded to count money where it’s spent. For example, state aid spent by a school district
        appears in the local view. Insurance trust payouts are outside this measure.
      </p>
      <p>
        “Local only” combines local governments across the selected area. D.C. is classified as local.
        United States aggregates the states and D.C. Census estimates can be revised.
      </p>
      <a target="_blank" rel="noreferrer" href={census}>
        U.S. Census Bureau · GS00LOCALFIN <ArrowUpRight size={15} />
      </a>
      <h3>Federal spending</h3>
      <p>
        The federal view uses nationwide net outlays by function, including grants to states. Other
        spending includes offsetting receipts. Federal and state figures overlap, so the two views should
        be read separately.
      </p>
      <a target="_blank" rel="noreferrer" href={omb}>
        Office of Management and Budget · Tables 3.1 and 3.2 <ArrowUpRight size={15} />
      </a>
      <h3>Why every category is at least $1</h3>
      <p>
        We group related services and fold shares below 1% into Other spending. If that group is still
        below $1, it also includes the smallest remaining category. Select a category to see what’s
        included. Where the data allows, we show a further breakdown using the same $1 minimum, rounded
        to match the category total. Leftover cents go to the largest fractional remainders so the total
        is exactly $100.
      </p>
    </>
  )
}
export function Detail({ view, row, total }: { view: View; row: Row; total: number }) {
  const { place, level, year } = view
  const parts = subdivisions(view, row, total)
  const history = years(level).map((y) => {
    const values = budget({ ...view, year: y })
    return { y, amount: row.parts.reduce((sum, id) => sum + values[id], 0) }
  })
  const max = Math.max(...history.map((r) => Math.abs(r.amount)))
  return (
    <>
      <CategoryIcon id={row.id} />
      <h2 id="title">{label(row.id, level)}</h2>
      <p>
        {places[place]} · {levels[level]} · FY {year}
      </p>
      <div className="amount">
        <strong>{money(row.cents)}</strong> of every $100
      </div>
      <p>{(level === 'federal' && federalNotes[row.id]) || explanations[row.id]}</p>
      {row.parts.length > 1 && (
        <p>
          Also grouped here for this view —{' '}
          {row.parts
            .filter((k) => k !== 'other')
            .map((k) => label(k, level))
            .join(', ')}
          .
        </p>
      )}
      {parts.length > 0 && (
        <section className="parts">
          <h3>Of the original $100</h3>
          {parts.map((part) => (
            <div key={part.id}>
              <span>{part.id}</span>
              <b>{money(part.cents)}</b>
            </div>
          ))}
        </section>
      )}
      <h3>Spending by fiscal year</h3>
      {history.map(({ y, amount }) => (
        <div className={'history ' + (y === year ? 'bold' : '')} key={y}>
          {y}
          <span>
            <i
              style={{
                width: (Math.abs(amount) / max) * 100 + '%',
                background: amount < 0 ? '#a65442' : undefined,
              }}
            />
          </span>
          <em>{dollars(amount)}</em>
        </div>
      ))}
      <small>
        Same group of services in each year, in dollars of that year.
        {history.some((r) => r.amount < 0) && ' A negative amount means net credits exceeded outlays.'}
      </small>
    </>
  )
}
export function Share({ view }: { view: View }) {
  const [status, set] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const url = location.origin + '/' + link(view)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      set('Copied')
    } catch {
      field.current?.select()
      set('Select and copy the link above.')
    }
  }
  return (
    <>
      <h2 id="title">Share this view</h2>
      <p>
        {places[view.place]} · {levels[view.level]} · FY {view.year}
      </p>
      <input
        className="share-link"
        aria-label="Link to this view"
        ref={field}
        readOnly
        value={url}
        onClick={(e) => e.currentTarget.select()}
      />
      <button className="primary" onClick={copy}>
        {status === 'Copied' ? <Check size={17} /> : <Copy size={17} />}{' '}
        {status === 'Copied' ? status : 'Copy link'}
      </button>
      <div role="status">{status && status !== 'Copied' ? status : ''}</div>
    </>
  )
}
