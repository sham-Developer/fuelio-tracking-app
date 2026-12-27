import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { captureRef } from "react-native-view-shot";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getOdometerOcrProvider, type OdometerCandidate } from "@/services/ocr";
import { useTheme } from "@/theme";

export default function ScanOdometerScreen() {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const stampRef = useRef<any>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [candidates, setCandidates] = useState<OdometerCandidate[]>([]);
  const [selectedReading, setSelectedReading] = useState("");
  const [ocrMessage, setOcrMessage] = useState<string | null>(null);
  const [hasCaptured, setHasCaptured] = useState(false);
  const [stampUri, setStampUri] = useState<string | null>(null);
  const [stampText, setStampText] = useState("");

  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background, padding: 24 }]}>
        <Ionicons name="camera-outline" size={48} color={colors.primary} />
        <Text style={[styles.permTitle, { color: colors.text }]}>Camera Permission Needed</Text>
        <Text style={[styles.permSub, { color: colors.textSecondary }]}>
          Fuelio processes odometer photos locally on your device. No images are uploaded to any
          server.
        </Text>
        <Pressable
          onPress={requestPermission}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={{ color: colors.primaryText, fontWeight: "700" }}>Grant Permission</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.textSecondary }}>Enter manually instead</Text>
        </Pressable>
      </View>
    );
  }

  const processImageUri = async (imageUri: string) => {
    const provider = getOdometerOcrProvider();
    const result = await provider.recognizeFromImageUri(imageUri);
    setHasCaptured(true);
    setCandidates(result.candidates);

    if (result.candidates.length > 0) {
      setSelectedReading(String(result.candidates[0].value));
    }
    if (result.error) {
      setOcrMessage(result.error);
    }
  };

  const handlePickFromGallery = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setOcrMessage(null);
    setCandidates([]);

    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        setOcrMessage("Gallery permission is required to choose an odometer photo.");
        setIsProcessing(false);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets?.[0]?.uri) {
        setIsProcessing(false);
        return;
      }

      await processImageUri(result.assets[0].uri);
    } catch {
      setHasCaptured(true);
      setOcrMessage("Could not read the selected image. Please try another or enter manually.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current || isProcessing) return;
    setIsProcessing(true);
    setOcrMessage(null);
    setCandidates([]);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        skipProcessing: false,
      });

      if (!photo?.uri) {
        setOcrMessage("Could not capture image. Please try again.");
        setIsProcessing(false);
        return;
      }

      if (Platform.OS !== "web") {
        try {
          const { status } = await MediaLibrary.requestPermissionsAsync();
          if (status === "granted") {
            const now = new Date();
            setStampText(now.toLocaleString());
            setStampUri(photo.uri);
            await new Promise((r) => setTimeout(r, 150));
            if (stampRef.current) {
              const stampedUri = await captureRef(stampRef, {
                format: "jpg",
                quality: 0.9,
              });
              const asset = await MediaLibrary.createAssetAsync(stampedUri);
              const album = await MediaLibrary.getAlbumAsync("Fuelio");
              if (album) {
                await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
              } else {
                await MediaLibrary.createAlbumAsync("Fuelio", asset, false);
              }
            }
          }
        } catch {
          // Non-fatal: still proceed with OCR even if saving to gallery fails
        } finally {
          setStampUri(null);
        }
      }

      await processImageUri(photo.uri);
    } catch {
      setHasCaptured(true);
      setOcrMessage("OCR failed on this photo. You can retake or type the reading manually.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirm = () => {
    const cleaned = selectedReading.trim();
    if (!cleaned || Number.isNaN(Number(cleaned)) || Number(cleaned) < 0) {
      setOcrMessage("Please enter a valid numeric odometer reading before confirming.");
      return;
    }
    router.replace({
      pathname: "/add-entry",
      params: { scannedOdometer: cleaned, ocrUsed: candidates.length > 0 ? "true" : "false" },
    });
  };

  if (hasCaptured) {
    return (
      <ScrollView
        style={[styles.root, { backgroundColor: colors.background }]}
        contentContainerStyle={{ padding: 20, paddingTop: 56 }}
      >
        <Text style={[styles.reviewTitle, { color: colors.text }]}>Verify Odometer Reading</Text>
        <Text style={[styles.permSub, { color: colors.textSecondary, textAlign: "left" }]}>
          Confirm or edit the extracted reading before saving it to your fuel entry.
        </Text>

        {ocrMessage ? (
          <View style={[styles.msgBox, { borderColor: colors.warning }]}>
            <Text style={{ color: colors.text, fontSize: 13 }}>{ocrMessage}</Text>
          </View>
        ) : null}

        {candidates.length > 0 ? (
          <>
            <Text style={[styles.subLabel, { color: colors.textSecondary }]}>
              Detected Candidates (tap to select)
            </Text>
            <View style={styles.candidates}>
              {candidates.map((c) => {
                const active = selectedReading === String(c.value);
                return (
                  <Pressable
                    key={`${c.value}-${c.rawText}`}
                    onPress={() => setSelectedReading(String(c.value))}
                    style={[
                      styles.candidateChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? colors.primaryText : colors.text,
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      {c.value}
                    </Text>
                    <Text
                      style={{
                        color: active ? colors.primaryText : colors.textSecondary,
                        fontSize: 10,
                      }}
                    >
                      {c.confidence}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <Text style={[styles.subLabel, { color: colors.textSecondary, marginTop: 18 }]}>
          Confirmed Reading (km)
        </Text>
        <TextInput
          value={selectedReading}
          onChangeText={setSelectedReading}
          keyboardType="numeric"
          placeholder="Type odometer reading"
          placeholderTextColor={colors.textSecondary}
          style={[
            styles.input,
            { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
          ]}
        />

        <Pressable
          onPress={handleConfirm}
          style={[styles.primaryBtn, { backgroundColor: colors.primary, marginTop: 16 }]}
        >
          <Text style={{ color: colors.primaryText, fontWeight: "700", fontSize: 16 }}>
            Use This Reading
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setHasCaptured(false);
            setCandidates([]);
            setOcrMessage(null);
          }}
          style={[styles.secondaryBtn, { borderColor: colors.border }]}
        >
          <Text style={{ color: colors.text, fontWeight: "600" }}>Retake Photo</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <View style={styles.cameraRoot}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
      <View style={styles.overlay}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>

        <View style={styles.guideBox}>
          <Text style={styles.guideText}>Align the odometer digits inside this frame</Text>
        </View>

        <View style={styles.captureArea}>
          <View style={styles.captureControls}>
            <Pressable
              onPress={handlePickFromGallery}
              disabled={isProcessing}
              style={styles.galleryBtn}
            >
              <Ionicons name="images-outline" size={22} color="#FFFFFF" />
              <Text style={styles.galleryText}>Gallery</Text>
            </Pressable>

            <Pressable
              onPress={handleCapture}
              disabled={isProcessing}
              style={styles.shutterOuter}
            >
              {isProcessing ? (
                <ActivityIndicator color="#173D37" />
              ) : (
                <View style={styles.shutterInner} />
              )}
            </Pressable>

            <View style={{ width: 64 }} />
          </View>
          <Text style={styles.hintText}>
            {isProcessing ? "Reading odometer locally..." : "Tap to capture or choose from gallery"}
          </Text>
        </View>
      </View>
      {stampUri && (
        <View
          ref={stampRef}
          collapsable={false}
          style={{
            position: "absolute",
            left: -9999,
            top: 0,
            width: 800,
            height: 600,
          }}
        >
          <Image
            source={{ uri: stampUri }}
            style={{ width: 800, height: 600 }}
            resizeMode="cover"
          />
          <View
            style={{
              position: "absolute",
              right: 16,
              bottom: 16,
              backgroundColor: "#FFFFFF",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
            }}
          >
            <Text style={{ color: "#000000", fontSize: 18, fontWeight: "700" }}>
              {stampText}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  permTitle: { fontSize: 20, fontWeight: "700", marginTop: 14 },
  permSub: { fontSize: 14, textAlign: "center", marginTop: 8, marginBottom: 20, lineHeight: 20 },
  primaryBtn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 24, alignItems: "center" },
  secondaryBtn: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 12,
  },
  reviewTitle: { fontSize: 24, fontWeight: "800" },
  msgBox: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 14 },
  subLabel: { fontSize: 12, fontWeight: "600", marginBottom: 8 },
  candidates: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  candidateChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: "700",
  },
  cameraRoot: { flex: 1, backgroundColor: "#000" },
  overlay: { flex: 1, justifyContent: "space-between", padding: 24, paddingTop: 48 },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  guideBox: {
    borderWidth: 2,
    borderColor: "#14B8A6",
    borderRadius: 14,
    height: 110,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 8,
  },
  guideText: { color: "#FFFFFF", fontSize: 12, fontWeight: "600" },
  captureArea: { alignItems: "center", gap: 10, paddingBottom: 16 },
  captureControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 12,
  },
  galleryBtn: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  galleryText: { color: "#FFFFFF", fontSize: 10, fontWeight: "600" },
  shutterOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#173D37",
  },
  hintText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
});

