import type { CSSProperties } from 'react'

/**
 * Convert an inline CSS text string (as produced throughout the ported design
 * logic) into a React style object. Kept deliberately small: the design never
 * emits `;` inside a value or `:` inside a value, so a split on `;` then the
 * first `:` is sufficient and lossless.
 */
export function css(str: string | undefined | null): CSSProperties {
  const style: Record<string, string> = {}
  if (!str) return style as CSSProperties
  for (const rule of str.split(';')) {
    const i = rule.indexOf(':')
    if (i < 0) continue
    const prop = rule.slice(0, i).trim()
    const val = rule.slice(i + 1).trim()
    if (!prop) continue
    if (prop.startsWith('--')) {
      style[prop] = val
      continue
    }
    const camel = prop.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase())
    style[camel] = val
  }
  return style as CSSProperties
}
