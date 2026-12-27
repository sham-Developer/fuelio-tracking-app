export interface ParsedImportEntry {
  raw: string;
  refuel_date: string;
  displayDate: string;
  total_amount: number;
  odometer_km: number;
  fuel_quantity: number;
  price_per_litre: number;
  notes?: string;
}

const LINE_REGEX =
  /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*-\s*(?:Rs\.?|₹)?\s*([\d,.]+)\s*-\s*([\d,.]+)\s*\(\s*([\d,.]+)\s*L?\s*\)(?:\s*-\s*(.+))?$/i;

export function parseImportText(input: string): ParsedImportEntry[] {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedImportEntry[] = [];

  for (const line of lines) {
    const match = line.match(LINE_REGEX);
    if (!match) continue;

    const [, ddStr, mmStr, yyyyStr, amountStr, odoStr, litresStr, notesStr] = match;
    const day = Number(ddStr);
    const month = Number(mmStr);
    const year = Number(yyyyStr);
    const total_amount = Number(amountStr.replace(/,/g, ""));
    const odometer_km = Number(odoStr.replace(/,/g, ""));
    const fuel_quantity = Number(litresStr.replace(/,/g, ""));

    if (
      !Number.isFinite(day) ||
      !Number.isFinite(month) ||
      !Number.isFinite(year) ||
      !Number.isFinite(total_amount) ||
      !Number.isFinite(odometer_km) ||
      !Number.isFinite(fuel_quantity) ||
      fuel_quantity <= 0
    ) {
      continue;
    }

    const date = new Date(year, month - 1, day, 12, 0, 0);
    const price_per_litre = Number((total_amount / fuel_quantity).toFixed(2));
    const notes = notesStr?.trim() ? notesStr.trim() : undefined;

    results.push({
      raw: line,
      refuel_date: date.toISOString(),
      displayDate: `${ddStr.padStart(2, "0")}.${mmStr.padStart(2, "0")}.${yyyyStr}`,
      total_amount,
      odometer_km,
      fuel_quantity,
      price_per_litre,
      notes,
    });
  }

  return results;
}
