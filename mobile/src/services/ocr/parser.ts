import type { OdometerCandidate } from "@/services/ocr/types";

/**
 * Extracts and ranks possible odometer readings from raw OCR text.
 * Does NOT blindly assume the first detected number is the odometer reading.
 */
export function extractOdometerCandidates(rawText: string): OdometerCandidate[] {
  if (!rawText || !rawText.trim()) {
    return [];
  }

  // Match integers and decimal readings (e.g., 12345, 12,345, 045678, 12345.6)
  const regex = /\b\d{1,3}(?:,\d{3})+|\b\d{2,7}(?:\.\d)?\b/g;
  const matches = rawText.match(regex) ?? [];

  const seen = new Set<number>();
  const candidates: OdometerCandidate[] = [];

  for (const raw of matches) {
    let cleaned = raw.replace(/,/g, "");
    // On 6-digit odometers without a decimal point, the first 5 digits are whole and the 6th is tenths.
    if (/^\d{6}$/.test(cleaned)) {
      cleaned = `${cleaned.slice(0, 5)}.${cleaned.slice(5)}`;
    }
    const value = Number(cleaned);
    if (!Number.isFinite(value) || value <= 0) continue;
    if (seen.has(value)) continue;
    seen.add(value);

    const digitCount = cleaned.replace(/\..*$/, "").length;

    // Heuristic ranking:
    // - 4 to 6 integer digits are most commonly total odometer readings
    // - 2 to 3 or 7 digits are lower confidence (could be trip meter, speed, clock, or noisy read)
    let confidence: "high" | "medium" | "low" = "low";
    if (digitCount >= 4 && digitCount <= 6) {
      confidence = "high";
    } else if (digitCount === 3 || digitCount === 7) {
      confidence = "medium";
    }

    candidates.push({ value, rawText: raw, confidence });
  }

  const weight = { high: 3, medium: 2, low: 1 };
  return candidates
    .sort((a, b) => weight[b.confidence] - weight[a.confidence] || b.value - a.value)
    .slice(0, 6);
}

