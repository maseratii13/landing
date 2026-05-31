import { describe, expect, it } from 'vitest'
import { cn, parsePixelCode } from './utils'

describe('cn', () => {
  it('merges conflicting tailwind classes', () => {
    expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4')
  })
})

describe('parsePixelCode', () => {
  it('extracts pixel id and unique track events', () => {
    const raw = `
      fbq('init', '1234567890123456');
      fbq('track', 'PageView');
      fbq('track', 'Lead');
      fbq('track', 'PageView');
    `
    expect(parsePixelCode(raw)).toEqual({
      id: '1234567890123456',
      events: ['PageView', 'Lead'],
    })
  })

  it('returns null id when init is missing', () => {
    expect(parsePixelCode("fbq('track', 'PageView')")).toEqual({
      id: null,
      events: ['PageView'],
    })
  })
})
