import { describe, expect, it } from 'vitest'
import { internalShortUrl, normalizeShortUrl, suggestShortNames } from '../lib/short-links'
import { businessLinks } from '../lib/business-links'

describe('normalizeShortUrl', () => {
  it('accepts bare and full short links', () => {
    expect(normalizeShortUrl('bit.ly/3abcXYZ')).toBe('https://bit.ly/3abcXYZ')
    expect(normalizeShortUrl('https://is.gd/solar/')).toBe('https://is.gd/solar')
    expect(normalizeShortUrl('wa.directory/u/harare-solar')).toBe(
      'https://wa.directory/u/harare-solar'
    )
  })

  it('refuses words, bare domains and unsafe schemes', () => {
    expect(normalizeShortUrl('solar')).toBeNull()
    expect(normalizeShortUrl('https://bit.ly')).toBeNull()
    expect(normalizeShortUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeShortUrl('https://bit.ly/a b')).toBeNull()
    expect(normalizeShortUrl('')).toBeNull()
  })
})

describe('suggestShortNames', () => {
  it('derives copyable aliases from the listing', () => {
    const names = suggestShortNames({
      name: 'Harare Solar Solutions',
      slug: 'harare-solar-solutions',
      city: 'Harare',
      username: 'haresolar',
    })
    expect(names[0]).toBe('harare-solar-solutions'.slice(0, 24).replace(/-+$/, ''))
    expect(names).toContain('haresolar')
    expect(names.some(name => name.includes('harare'))).toBe(true)
  })

  it('keeps suggestions short for long names', () => {
    const [name] = suggestShortNames({ name: 'The Very Long Borrowdale Plumbing Company Limited' })
    expect(name.length).toBeLessThanOrEqual(24)
    expect(name.startsWith('the-very-long')).toBe(true)
  })
})

describe('businessLinks', () => {
  it('prefers a stored short link for the profile', () => {
    const links = businessLinks({
      slug: 'harare-solar',
      username: 'haresolar',
      short_url: 'https://bit.ly/solar',
    })
    expect(links.profile).toBe('https://bit.ly/solar')
    expect(links.longProfile).toContain('/business/harare-solar')
    expect(links.website).toContain('/site/harare-solar')
  })

  it('falls back to the free /u/ shortcut, then the long profile', () => {
    expect(businessLinks({ slug: 'harare-solar', username: 'haresolar' }).profile).toBe(
      internalShortUrl({ username: 'haresolar' })
    )
    expect(businessLinks({ slug: 'harare-solar' }).profile).toContain('/business/harare-solar')
  })
})
