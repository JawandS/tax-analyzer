import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BookOpen, Share2, Table2, Download, ArrowUpRight, ChartNoAxesGantt, Info } from 'lucide-react'
import {
  readView,
  link,
  breakdown,
  budget,
  type View,
  type Row,
  label,
  places,
  levels,
} from './model.ts'
import { Flow, Table } from './chart.tsx'
import { Filters } from './filters.tsx'
import { Modal, Method, Share, Detail, census, omb } from './details.tsx'
import './style.css'

function download(view: View, rows: Row[]) {
  const { place, level, year } = view
  const csv = [
    [
      'Location',
      'Government',
      'Fiscal year',
      'Category',
      'Per $100 (USD)',
      'Spending (USD)',
      'Included categories',
      'Source',
    ],
    ...rows.map((r) => [
      places[place],
      levels[level],
      year,
      label(r.id, level),
      (r.cents / 100).toFixed(2),
      r.value * 1000,
      r.parts.map((k) => label(k, level)).join(' / '),
      level === 'federal' ? omb : census,
    ]),
  ]
    .map((row) => row.join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `taxflow-${place}-${level}-${year}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

function App() {
  const [view, set] = useState(() => readView(location.search))
  const [modal, show] = useState<'method' | 'share' | Row | null>(null)
  function update(v: View) {
    if (link(v) === link(view)) return
    history.pushState(null, '', link(v))
    set(v)
  }
  useEffect(() => {
    const back = () => {
      set(readView(location.search))
      show(null)
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const { rows, total } = breakdown(budget(view))
  const federal = view.level === 'federal'
  return (
    <>
      <header>
        <nav className="wrap">
          <a className="brand" href="/">
            <img alt="" width="32" height="32" src="/mark.svg" />
            Taxflow
          </a>
          <button className="method" onClick={() => show('method')}>
            <BookOpen size={17} />
            How it works
          </button>
          <button className="share" onClick={() => show('share')}>
            <Share2 size={16} />
            Share
          </button>
        </nav>
      </header>
      <main className="wrap">
        <section className="hero">
          <img src="/city.webp" alt="" className="city" />
          <h1>Where your taxes go</h1>
          <p>See how every $100 in tax dollars is spent.</p>
          <Filters view={view} update={update} />
        </section>
        <section className="card" aria-label="Spending breakdown">
          <div className="toolbar">
            <h2>Spending breakdown</h2>
            <div className="toggle" role="group" aria-label="Display">
              <button aria-pressed={!view.table} onClick={() => update({ ...view, table: false })}>
                <ChartNoAxesGantt size={17} />
                Flow
              </button>
              <button aria-pressed={view.table} onClick={() => update({ ...view, table: true })}>
                <Table2 size={16} />
                Table
              </button>
            </div>
            <button
              className="download"
              title="Download CSV"
              aria-label="Download CSV"
              onClick={() => download(view, rows)}
            >
              <Download size={18} />
            </button>
          </div>
          <div className="sr" role="status">
            {places[view.place]} {levels[view.level]} spending in {view.year}. {rows.length} categories.
          </div>
          {view.table ? (
            <Table {...{ rows, total, view, open: show }} />
          ) : (
            <Flow key={link(view)} {...{ rows, total, view, open: show }} />
          )}
          <footer>
            <button onClick={() => show('method')}>
              <Info size={15} />
              Based on {federal ? 'net federal outlays' : 'direct spending'} from all funding sources.
            </button>
            <a href={federal ? omb : census} rel="noreferrer" target="_blank">
              Source: {federal ? 'OMB' : 'U.S. Census Bureau'} <ArrowUpRight size={15} />
            </a>
          </footer>
        </section>
      </main>
      {modal && (
        <Modal close={() => show(null)}>
          {modal === 'method' ? (
            <Method />
          ) : modal === 'share' ? (
            <Share view={view} />
          ) : (
            <Detail view={view} row={modal} total={total} />
          )}
        </Modal>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
