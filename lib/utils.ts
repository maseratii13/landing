import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parsePixelCode(raw: string): { id: string | null; events: string[] } {
  const idMatch = raw.match(/fbq\s*\(\s*['"]init['"]\s*,\s*['"]?(\d{10,20})['"]?/)
  const events: string[] = []
  const evRe = /fbq\s*\(\s*['"]track['"]\s*,\s*['"]([^'"]+)['"]/g
  let m: RegExpExecArray | null
  while ((m = evRe.exec(raw)) !== null) {
    if (!events.includes(m[1])) events.push(m[1])
  }
  return { id: idMatch ? idMatch[1] : null, events }
}
