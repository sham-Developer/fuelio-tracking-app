import { Platform } from "react-native";
import { extractOdometerCandidates } from "@/services/ocr/parser";
import type { OcrResult, OdometerOcrProvider } from "@/services/ocr/types";

/**
 * Android on-device OCR using Google ML Kit Text Recognition.
 * Runs locally without uploading images to the backend.
 */
const androidMlKitProvider: OdometerOcrProvider = {
  async recognizeFromImageUri(imageUri: string): Promise<OcrResult> {
    try {
      // Dynamic require keeps the module safe on unsupported platforms or web
      const TextRecognition = require("@react-native-ml-kit/text-recognition").default;
      const result = await TextRecognition.recognize(imageUri);
      const rawText = result?.text ?? "";
      const candidates = extractOdometerCandidates(rawText);

      return {
        candidates,
        rawText,
        provider: "mlkit-android",
        error:
          candidates.length === 0
            ? "No readable odometer numbers found. Try better lighting or enter manually."
            : undefined,
      };
    } catch (err: any) {
      const raw = String(err?.message || "");
      const isExpoGoUnlinked = raw.includes("doesn't seem to be linked");
      return {
        candidates: [],
        rawText: "",
        provider: "mlkit-android",
        error: isExpoGoUnlinked
          ? "Automatic odometer scanning needs the EAS preview APK (not supported inside Expo Go). Please type the reading manually below."
          : raw || "On-device OCR could not read this image. Please enter manually.",
      };
    }
  },
};

/**
 * Placeholder for future iOS Apple Vision integration.
 */
const iosVisionPlaceholderProvider: OdometerOcrProvider = {
  async recognizeFromImageUri(): Promise<OcrResult> {
    return {
      candidates: [],
      rawText: "",
      provider: "unavailable",
      error: "Apple Vision OCR for iOS will be integrated in a future release. Please enter manually.",
    };
  },
};

export function getOdometerOcrProvider(): OdometerOcrProvider {
  if (Platform.OS === "android") {
    return androidMlKitProvider;
  }
  return iosVisionPlaceholderProvider;
}

export type { OcrResult, OdometerCandidate, OdometerOcrProvider } from "@/services/ocr/types";

