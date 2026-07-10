// [AUDIT-S4] Security hardening — CSS sanitization helper
// Wraps a CSS string with defense-in-depth: escapes any HTML-control chars
// that could break out of a <style> tag and execute script via `</style>` injection.
// Use for any dangerouslySetInnerHTML that injects developer-controlled CSS.
// See: audit-reports/sprint-4-report.md (H-3)
//
// Notes:
// - Input is expected to be a CSS string built by the developer from a closed
//   set of theme keys + color values. We additionally:
//     1. Block any closing </style> tag (CSS injection escape hatch)
//     2. Block any HTML-comment close --> (comment escape)
//     3. Block any raw < or > characters in case of accidental interpolation
// - For untrusted input use DOMPurify (kept out of deps due to its own CVE
//   chain at the time of audit). Add `dompurify` if/when this helper is used
//   for user-supplied CSS.
export function sanitizeCss(css: string): string {
  if (typeof css !== 'string') return '';
  // Order matters: strip </style...> FIRST so a payload like `</style><script>`
  // can't smuggle markup even if later passes miss it.
  return css
    .replace(/<\/\s*style[^>]*>/gi, '')
    .replace(/-->/g, '')
    // Strip any remaining raw '<' / '>' characters — CSS does not legitimately
    // need them and any occurrence indicates either a bug or an attempt to
    // escape the <style> context.
    .replace(/[<>]/g, '');
}