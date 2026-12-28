/** Half-open UTF-16 offsets point into the original text, including CSV quoting. */
export interface CsvRecord {
  start: number;
  end: number;
  values: string[];
}

/**
 * Read comma-separated records without guessing headers or coercing values.
 * Empty physical lines are skipped. A quoted empty field is a record.
 * Bound input bytes before decoding. Column counts and header policy belong to callers.
 */
export function readCsvRecords(text: string, maxRecords = 10000, maxColumns = 128): CsvRecord[] {
  if (![maxRecords, maxColumns].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new RangeError("Invalid CSV bounds");
  }
  const records: CsvRecord[] = [];
  let i = text.startsWith("\uFEFF") ? 1 : 0;
  while (i < text.length) {
    if (text[i] === "\n" || text[i] === "\r") { i++; continue; }
    if (records.length >= maxRecords) throw new RangeError("Too many CSV records");
    const start = i;
    const values: string[] = [];
    for (;;) {
      if (values.length >= maxColumns) throw new RangeError("Too many CSV columns");
      const quoted = text[i] === '"';
      if (quoted) i++;
      const from = i;
      if (quoted) {
        for (;;) {
          i = text.indexOf('"', i);
          if (i < 0) throw new SyntaxError("Unclosed CSV field");
          if (text[i + 1] !== '"') break;
          i += 2;
        }
        values.push(text.slice(from, i).replace(/""/g, '"'));
        i++;
      } else {
        while (i < text.length && text[i] !== "," && text[i] !== "\r" && text[i] !== "\n") {
          if (text[i] === '"') throw new SyntaxError("Unexpected CSV quote");
          i++;
        }
        values.push(text.slice(from, i));
      }
      if (i === text.length || text[i] === "\r" || text[i] === "\n") break;
      if (text[i] !== ",") throw new SyntaxError("Expected a CSV delimiter");
      i++;
    }
    records.push({ start, end: i, values });
  }
  return records;
}
