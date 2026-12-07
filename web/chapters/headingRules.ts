import rules from '../../shared/heading-rules.json'

/** Single source consumed by both JavaScript and Rust regex engines.
 * No lookarounds, backreferences, inline flags or engine-specific escapes.
 */
export const DEFAULT_CHAPTER_PATTERN = rules.chapter
export const DEFAULT_VOLUME_PATTERN = rules.volume
const chapterRule = new RegExp(DEFAULT_CHAPTER_PATTERN, 'u')
const volumeRule = new RegExp(DEFAULT_VOLUME_PATTERN, 'u')
export function defaultHeadingKind(text: string): 'chapter' | 'volume' | null {
  const line = text.trim()
  if (volumeRule.test(line)) return 'volume'
  return chapterRule.test(line) ? 'chapter' : null
}
