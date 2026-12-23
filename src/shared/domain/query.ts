/** A query that ends in a year: «дюна 1984», «дюна (1984)». */
export interface YearQuery {
  /** The query without the year. */
  text: string;
  year: number;
}

const YEAR = /^(.*\S)\s+\(?(\d{4})\)?$/u;
/** The first film was shot in 1888. */
const FIRST = 1888;

/**
 * The year a query ends in, apart from its text; null without one. A year alone is a title
 * («1917»), as is a number no film could be of yet («Бегущий по лезвию 2049»). A title that
 * ends in a year of its own («Чудо-женщина 1984») reads as a year too: the search asks the
 * whole query again when the year finds nothing.
 */
export function splitYear(
  query: string,
  thisYear = new Date().getFullYear(),
): YearQuery | null {
  const found = YEAR.exec(query.trim());
  if (!found) return null;
  const year = Number(found[2]);
  if (year < FIRST || year > thisYear + 5) return null;
  return { text: found[1]!, year };
}
