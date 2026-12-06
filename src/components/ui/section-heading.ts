/**
 * Id of the heading `SectionHeader` renders for a section slug.
 * Jump links use the section id. `aria-labelledby` must use this id, not the slug.
 */
export function sectionHeadingId(id: string) {
  return `${id}-heading`;
}
