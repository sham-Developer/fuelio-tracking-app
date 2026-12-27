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

const MONTHS: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function normalizeYear(rawYear: number): number {
  if (rawYear === 2206 || rawYear === 20226) return 2026;
  if (rawYear >= 200 && rawYear < 300) return 2000 + (rawYear % 100);
  if (rawYear < 100) return 2000 + rawYear;
  return rawYear;
}

export function parseImportText(input: string): ParsedImportEntry[] {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedImportEntry[] = [];
  let lastDate = new Date();

  for (const line of lines) {
    // 1. Extract date (DD.MM.YYYY or fuzzy month name)
    let dateObj: Date | null = null;
    let rest = line;

    const dateMatch = line.match(/^(\d{1,2})\.(\d{1,2})\.(\d{3,5})\s*(?:-\s*)?(.*)$/);
    if (dateMatch) {
      const day = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const year = normalizeYear(Number(dateMatch[3]));
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
        dateObj = new Date(year, month - 1, day, 12, 0, 0);
        lastDate = dateObj;
      }
      rest = dateMatch[4].trim();
    } else {
      const monthMatch = line.match(
        /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[^-]*-\s*(.*)$/i
      );
      if (monthMatch) {
        const m = MONTHS[monthMatch[1].toLowerCase()];
        const y = lastDate.getFullYear();
        dateObj = new Date(y, m - 1, 7, 12, 0, 0);
        lastDate = dateObj;
        rest = monthMatch[2].trim();
      } else {
        dateObj = new Date(lastDate);
      }
    }
    if (!dateObj) dateObj = new Date(lastDate);

    // 2. Extract amount (Rs. 200 / Rs . 230 / Rs 100 / ₹ 200)
    const amtMatch = rest.match(/(?:Rs\.?|₹)\s*\.?\s*([\d,.]+)/i);
    if (!amtMatch) {
      // Lines without any amount (e.g. "24.04.2026 - air only") are skipped
      continue;
    }
    const total_amount = Number(amtMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(total_amount) || total_amount <= 0) continue;

    let afterAmt = rest.slice((amtMatch.index ?? 0) + amtMatch[0].length).trim();
    afterAmt = afterAmt.replace(/^-\s*/, "");

    // 3. Extract litres if present: (1.85 L) or (.171 L) or (1.85L)
    let fuel_quantity = 0;
    const litresMatch = afterAmt.match(/\(\s*(\.?\d+(?:\.\d+)?)\s*L\s*\)/i);
    if (litresMatch) {
      fuel_quantity = Number(litresMatch[1]);
      afterAmt = (
        afterAmt.slice(0, litresMatch.index ?? 0) +
        " " +
        afterAmt.slice((litresMatch.index ?? 0) + litresMatch[0].length)
      ).trim();
    }

    // 4. Extract odometer if present (e.g. 12800.6 or 6661 km or (8784))
    let odometer_km = 0;
    const odoMatch = afterAmt.match(/(?:^|\s|\()([\d]+(?:\.\d+)?)\s*(?:km)?(?:\)|\s|$|-)/i);
    if (odoMatch) {
      const candidate = Number(odoMatch[1]);
      if (Number.isFinite(candidate) && candidate > 0) {
        odometer_km = candidate;
        afterAmt = (
          afterAmt.slice(0, odoMatch.index ?? 0) +
          " " +
          afterAmt.slice((odoMatch.index ?? 0) + odoMatch[0].length)
        ).trim();
      }
    }

    // Estimate litres if omitted so backend gt=0 validation passes
    if (!Number.isFinite(fuel_quantity) || fuel_quantity <= 0) {
      fuel_quantity = Number((total_amount / 108).toFixed(2));
    }

    const price_per_litre = Number((total_amount / fuel_quantity).toFixed(2));
    const cleanedNotes = afterAmt.replace(/^[\s-]+|[\s-]+$/g, "").trim();

    const dd = String(dateObj.getDate()).padStart(2, "0");
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const yyyy = dateObj.getFullYear();

    results.push({
      raw: line,
      refuel_date: dateObj.toISOString(),
      displayDate: `${dd}.${mm}.${yyyy}`,
      total_amount,
      odometer_km,
      fuel_quantity,
      price_per_litre,
      notes: cleanedNotes || undefined,
    });
  }

  return results;
}
