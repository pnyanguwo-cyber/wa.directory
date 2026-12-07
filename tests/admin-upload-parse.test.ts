import { describe, expect, it } from 'vitest'
import { parseMassUpload, matchCategory } from '../lib/admin-upload-parse'
import { categories } from '../data/categories'

const KNOWN = categories.map(c => ({ name: c.name, keywords: c.keywords }))

describe('parseMassUpload', () => {
  it('reads labelled blocks separated by ---', () => {
    const entries = parseMassUpload(`
Harare Solar Solutions
Phone: +263 77 123 4567
Owner: +263 77 123 4567
Category: Electrician
City: Harare
Area: Borrowdale
Bio: Solar panels and inverters.
Website: haresolar.co.zw

---

Mai Chido Cakes
phone 0772 555 111
category: Baker
city: Bulawayo
`)
    expect(entries).toHaveLength(2)
    expect(entries[0].name).toBe('Harare Solar Solutions')
    expect(entries[0].phone).toBe('+263 77 123 4567')
    expect(entries[0].categories).toEqual(['Electrician'])
    expect(entries[0].website).toBe('https://haresolar.co.zw')
    expect(entries[1].name).toBe('Mai Chido Cakes')
    expect(entries[1].city).toBe('Bulawayo')
  })

  it('reads one-line shorthand and blank-line separation', () => {
    const entries = parseMassUpload(`
Mai Chido Cakes, 0772 555 111, Baker, Bulawayo, Nkulumane, Cakes and bread baked to order.

Joe's Hardware
0771 000 111
Plumbing
`)
    expect(entries).toHaveLength(2)
    expect(entries[0].name).toBe('Mai Chido Cakes')
    expect(entries[0].area).toBe('Nkulumane')
    expect(entries[0].bio).toContain('Cakes and bread')
    expect(entries[1].name).toBe("Joe's Hardware")
    expect(entries[1].phone).toBe('0771 000 111')
    // A bare trade word has no label, so it reads as part of the bio and the
    // reviewer is told a category is still needed.
    expect(entries[1].bio).toContain('Plumbing')
    expect(entries[1].parse_note).toContain('no category')
    expect(matchCategory('Plumbing', KNOWN)).toBe('Plumber')
  })

  it('keeps image lines with the entry', () => {
    const entries = parseMassUpload(`
Tafara Panel Beaters
Phone: 0773 222 333
Category: Mechanic
https://cdn.example.com/shop.jpg
`)
    expect(entries).toHaveLength(1)
    expect(entries[0].images).toEqual(['https://cdn.example.com/shop.jpg'])
    expect(entries[0].parse_note).not.toContain('phone')
  })

  it('ignores text with no business in it', () => {
    expect(parseMassUpload('Buy one get one free this weekend only!')).toHaveLength(0)
  })

  it('dedupes a repeated paste', () => {
    const block = 'Same Shop\nPhone 0771 111 222\nCategory: Baker'
    expect(parseMassUpload(`${block}\n---\n${block}`)).toHaveLength(1)
  })
})

describe('parseMassUpload — email', () => {
  it('reads a labelled email without touching the bio', () => {
    const entries = parseMassUpload(`
Harare Solar Solutions
Phone: 0771 234 567
Email: sales@haresolar.co.zw
Category: Electrician
City: Harare
`)
    expect(entries).toHaveLength(1)
    expect(entries[0].email).toBe('sales@haresolar.co.zw')
    expect(entries[0].bio).not.toContain('sales@haresolar.co.zw')
  })

  it('lifts an email out of an unlabelled bio line', () => {
    const entries = parseMassUpload(`
Mai Chido Cakes
Phone 0772 555 111
Baker
Order on mai@chido.co.zw or call us.
`)
    expect(entries).toHaveLength(1)
    expect(entries[0].email).toBe('mai@chido.co.zw')
    expect(entries[0].bio).not.toContain('mai@chido.co.zw')
  })

  it('keeps each block’s email with its own entry', () => {
    const entries = parseMassUpload(`
First Shop
Phone: 0771 111 222
Email: first@shop.co.zw
---
Second Shop
Phone: 0771 333 444
`)
    expect(entries).toHaveLength(2)
    expect(entries[0].email).toBe('first@shop.co.zw')
    expect(entries[1].email).toBe('')
  })

  it('ignores text that merely says email', () => {
    const entries = parseMassUpload('Email us for prices\nPhone: 0771 123 456\nBaker\nHarare')
    expect(entries).toHaveLength(1)
    expect(entries[0].email).toBe('')
  })
})

describe('matchCategory', () => {
  it('maps trade words onto directory categories', () => {
    expect(matchCategory('plumbing', KNOWN)).toBe('Plumber')
    expect(matchCategory('hair salon', KNOWN)).toBe('Hair & Beauty')
    expect(matchCategory('electrician', KNOWN)).toBe('Electrician')
    expect(matchCategory('quantum widget sales', KNOWN)).toBeNull()
  })
})
