export interface OdometerCandidate {
  value: number;
  rawText: string;
  confidence: "high" | "medium" | "low";
}

export interface OcrResult {
  candidates: OdometerCandidate[];
  rawText: string;
  provider: "mlkit-android" | "apple-vision-ios" | "unavailable";
  error?: string;
}

export interface OdometerOcrProvider {
  recognizeFromImageUri(imageUri: string): Promise<OcrResult>;
}

