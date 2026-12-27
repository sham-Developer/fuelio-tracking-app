import { Alert, Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

export async function exportRecordsAsPdf(
  title: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<void> {
  const tableRows = rows
    .map(
      (row) =>
        `<tr>${row
          .map((cell) => `<td>${String(cell ?? "").replace(/</g, "&lt;")}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; color: #111827; }
    h1 { font-size: 20px; margin-bottom: 4px; color: #133A31; }
    p { font-size: 12px; color: #6B7280; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #E5E7EB; padding: 8px 10px; text-align: left; }
    th { background-color: #F3F4F6; font-weight: 700; }
    tr:nth-child(even) { background-color: #FAFAFA; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <p>Generated on ${new Date().toLocaleString()}</p>
  <table>
    <thead>
      <tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr>
    </thead>
    <tbody>
      ${tableRows}
    </tbody>
  </table>
</body>
</html>`;

  if (Platform.OS === "web" && typeof window !== "undefined") {
    const win = window.open("", "_blank");
    if (!win) {
      window.alert("Please allow pop-ups to download the PDF.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
    }, 250);
    return;
  }

  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: title,
        UTI: "com.adobe.pdf",
      });
    } else {
      Alert.alert("PDF Saved", `Saved PDF to: ${uri}`);
    }
  } catch {
    Alert.alert("PDF Export Failed", "Could not generate PDF on this device.");
  }
}
