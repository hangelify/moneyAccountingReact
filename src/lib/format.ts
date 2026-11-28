/** An amount in `currency`, with 2 decimals; never throws on odd codes. */
/** `+€20.00` / `-€10.00` / `€0.00`. */
export function formatSignedAmount(
  value: number,
  currency: string | null,
  lang: string
): string {
  return `${value > 0 ? '+' : ''}${formatAmount(value, currency, lang)}`;
}

export function formatAmount(
  value: number,
  currency: string | null,
  lang: string
): string {
  const plain = (): string =>
    new Intl.NumberFormat(lang, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  if (currency === null) return plain();
  try {
    return new Intl.NumberFormat(lang, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${plain()} ${currency}`;
  }
}

/** "December 1, 2026" for a `YYYY-MM-DD` date, independent of time zone. */
export function formatLongDate(isoDate: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
