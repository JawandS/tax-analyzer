import { useState, useRef, useEffect, type KeyboardEvent } from 'react'
import { MapPin, Layers, CalendarDays, ChevronDown, Search, Check, type LucideIcon } from 'lucide-react'
import { places, levels, years, type View } from './model.ts'

type MenuProps = {
  name: string
  icon: LucideIcon
  value: string
  options: Record<string, string>
  change: (key: string) => void
  searchable?: boolean
}
function Menu({ name, icon: Icon, value, options, change, searchable }: MenuProps) {
  const [visible, show] = useState(false)
  const [query, search] = useState('')
  const [index, highlight] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const q = query.trim().toLowerCase()
  const matches = Object.keys(options).filter(
    (key) =>
      options[key].toLowerCase().includes(q) ||
      key.toLowerCase() === q ||
      (key === 'DC' && 'washington dc'.includes(q)),
  )
  if (q) matches.sort((a, b) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q))
  useEffect(() => {
    if (!visible) return
    if (!searchable) list.current?.focus({ preventScroll: true })
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) show(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [visible, searchable])
  useEffect(() => {
    if (visible) list.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [visible, index, query])
  function close() {
    show(false)
    trigger.current?.focus({ preventScroll: true })
  }
  function select(key: string) {
    close()
    change(key)
  }
  function keyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') close()
    if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
      e.preventDefault()
      if (!matches.length) return
      if (e.key === 'Enter') select(matches[index])
      else highlight((index + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length)
    }
  }
  const id = 'list-' + name
  const buttonLabel = value === 'DC' ? 'Washington, D.C.' : options[value]
  return (
    <div className="menu" ref={root}>
      <button
        ref={trigger}
        aria-haspopup="listbox"
        aria-label={name + ', ' + buttonLabel}
        aria-expanded={visible}
        className="control"
        onClick={() => {
          search('')
          highlight(Object.keys(options).indexOf(value))
          show(!visible)
        }}
      >
        <Icon size={17} />
        <span>{buttonLabel}</span>
        <ChevronDown size={15} />
      </button>
      {visible && (
        <div className="dropdown" onKeyDown={keyDown}>
          {searchable && (
            <label className="search">
              <Search size={17} />
              <input
                autoFocus
                role="combobox"
                aria-label="Search states"
                aria-expanded="true"
                aria-controls={id}
                aria-activedescendant={matches.length ? id + index : undefined}
                placeholder="Search states…"
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  highlight(0)
                }}
              />
            </label>
          )}
          <div
            role="listbox"
            aria-label={name}
            id={id}
            ref={list}
            tabIndex={-1}
            aria-activedescendant={!searchable ? id + index : undefined}
          >
            {matches.map((key, i) => (
              <div
                key={key}
                id={id + i}
                role="option"
                aria-selected={value === key}
                className={index === i ? 'current' : ''}
                onClick={() => select(key)}
              >
                {options[key]}
                {value === key && <Check size={16} />}
              </div>
            ))}
          </div>
          {!matches.length && <p role="status">No matching states</p>}
        </div>
      )}
    </div>
  )
}

export function Filters({ view, update }: { view: View; update: (v: View) => void }) {
  const { place, year, level } = view
  const previousPlace = useRef(place)
  useEffect(() => {
    if (level !== 'federal') previousPlace.current = place
  }, [place, level])
  return (
    <div className="filters">
      <Menu
        name="Location"
        icon={MapPin}
        options={places}
        value={place}
        searchable
        change={(p) => {
          const next =
            level === 'federal' && p !== 'US'
              ? 'combined'
              : level === 'state' && p === 'DC'
                ? 'local'
                : level
          update({
            ...view,
            place: p,
            level: next,
            year: years(next).includes(year) ? year : years(next)[0],
          })
        }}
      />
      <Menu
        name="Government"
        icon={Layers}
        options={
          place === 'DC'
            ? { combined: levels.combined, local: levels.local, federal: levels.federal }
            : levels
        }
        value={level}
        change={(l) => {
          if (l === level) return
          const p =
            l === 'federal' || (l === 'state' && previousPlace.current === 'DC')
              ? 'US'
              : previousPlace.current
          update({
            ...view,
            place: p,
            level: l,
            year: l === 'federal' || !years(l).includes(year) ? years(l)[0] : year,
          })
        }}
      />
      <Menu
        name="Year"
        icon={CalendarDays}
        options={Object.fromEntries(years(level).map((y) => ['FY ' + y, 'FY ' + y]))}
        value={'FY ' + year}
        change={(y) => update({ ...view, year: y.slice(3) })}
      />
    </div>
  )
}
