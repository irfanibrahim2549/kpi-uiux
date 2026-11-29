import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import type {
  KpiSettings,
  MonthlyAspectEvaluation,
  MonthlyKpiSummary,
  MonthlyWawasanLog,
  ProjectRelation,
  UserProfile,
} from "@/types/kpi";
import { DEFAULT_KPI_SETTINGS, PRIORITY_CONFIG } from "./kpiCalculator";
import { formatMonthLabel, getTodayIso } from "./dateUtils";

export interface ExportMonthlyExcelInput {
  month: string;
  user: Pick<UserProfile, "full_name" | "job_title" | "email">;
  summary: MonthlyKpiSummary;
  wawasanLogs: MonthlyWawasanLog[];
  aspectEval: MonthlyAspectEvaluation | null;
  projects: ProjectRelation[];
  settings?: KpiSettings;
}

const COLORS = {
  headerBg: "1E2138",
  headerFg: "FFFFFF",
  brandBg: "7E6BF2",
  subHeaderBg: "EEF0FA",
  zebraBg: "F8F9FD",
  border: "D8DCEE",
  passBg: "D1FAE5",
  passFg: "065F46",
  failBg: "FEE2E2",
  failFg: "991B1B",
};

function styleHeaderRow(row: ExcelJS.Row, colCount: number) {
  row.height = 26;
  for (let i = 1; i <= colCount; i++) {
    const cell = row.getCell(i);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.headerBg },
    };
    cell.font = { bold: true, color: { argb: COLORS.headerFg }, size: 10, name: "Calibri" };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: COLORS.border } },
      bottom: { style: "thin", color: { argb: COLORS.border } },
      left: { style: "thin", color: { argb: COLORS.border } },
      right: { style: "thin", color: { argb: COLORS.border } },
    };
  }
}

function addPassFailConditionalFormatting(
  ws: ExcelJS.Worksheet,
  ref: string
) {
  ws.addConditionalFormatting({
    ref,
    rules: [
      {
        type: "containsText",
        operator: "containsText",
        text: "PASS",
        priority: 1,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.passBg } },
          font: { bold: true, color: { argb: COLORS.passFg } },
        },
      },
      {
        type: "containsText",
        operator: "containsText",
        text: "FAIL",
        priority: 2,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.failBg } },
          font: { bold: true, color: { argb: COLORS.failFg } },
        },
      },
      {
        type: "containsText",
        operator: "containsText",
        text: "Memenuhi",
        priority: 3,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.passBg } },
          font: { bold: true, color: { argb: COLORS.passFg } },
        },
      },
      {
        type: "containsText",
        operator: "containsText",
        text: "Perlu",
        priority: 4,
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: COLORS.failBg } },
          font: { bold: true, color: { argb: COLORS.failFg } },
        },
      },
    ],
  });
}

/**
 * Generates KPiX v2 Dynamic 6-Sheet Excel Report (.xlsx)
 * 100% Formula Parity with PRD Section 5 + Audit Bug #4 Fix (SUMIFS Done="Yes" on Sheet 3)
 */
export async function exportMonthlyKpiExcel(
  input: ExportMonthlyExcelInput
): Promise<void> {
  const settings = input.settings ?? DEFAULT_KPI_SETTINGS;
  const wb = new ExcelJS.Workbook();
  wb.creator = "KPiX v2";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const tasks = input.summary.tasks;
  const taskStartRow = 2;
  const taskEndRow = Math.max(2, taskStartRow + tasks.length - 1);
  const taskSummaryRow = taskEndRow + 1;

  const wawasanStartRow = 2;
  const wawasanEndRow = Math.max(2, wawasanStartRow + input.wawasanLogs.length - 1);
  const wawasanTotalRow = wawasanEndRow + 1;
  const wawasanScoreRow = wawasanEndRow + 2;

  const usabilitySummaryRow = taskEndRow + 1;

  // =========================================================================
  // SHEET 1: Ringkasan KPI Overall
  // =========================================================================
  const ws1 = wb.addWorksheet("Ringkasan KPI Overall", {
    views: [{ state: "frozen", ySplit: 9 }],
  });
  ws1.columns = [
    { width: 6 },
    { width: 34 },
    { width: 14 },
    { width: 12 },
    { width: 14 },
    { width: 16 },
    { width: 22 },
    { width: 26 },
    { width: 26 },
  ];

  ws1.mergeCells("A1:I1");
  const titleCell = ws1.getCell("A1");
  titleCell.value = `LAPORAN KPI BULANAN UI/UX DESIGNER — ${formatMonthLabel(input.month).toUpperCase()}`;
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.brandBg } };
  titleCell.font = { bold: true, size: 13, color: { argb: "FFFFFF" }, name: "Calibri" };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws1.getRow(1).height = 32;

  ws1.getCell("A3").value = "Periode";
  ws1.getCell("B3").value = `${formatMonthLabel(input.month)} (${input.month})`;
  ws1.getCell("A4").value = "Nama Designer";
  ws1.getCell("B4").value = input.user.full_name || input.user.email;
  ws1.getCell("A5").value = "Jabatan";
  ws1.getCell("B5").value = input.user.job_title || "UI/UX Designer";
  ws1.getCell("A6").value = "Tanggal Ekspor";
  ws1.getCell("B6").value = getTodayIso();

  ws1.getCell("E3").value = "Target Minimal Overall";
  ws1.getCell("F3").value = settings.min_overall_score;
  ws1.getCell("F3").numFmt = "0.0";

  ws1.getCell("E4").value = "Skor Akhir Overall";
  ws1.getCell("F4").value = {
    formula: "ROUND(SUM(F10:F15),1)",
    result: input.summary.overall_score,
  };
  ws1.getCell("F4").font = { bold: true, size: 13 };
  ws1.getCell("F4").numFmt = "0.0";

  ws1.getCell("E5").value = "Status Kelulusan";
  ws1.getCell("F5").value = {
    formula: 'IF(F4>=F3,"PASS (Memenuhi Target)","FAIL (Perlu Evaluasi)")',
    result: input.summary.is_passed
      ? "PASS (Memenuhi Target)"
      : "FAIL (Perlu Evaluasi)",
  };

  ws1.getCell("E6").value = "Predikat Performa";
  ws1.getCell("F6").value = {
    formula:
      'IF(F4>=90,"Exceeds Target (Sangat Baik)",IF(F4>=F3,"Achieved (Memenuhi Target)",IF(F4>=65,"Under Target (Perlu Peningkatan)","Action Required (Perlu Perhatian Khusus)")))',
    result: input.summary.performance_grade,
  };

  const s1Header = ws1.getRow(9);
  s1Header.values = [
    "No",
    "Aspek KPI",
    "Target Min",
    "Bobot (%)",
    "Nilai Aktual",
    "Kontribusi",
    "Status Evaluasi",
    "Penyebab (Jika < Target)",
    "Pencegahan / Action Plan",
  ];
  styleHeaderRow(s1Header, 9);

  const s1Rows: {
    no: number;
    label: string;
    min: number;
    weight: number;
    formula: string;
    score: number;
    contrib: number;
    passed: boolean;
  }[] = [
    {
      no: 1,
      label: "Task Performance & Design Quality",
      min: settings.min_task_score,
      weight: settings.task_weight,
      formula: `'Detail Tasks'!T${taskSummaryRow}`,
      score: input.summary.task_score,
      contrib: input.summary.aspects[0].contribution,
      passed: input.summary.aspects[0].passed,
    },
    {
      no: 2,
      label: "Kelengkapan Design System",
      min: settings.min_design_system_score,
      weight: settings.design_system_weight,
      formula: `'Aspek Non-Task'!C4`,
      score: input.summary.design_system_score,
      contrib: input.summary.aspects[1].contribution,
      passed: input.summary.aspects[1].passed,
    },
    {
      no: 3,
      label: "Usability & Validasi Bisnis",
      min: settings.min_usability_score,
      weight: settings.usability_weight,
      formula: `'Usability Testing'!G${usabilitySummaryRow}`,
      score: input.summary.usability_score,
      contrib: input.summary.aspects[2].contribution,
      passed: input.summary.aspects[2].passed,
    },
    {
      no: 4,
      label: "Ketaatan SOP & Handoff",
      min: settings.min_sop_score,
      weight: settings.sop_weight,
      formula: `'Aspek Non-Task'!C6`,
      score: input.summary.sop_score,
      contrib: input.summary.aspects[3].contribution,
      passed: input.summary.aspects[3].passed,
    },
    {
      no: 5,
      label: "Peningkatan Wawasan & Learning",
      min: settings.min_wawasan_score,
      weight: settings.wawasan_weight,
      formula: `'Peningkatan Wawasan'!G${wawasanScoreRow}`,
      score: input.summary.wawasan_score,
      contrib: input.summary.aspects[4].contribution,
      passed: input.summary.aspects[4].passed,
    },
    {
      no: 6,
      label: "Absensi & Kehadiran",
      min: settings.min_absensi_score,
      weight: settings.absensi_weight,
      formula: `'Aspek Non-Task'!C5`,
      score: input.summary.absensi_score,
      contrib: input.summary.aspects[5].contribution,
      passed: input.summary.aspects[5].passed,
    },
  ];

  s1Rows.forEach((item, idx) => {
    const rNum = 10 + idx;
    const row = ws1.getRow(rNum);
    row.height = 24;
    row.values = [
      item.no,
      item.label,
      item.min,
      item.weight,
      { formula: item.formula, result: item.score },
      { formula: `ROUND(D${rNum}*E${rNum}/100,1)`, result: item.contrib },
      {
        formula: `IF(E${rNum}>=C${rNum},"PASS (Memenuhi Target)","FAIL (Di Bawah Target)")`,
        result: item.passed ? "PASS (Memenuhi Target)" : "FAIL (Di Bawah Target)",
      },
      "",
      "",
    ];
    row.getCell(3).numFmt = "0.0";
    row.getCell(4).numFmt = "0";
    row.getCell(5).numFmt = "0.0";
    row.getCell(6).numFmt = "0.0";
  });

  const totRow = ws1.getRow(16);
  totRow.height = 26;
  totRow.font = { bold: true };
  totRow.values = [
    "",
    "TOTAL OVERALL KPI",
    settings.min_overall_score,
    { formula: "SUM(D10:D15)", result: 100 },
    "",
    { formula: "ROUND(SUM(F10:F15),1)", result: input.summary.overall_score },
    { formula: "F5", result: input.summary.is_passed ? "PASS (Memenuhi Target)" : "FAIL (Perlu Evaluasi)" },
    "",
    "",
  ];
  addPassFailConditionalFormatting(ws1, "F5:F5");
  addPassFailConditionalFormatting(ws1, "G10:G16");

  // =========================================================================
  // SHEET 2: Detail Tasks (Columns A-W core + Column X multi-link extension)
  // =========================================================================
  const ws2 = wb.addWorksheet("Detail Tasks", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const ws2Headers = [
    "No",
    "Relasi Project",
    "Judul Task",
    "Tipe Project",
    "Prioritas",
    "Start Date",
    "End Date",
    "Completed Date",
    "Done?",
    "Hari Terlambat",
    "Penalti/Hari (%)",
    "Total Penalti (%)",
    "Prototype?",
    "BizVal?",
    "UT?",
    "NegCase?",
    "Skor Kualitas",
    "Skor Task",
    "Bobot P1-P5",
    "Weighted Score",
    "PIC Validasi",
    "Link File Desain (Wajib)",
    "Link Prototype (Opsional)",
    "Tautan Pendukung Lainnya",
  ];
  ws2.columns = [
    { width: 5 }, { width: 20 }, { width: 32 }, { width: 14 }, { width: 10 },
    { width: 13 }, { width: 13 }, { width: 14 }, { width: 8 }, { width: 13 },
    { width: 14 }, { width: 14 }, { width: 11 }, { width: 10 }, { width: 8 },
    { width: 10 }, { width: 13 }, { width: 12 }, { width: 11 }, { width: 14 },
    { width: 18 }, { width: 34 }, { width: 34 }, { width: 36 },
  ];
  const s2Header = ws2.getRow(1);
  s2Header.values = ws2Headers;
  styleHeaderRow(s2Header, 24);

  if (tasks.length === 0) {
    ws2.getRow(2).values = [1, "-", "Belum ada task pada periode ini", "UI Design", "P3", "", "", "", "No", 0, 5, 0, "No", "No", "No", "No", 0, 0, 0, 0, "-", "", "", ""];
  } else {
    tasks.forEach((t, idx) => {
      const r = taskStartRow + idx;
      const designLinks = t.task_links
        .filter((l) => l.type === "design")
        .map((l) => l.url);
      if (designLinks.length === 0 && t.design_url) designLinks.push(t.design_url);

      const protoLinks = t.task_links
        .filter((l) => l.type === "prototype")
        .map((l) => l.url);
      if (protoLinks.length === 0 && t.prototype_url) protoLinks.push(t.prototype_url);

      const extraLinks = t.task_links
        .filter((l) => l.type !== "design" && l.type !== "prototype")
        .map((l) => `${l.label || l.type}: ${l.url}`);

      const qualityFormula = `IF(D${r}="UX Research",IF(M${r}="Yes",${settings.ux_proto_weight},0)+IF(N${r}="Yes",${settings.ux_bizval_weight},0)+IF(O${r}="Yes",${settings.ux_ut_weight},0)+IF(P${r}="Yes",${settings.ux_negcase_weight},0),IF(M${r}="Yes",${settings.ui_proto_weight},0)+IF(N${r}="Yes",${settings.ui_bizval_weight},0)+IF(O${r}="Yes",${settings.ui_ut_weight},0)+IF(P${r}="Yes",${settings.ui_negcase_weight},0))`;

      const row = ws2.getRow(r);
      row.values = [
        idx + 1,
        t.project_relation,
        t.title,
        t.project_type,
        t.priority,
        t.start_date,
        t.end_date,
        t.completed_date || "",
        t.is_done ? "Yes" : "No",
        {
          formula: `IF(AND(I${r}="Yes",H${r}<>""),MAX(0,DATEVALUE(H${r})-DATEVALUE(G${r})),MAX(0,TODAY()-DATEVALUE(G${r})))`,
          result: t.delay_days,
        },
        {
          formula: `IF(E${r}="P1",10,IF(E${r}="P2",7.5,IF(E${r}="P3",5,IF(E${r}="P4",3,1.5))))`,
          result: t.penalty_rate,
        },
        { formula: `MIN(100,J${r}*K${r})`, result: t.delay_penalty_total },
        t.has_prototype_link ? "Yes" : "No",
        t.business_validation ? "Yes" : "No",
        t.usability_testing ? "Yes" : "No",
        t.negative_case ? "Yes" : "No",
        { formula: qualityFormula, result: t.quality_score },
        {
          formula: `IF(I${r}="Yes",ROUND(MAX(0,Q${r}*(1-L${r}/100)),1),0)`,
          result: t.final_score,
        },
        {
          formula: `IF(E${r}="P1",5,IF(E${r}="P2",4,IF(E${r}="P3",3,IF(E${r}="P4",2,1))))`,
          result: t.priority_multiplier,
        },
        { formula: `ROUND(R${r}*S${r},1)`, result: t.weighted_score },
        t.pic_validation || "-",
        designLinks.join("\n"),
        protoLinks.join("\n"),
        extraLinks.join("\n"),
      ];
      row.getCell(17).numFmt = "0.0";
      row.getCell(18).numFmt = "0.0";
      row.getCell(20).numFmt = "0.0";
    });
  }

  const s2SumRow = ws2.getRow(taskSummaryRow);
  s2SumRow.font = { bold: true };
  s2SumRow.values = [
    "",
    "TOTAL & RATA-RATA TERTIMBANG",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    { formula: `SUM(S${taskStartRow}:S${taskEndRow})`, result: tasks.reduce((s, t) => s + t.priority_multiplier, 0) },
    {
      formula: `IF(SUM(S${taskStartRow}:S${taskEndRow})>0,ROUND(SUM(T${taskStartRow}:T${taskEndRow})/SUM(S${taskStartRow}:S${taskEndRow}),1),0)`,
      result: input.summary.task_score,
    },
  ];
  s2SumRow.getCell(20).numFmt = "0.0";

  // =========================================================================
  // SHEET 3: Usability Testing (A-J, SUMIFS Done="Yes" — Audit Bug #4 Fixed!)
  // =========================================================================
  const ws3 = wb.addWorksheet("Usability Testing", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  ws3.columns = [
    { width: 5 }, { width: 32 }, { width: 20 }, { width: 14 }, { width: 18 },
    { width: 16 }, { width: 15 }, { width: 20 }, { width: 14 }, { width: 34 },
  ];
  const s3Header = ws3.getRow(1);
  s3Header.values = [
    "No",
    "Nama Task",
    "Relasi Project",
    "Tipe Project",
    "Validasi Bisnis (95%)",
    "User Testing (5%)",
    "Skor Usability",
    "Nama PIC Validasi",
    "Status Selesai",
    "Hyperlink Desain / Prototype",
  ];
  styleHeaderRow(s3Header, 10);

  if (tasks.length === 0) {
    ws3.getRow(2).values = [1, "-", "-", "-", "No", "No", 0, "-", "No", ""];
  } else {
    tasks.forEach((t, idx) => {
      const r = taskStartRow + idx;
      const row = ws3.getRow(r);
      row.values = [
        idx + 1,
        t.title,
        t.project_relation,
        t.project_type,
        t.business_validation ? "Yes" : "No",
        t.usability_testing ? "Yes" : "No",
        {
          formula: `IF(I${r}="Yes",IF(E${r}="Yes",95,0)+IF(F${r}="Yes",5,0),0)`,
          result: t.is_done ? t.usability_task_score : 0,
        },
        t.pic_validation || "-",
        t.is_done ? "Yes" : "No",
        t.prototype_url || t.design_url || "",
      ];
      row.getCell(7).numFmt = "0.0";
    });
  }

  const s3Sum = ws3.getRow(usabilitySummaryRow);
  s3Sum.font = { bold: true };
  const doneMultFormula = `SUMIFS('Detail Tasks'!S${taskStartRow}:S${taskEndRow},'Detail Tasks'!I${taskStartRow}:I${taskEndRow},"Yes")`;
  s3Sum.values = [
    "",
    "RATA-RATA TERTIMBANG USABILITY (HANYA TASK DONE)",
    "",
    "",
    "",
    "",
    {
      formula: `IF(${doneMultFormula}>0,ROUND(SUMPRODUCT(G${taskStartRow}:G${taskEndRow},'Detail Tasks'!S${taskStartRow}:S${taskEndRow})/${doneMultFormula},1),0)`,
      result: input.summary.usability_score,
    },
  ];
  s3Sum.getCell(7).numFmt = "0.0";

  // =========================================================================
  // SHEET 4: Peningkatan Wawasan (A-G)
  // =========================================================================
  const ws4 = wb.addWorksheet("Peningkatan Wawasan", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  ws4.columns = [
    { width: 5 }, { width: 14 }, { width: 20 }, { width: 32 },
    { width: 42 }, { width: 32 }, { width: 14 },
  ];
  const s4Header = ws4.getRow(1);
  s4Header.values = [
    "No",
    "Tanggal",
    "Kategori",
    "Topik / Judul",
    "Key Takeaways",
    "Tautan Bukti",
    "Poin Diperoleh",
  ];
  styleHeaderRow(s4Header, 7);

  if (input.wawasanLogs.length === 0) {
    ws4.getRow(2).values = [1, "-", "-", "Belum ada log wawasan", "-", "", 0];
  } else {
    input.wawasanLogs.forEach((log, idx) => {
      ws4.getRow(wawasanStartRow + idx).values = [
        idx + 1,
        log.activity_date,
        log.category,
        log.title,
        log.key_takeaways,
        log.proof_url || "",
        log.points,
      ];
    });
  }

  ws4.getRow(wawasanTotalRow).font = { bold: true };
  ws4.getRow(wawasanTotalRow).values = [
    "",
    "",
    "",
    "TOTAL AKUMULASI POIN",
    "",
    "",
    {
      formula: `SUM(G${wawasanStartRow}:G${wawasanEndRow})`,
      result: input.summary.wawasan_total_points,
    },
  ];
  ws4.getRow(wawasanScoreRow).font = { bold: true };
  ws4.getRow(wawasanScoreRow).values = [
    "",
    "",
    "",
    "NILAI ASPEK WAWASAN (MAX 100)",
    "",
    "",
    {
      formula: `MIN(100,G${wawasanTotalRow})`,
      result: input.summary.wawasan_score,
    },
  ];
  ws4.getRow(wawasanScoreRow).getCell(7).numFmt = "0.0";

  // =========================================================================
  // SHEET 5: Aspek Non-Task (Table 1 rows 4-6 + Table 2 DS Links from row 8)
  // =========================================================================
  const ws5 = wb.addWorksheet("Aspek Non-Task");
  ws5.columns = [
    { width: 6 }, { width: 30 }, { width: 14 }, { width: 14 }, { width: 22 }, { width: 44 },
  ];
  ws5.getCell("A1").value = "EVALUASI ASPEK NON-TASK BULANAN";
  ws5.getCell("A1").font = { bold: true, size: 12 };

  const s5Header = ws5.getRow(3);
  s5Header.values = ["No", "Aspek Non-Task", "Skor (0-100)", "Target Min", "Status", "Catatan Pembuktian"];
  styleHeaderRow(s5Header, 6);

  // Row 4: Design System (C4), Row 5: Absensi (C5), Row 6: SOP (C6) — exact Sheet 1 references!
  ws5.getRow(4).values = [
    1,
    "Kelengkapan Design System",
    input.summary.design_system_score,
    settings.min_design_system_score,
    { formula: 'IF(C4>=D4,"PASS","FAIL")', result: input.summary.design_system_score >= settings.min_design_system_score ? "PASS" : "FAIL" },
    input.aspectEval?.design_system_notes || "",
  ];
  ws5.getRow(5).values = [
    2,
    "Absensi & Kehadiran",
    input.summary.absensi_score,
    settings.min_absensi_score,
    { formula: 'IF(C5>=D5,"PASS","FAIL")', result: input.summary.absensi_score >= settings.min_absensi_score ? "PASS" : "FAIL" },
    input.aspectEval?.absensi_notes || "",
  ];
  ws5.getRow(6).values = [
    3,
    "Ketaatan SOP & Handoff",
    input.summary.sop_score,
    settings.min_sop_score,
    { formula: 'IF(C6>=D6,"PASS","FAIL")', result: input.summary.sop_score >= settings.min_sop_score ? "PASS" : "FAIL" },
    input.aspectEval?.sop_notes || "",
  ];
  addPassFailConditionalFormatting(ws5, "E4:E6");

  // Table 2: Design System Links per Relasi Project (Row 8+)
  ws5.getCell("A8").value = "DAFTAR TAUTAN DESIGN SYSTEM PER RELASI PROJECT";
  ws5.getCell("A8").font = { bold: true, size: 11 };
  const s5LinkHeader = ws5.getRow(9);
  s5LinkHeader.values = ["No", "Relasi Project", "Tautan Figma Design System"];
  styleHeaderRow(s5LinkHeader, 3);

  const dsLinksMap = input.aspectEval?.design_system_links ?? {};
  const projectNames = new Set<string>([
    ...input.projects.filter((p) => p.status === "active").map((p) => p.name),
    ...Object.keys(dsLinksMap),
  ]);
  let linkRowIdx = 10;
  let linkNo = 1;
  for (const name of projectNames) {
    const url = dsLinksMap[name] || "";
    const row = ws5.getRow(linkRowIdx++);
    row.getCell(1).value = linkNo++;
    row.getCell(2).value = name;
    if (url) {
      row.getCell(3).value = { text: url, hyperlink: url };
      row.getCell(3).font = { color: { argb: "4F46E5" }, underline: true };
    } else {
      row.getCell(3).value = "-";
    }
  }

  // =========================================================================
  // SHEET 6: Metodologi & Parameter (Dynamic Settings Reference)
  // =========================================================================
  const ws6 = wb.addWorksheet("Metodologi & Parameter");
  ws6.columns = [{ width: 16 }, { width: 28 }, { width: 16 }, { width: 18 }, { width: 22 }];

  ws6.getCell("A1").value = "TABEL 1: FAIR PRIORITY DELAY PENALTY ENGINE (P1–P5)";
  ws6.getCell("A1").font = { bold: true, size: 11 };
  const s6H1 = ws6.getRow(2);
  s6H1.values = ["Prioritas", "Label", "Multiplier", "Penalti / Hari", "Simulasi Delay 2 Hari"];
  styleHeaderRow(s6H1, 5);

  Object.values(PRIORITY_CONFIG).forEach((p, idx) => {
    ws6.getRow(3 + idx).values = [
      p.level,
      p.label,
      `${p.multiplier}x`,
      `-${p.penaltyRate.toFixed(1)}%`,
      `-${p.twoDayImpact.toFixed(1)}%`,
    ];
  });

  ws6.getCell("A10").value = "TABEL 2: RUBRIK CHECKLIST KUALITAS DESAIN AKTIF (100 POIN)";
  ws6.getCell("A10").font = { bold: true, size: 11 };
  const s6H2 = ws6.getRow(11);
  s6H2.values = ["Kriteria", "UI Design (pt)", "UX Research (pt)", "Catatan"];
  styleHeaderRow(s6H2, 4);

  ws6.getRow(12).values = ["Business Validation", settings.ui_bizval_weight, settings.ux_bizval_weight, "Kontribusi 95% ke Pilar Usability"];
  ws6.getRow(13).values = ["Negative Case Covered", settings.ui_negcase_weight, settings.ux_negcase_weight, "Error state, empty state, edge case"];
  ws6.getRow(14).values = ["Usability Testing (UT)", settings.ui_ut_weight, settings.ux_ut_weight, "Kontribusi 5% ke Pilar Usability"];
  ws6.getRow(15).values = ["Prototype Link (Figma)", settings.ui_proto_weight, settings.ux_proto_weight, "Terpenuhi jika >= 1 link prototype valid"];
  ws6.getRow(16).font = { bold: true };
  ws6.getRow(16).values = [
    "TOTAL",
    { formula: "SUM(B12:B15)", result: 100 },
    { formula: "SUM(C12:C15)", result: 100 },
    "Wajib tepat 100 poin",
  ];

  // Download .xlsx file in browser
  const buffer = await wb.xlsx.writeBuffer();
  const safeName = (input.user.full_name || "Designer")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_");
  const filename = `KPI_Report_${input.month}_${safeName}.xlsx`;
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  saveAs(blob, filename);
}
