import type { CSSProperties } from 'react'

export type ResolvedTextStyle = {
  color?: string
  outline?: string
  fontSize?: string
  fontFamily?: string
  hidden?: boolean
}

/** True when the owner switched this text group off in the site editor. */
export function sectionTextHidden(
  styles: Partial<Record<string, ResolvedTextStyle>> | undefined,
  section: string,
): boolean {
  return styles?.[section]?.hidden === true
}

/** Inline style for the text of one editable section on the public site. */
export function sectionTextStyle(
  styles: Partial<Record<string, ResolvedTextStyle>> | undefined,
  section: string,
): CSSProperties | undefined {
  const style = styles?.[section]
  if (!style) return undefined
  const out: CSSProperties = {}
  if (style.color) out.color = style.color
  if (style.fontSize) out.fontSize = style.fontSize
  if (style.fontFamily) out.fontFamily = style.fontFamily
  if (style.outline) {
    out.WebkitTextStroke = `1.25px ${style.outline}`
    // Paint the stroke behind the fill so letters stay solid instead of
    // looking chewed up by a centred webkit stroke.
    out.paintOrder = 'stroke fill'
  }
  return Object.keys(out).length > 0 ? out : undefined
}
