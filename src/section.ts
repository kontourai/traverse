/** Exact, unambiguous ATX heading in prepared text. All spans refer to the
 * original UTF-16 string. Never extend evidence across another heading. */
export function uniqueSection(text: string, title: string) {
  const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const target = normalize(title);
  if (!target || /[\r\n]/.test(title)) return;
  let start = -1, end = text.length, depth = 0;
  for (const line of text.matchAll(/^[^\r\n]+/gm)) {
    const heading = /^ {0,3}(#{1,6})[ \t]+(.*)$/.exec(line[0]);
    if (heading && start >= 0 && end === text.length) end = line.index;
    if (normalize(heading?.[2] ?? line[0]) !== target) continue;
    // A duplicate plain label can mean the heading was split or lost.
    if (!heading || start >= 0) return;
    start = line.index;
    depth = heading[1].length;
  }
  if (start >= 0) return { start, end, depth, text: text.slice(start, end) };
}
