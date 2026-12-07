import { FarmerProfile } from "./api";
import { Lang, pickL10n } from "./i18n";

interface FarmReportInput {
  farmer: FarmerProfile | null;
  lang: Lang;
  analytics?: {
    hasData?: boolean;
    healthScore?: number | null;
    yieldIndex?: number | null;
    totalEvents?: number;
    recentEvents?: { eventType: string; summary: string; occurredAt: string }[];
  } | null;
  finance?: {
    hasData?: boolean;
    income?: number;
    expense?: number;
    profit?: number;
    costPerAcre?: number;
    byCategory?: Record<string, number>;
  } | null;
  irrigation?: {
    totalLitersApplied?: number;
    totalLitersSaved?: number;
    eventsCount?: number;
  } | null;
  diseases?: {
    crop: string;
    severity: string;
    confidence: number;
    diagnosis: { en: string; hi: string; mr: string };
    treatment: { en: string; hi: string; mr: string };
  }[];
  tasks?: { crop: string; status: string; dueDate?: string; title: { en: string; hi: string; mr: string } }[];
}

export function openPrintableFarmReport(data: FarmReportInput): void {
  if (typeof window === "undefined") return;
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    window.print();
    return;
  }
  const f = data.farmer;
  const rows = (data.diseases || [])
    .slice(0, 8)
    .map(
      (d) =>
        `<tr><td>${esc(d.crop)}</td><td>${esc(pickL10n(d.diagnosis, data.lang))}</td><td>${esc(
          d.severity
        )} (${Math.round(d.confidence * 100)}%)</td><td>${esc(pickL10n(d.treatment, data.lang))}</td></tr>`
    )
    .join("");
  const taskRows = (data.tasks || [])
    .slice(0, 8)
    .map(
      (t) =>
        `<tr><td>${esc(t.dueDate || "-")}</td><td>${esc(t.crop)}</td><td>${esc(
          pickL10n(t.title, data.lang)
        )}</td><td>${esc(t.status)}</td></tr>`
    )
    .join("");

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>ShetiSutra Farm Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #152214; }
    h1 { color: #1b5e20; margin: 0 0 4px; }
    h2 { color: #1b5e20; font-size: 15px; border-bottom: 1px solid #d1fae5; padding-bottom: 4px; margin-top: 22px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0; }
    .box { border: 1px solid #d1fae5; background: #f4f8f2; border-radius: 10px; padding: 10px; }
    .box .lbl { font-size: 11px; color: #475569; }
    .box .val { font-size: 18px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 9px; text-align: left; }
    th { background: #ecfdf5; color: #14532d; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <button onclick="window.print()" style="float:right;padding:8px 14px;background:#1b5e20;color:#fff;border:0;border-radius:8px;cursor:pointer;">Save / Print PDF</button>
  <h1>ShetiSutra — Farm Intelligence Report</h1>
  <div class="meta">
    Farmer: <strong>${esc(f?.name || "Farmer")}</strong> |
    Location: ${esc([f?.village, f?.district, f?.state].filter(Boolean).join(", ") || "-")} |
    Area: ${f?.farmAreaAcres ?? "-"} acres |
    Crop: ${esc(f?.primaryCrop || "-")} (${esc(f?.soilType || "loam")} soil, ${esc(f?.irrigationMethod || "drip")})<br/>
    Generated: ${new Date().toLocaleString()}
  </div>

  <h2>Farm Health, Water & Financial Summary</h2>
  <div class="grid">
    <div class="box"><div class="lbl">Crop Health Score</div><div class="val">${
      data.analytics?.hasData && data.analytics.healthScore != null ? `${data.analytics.healthScore}/100` : "No scans yet"
    }</div></div>
    <div class="box"><div class="lbl">Total Expenses</div><div class="val">₹${
      data.finance?.hasData ? (data.finance.expense ?? 0).toLocaleString() : "0"
    }</div></div>
    <div class="box"><div class="lbl">Net Profit / Loss</div><div class="val">₹${
      data.finance?.hasData ? (data.finance.profit ?? 0).toLocaleString() : "0"
    }</div></div>
    <div class="box"><div class="lbl">Water Saved</div><div class="val">${
      (data.irrigation?.totalLitersSaved ?? 0).toLocaleString()
    } L</div></div>
  </div>

  <h2>Disease Screening History</h2>
  <table>
    <thead><tr><th>Crop</th><th>Diagnosis</th><th>Severity</th><th>Recommended Treatment</th></tr></thead>
    <tbody>${rows || "<tr><td colspan='4'>No disease scans recorded.</td></tr>"}</tbody>
  </table>

  <h2>Farm Activity Schedule</h2>
  <table>
    <thead><tr><th>Due Date</th><th>Crop</th><th>Task</th><th>Status</th></tr></thead>
    <tbody>${taskRows || "<tr><td colspan='4'>No farm tasks recorded.</td></tr>"}</tbody>
  </table>
</body>
</html>`);
  win.document.close();
}

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
