const BLOG_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
};

/**
 * Calendar day shared by the blog index and the article.
 * A date-only value is UTC midnight. Formatting in the visitor's timezone
 * shows the previous day after hydration. An invalid calendar day is returned unchanged.
 */
export function formatBlogDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return value;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", BLOG_DATE_FORMAT).format(utc);
}
