import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  subdivisions,
  budgets,
  budget,
  breakdown,
  names,
  places,
  levels,
  years,
  link,
  readView,
} from '../src/model.ts'

test('all supported combinations have a complete breakdown and shareable link', () => {
  let count = 0
  for (const place in places)
    for (const level in levels)
      for (const year of years(level)) {
        if (level === 'federal' && place !== 'US') continue
        const view = { place, level, year, table: true }
        count++
        assert.deepEqual(readView(link(view)), view)
        const values = budget(view)
        const { rows, total } = breakdown(values)
        assert.equal(
          rows.reduce((sum, r) => sum + r.cents, 0),
          10000,
        )
        assert.equal(
          rows.reduce((sum, r) => sum + r.value, 0),
          total,
        )
        assert.deepEqual(
          rows.flatMap((r) => r.parts).sort(),
          Object.keys(values)
            .filter((k) => values[k])
            .sort(),
        )
        for (const r of rows) {
          const children = subdivisions(view, r, total)
          if (children.length) {
            assert.equal(
              children.reduce((sum, c) => sum + c.cents, 0),
              r.cents,
            )
            assert.equal(
              children.reduce((sum, c) => sum + c.value, 0),
              r.value,
            )
            for (const c of children) {
              assert.ok(c.cents >= 100 && c.value * 100 >= total)
              assert.ok(Math.abs(c.cents - (c.value / total) * 10000) < 1)
            }
          }
          assert.ok(names[r.id])
          assert.ok(r.cents >= 100 && r.value * 100 >= total)
          assert.ok(Math.abs(r.cents - (r.value / total) * 10000) < 1)
        }
      }
  assert.equal(count, 157)
  assert.equal(count, Object.keys(budgets).length)
})
test('published control totals, thousands of dollars', () => {
  for (const [key, amount] of Object.entries({
    'CA-state-2024': 316732361,
    'US-state-2024': 2329405711,
    'US-federal-2025': 7011105000,
  })) {
    assert.equal(breakdown(budgets[key]).total, amount)
  }
})
test('unsupported URL inputs normalize to valid records', () => {
  for (const query of [
    '?place=__proto__&level=constructor',
    '?place=DC&level=state',
    '?place=AZ&level=federal',
    '?year=2025',
  ]) {
    assert.ok(budget(readView(query)))
  }
})
test('only state and federal spending can be selected', () => {
  assert.deepEqual(Object.keys(levels), ['state', 'federal'])
  assert.equal(readView('').level, 'state')
  assert.equal(places.DC, undefined)
  for (const level of ['local', 'combined']) {
    assert.deepEqual(readView('?place=NY&level=' + level + '&year=2023&view=table'), {
      place: 'NY',
      level: 'state',
      year: '2023',
      table: true,
    })
    assert.equal(readView('?place=DC&level=' + level).place, 'US')
  }
})
