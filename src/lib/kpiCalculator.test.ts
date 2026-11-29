import { describe, expect, it } from "vitest";
import {
  calculateMonthlyKpiSummary,
  calculateMonthlyTaskPerformance,
  calculateTaskMetrics,
  calculateWawasanScore,
  DEFAULT_KPI_SETTINGS,
  getPerformanceGrade,
  round1,
  validateKpiSettings,
} from "./kpiCalculator";
import {
  calculateMonthlyCycle,
  detectLinkCategory,
  getSmartDefaultDateForMonth,
  isSafeHttpUrl,
} from "./dateUtils";
import type { MonthlyTask, MonthlyWawasanLog } from "@/types/kpi";

function makeTask(overrides: Partial<MonthlyTask> = {}): MonthlyTask {
  return {
    id: "t-1",
    user_id: "u-1",
    month: "2026-11",
    title: "Checkout Redesign",
    project_relation: "Checkout Core",
    project_type: "UI Design",
    priority: "P1",
    start_date: "2026-11-10",
    end_date: "2026-11-18",
    completed_date: "2026-11-18",
    design_url: "https://figma.com/design/abc",
    prototype_url: "https://figma.com/proto/abc",
    task_links: [
      { id: "l1", type: "design", label: "Figma", url: "https://figma.com/design/abc" },
      { id: "l2", type: "prototype", label: "Proto", url: "https://figma.com/proto/abc" },
    ],
    business_validation: true,
    usability_testing: true,
    negative_case: true,
    pic_validation: "Rina PM",
    is_done: true,
    notes: "",
    created_at: "2026-11-10T00:00:00Z",
    ...overrides,
  };
}

describe("kpiCalculator — 100% PRD Parity Suite", () => {
  it("rounds consistently to 1 decimal place", () => {
    expect(round1(88.44)).toBe(88.4);
    expect(round1(88.45)).toBe(88.5);
    expect(round1(99.96)).toBe(100);
  });

  it("applies Fair Priority Delay Engine (P1-P5) accurately", () => {
    // P1 delayed 2 days = -20% penalty => 100 * 0.8 = 80.0
    const p1Delayed = calculateTaskMetrics(
      makeTask({ priority: "P1", end_date: "2026-11-10", completed_date: "2026-11-12" })
    );
    expect(p1Delayed.delay_days).toBe(2);
    expect(p1Delayed.delay_penalty_total).toBe(20);
    expect(p1Delayed.final_score).toBe(80);
    expect(p1Delayed.weighted_score).toBe(400);

    // P2 delayed 2 days = -15% penalty => 100 * 0.85 = 85.0
    const p2Delayed = calculateTaskMetrics(
      makeTask({ priority: "P2", end_date: "2026-11-10", completed_date: "2026-11-12" })
    );
    expect(p2Delayed.delay_penalty_total).toBe(15);
    expect(p2Delayed.final_score).toBe(85);
    expect(p2Delayed.weighted_score).toBe(340);

    // P5 delayed 2 days = -3% penalty => 100 * 0.97 = 97.0
    const p5Delayed = calculateTaskMetrics(
      makeTask({ priority: "P5", end_date: "2026-11-10", completed_date: "2026-11-12" })
    );
    expect(p5Delayed.delay_penalty_total).toBe(3);
    expect(p5Delayed.final_score).toBe(97);
    expect(p5Delayed.weighted_score).toBe(97);

    // Penalty caps at 100% (never negative final_score)
    const severeDelay = calculateTaskMetrics(
      makeTask({ priority: "P1", end_date: "2026-11-01", completed_date: "2026-11-20" })
    );
    expect(severeDelay.delay_penalty_total).toBe(100);
    expect(severeDelay.final_score).toBe(0);
  });

  it("applies adaptive UI Design vs UX Research quality rubrics and multi-link prototype 1x rule", () => {
    const uiOnlyBiz = calculateTaskMetrics(
      makeTask({
        project_type: "UI Design",
        business_validation: true,
        negative_case: false,
        usability_testing: false,
        prototype_url: "",
        task_links: [
          { id: "1", type: "design", label: "Desktop", url: "https://figma.com/design/1" },
          { id: "2", type: "design", label: "Mobile", url: "https://figma.com/design/2" },
          { id: "3", type: "prd", label: "PRD", url: "https://notion.so/prd" },
        ],
      })
    );
    expect(uiOnlyBiz.has_prototype_link).toBe(false);
    expect(uiOnlyBiz.quality_score).toBe(47.5);

    const uxOnlyBizWithTwoProtos = calculateTaskMetrics(
      makeTask({
        project_type: "UX Research",
        business_validation: true,
        negative_case: false,
        usability_testing: false,
        prototype_url: "",
        task_links: [
          { id: "1", type: "design", label: "Board", url: "https://figma.com/design/1" },
          { id: "2", type: "prototype", label: "Proto A", url: "https://figma.com/proto/a" },
          { id: "3", type: "prototype", label: "Proto B", url: "https://figma.com/proto/b" },
        ],
      })
    );
    // Prototype bonus counts ONCE (+5), UX bizval = 57.5 => 62.5
    expect(uxOnlyBizWithTwoProtos.has_prototype_link).toBe(true);
    expect(uxOnlyBizWithTwoProtos.quality_score).toBe(62.5);
  });

  it("respects custom rubric settings (audit bug #3 fix)", () => {
    const customSettings = {
      ...DEFAULT_KPI_SETTINGS,
      ui_bizval_weight: 50,
      ui_negcase_weight: 30,
      ui_ut_weight: 10,
      ui_proto_weight: 10,
    };
    const res = calculateTaskMetrics(
      makeTask({
        business_validation: true,
        negative_case: false,
        usability_testing: false,
      }),
      customSettings
    );
    expect(res.quality_score).toBe(60);
  });

  it("includes in-progress tasks in Pillar 1 denominator, but excludes them from Pillar 3 Usability", () => {
    const doneP1 = makeTask({
      id: "done-p1",
      priority: "P1", // multiplier 5
      is_done: true,
      business_validation: true,
      usability_testing: false, // usability = 95
    });
    const inProgressP2 = makeTask({
      id: "wip-p2",
      priority: "P2", // multiplier 4
      is_done: false,
      completed_date: null,
      end_date: "2026-11-30",
      business_validation: false,
      usability_testing: false,
    });

    const perf = calculateMonthlyTaskPerformance(
      [doneP1, inProgressP2],
      DEFAULT_KPI_SETTINGS,
      new Date(2026, 10, 29)
    );

    // Task score: (90 * 5 + 0 * 4) / (5 + 4) = 450 / 9 = 50.0
    expect(doneP1.is_done).toBe(true);
    expect(perf.calculatedTasks[0].final_score).toBe(90); // 100 - 10 UT = 90
    expect(perf.calculatedTasks[1].final_score).toBe(0);
    expect(perf.task_score).toBe(50);

    // Usability score: ONLY done tasks => 95 * 5 / 5 = 95.0 (NOT divided by 9!)
    expect(perf.usability_score).toBe(95);
  });

  it("caps Wawasan score at 100 while preserving total points", () => {
    const logs: MonthlyWawasanLog[] = [
      {
        id: "w1",
        user_id: "u1",
        month: "2026-11",
        title: "Sharing 1",
        category: "Sharing Session",
        activity_date: "2026-11-05",
        key_takeaways: "A",
        proof_url: "",
        points: 40,
        created_at: "2026-11-05T00:00:00Z",
      },
      {
        id: "w2",
        user_id: "u1",
        month: "2026-11",
        title: "Course",
        category: "Course/Workshop",
        activity_date: "2026-11-12",
        key_takeaways: "B",
        proof_url: "",
        points: 40,
        created_at: "2026-11-12T00:00:00Z",
      },
      {
        id: "w3",
        user_id: "u1",
        month: "2026-11",
        title: "Benchmark",
        category: "Benchmark Analysis",
        activity_date: "2026-11-20",
        key_takeaways: "C",
        proof_url: "",
        points: 35,
        created_at: "2026-11-20T00:00:00Z",
      },
    ];
    const w = calculateWawasanScore(logs);
    expect(w.wawasan_total_points).toBe(115);
    expect(w.wawasan_score).toBe(100);
  });

  it("validates all 6 aspect weights sum to 100 (audit bug #1 fix)", () => {
    const valid = validateKpiSettings(DEFAULT_KPI_SETTINGS);
    expect(valid.totalAspectWeight).toBe(100);
    expect(valid.totalUiRubric).toBe(100);
    expect(valid.totalUxRubric).toBe(100);
    expect(valid.isValid).toBe(true);
  });

  it("calculates full 6-aspect overall KPI score and performance grades accurately", () => {
    const summary = calculateMonthlyKpiSummary({
      month: "2026-11",
      tasks: [makeTask()], // task=100, usability=100
      wawasanLogs: [
        {
          id: "w1",
          user_id: "u1",
          month: "2026-11",
          title: "Sharing",
          category: "Sharing Session",
          activity_date: "2026-11-10",
          key_takeaways: "Good",
          proof_url: "",
          points: 80,
          created_at: "2026-11-10T00:00:00Z",
        },
      ],
      aspectEval: {
        id: "a1",
        user_id: "u1",
        month: "2026-11",
        design_system_score: 80,
        design_system_notes: "",
        design_system_links: {},
        sop_score: 80,
        sop_notes: "",
        absensi_score: 100,
        absensi_notes: "",
      },
    });
    // 100*0.35 + 80*0.20 + 100*0.15 + 80*0.15 + 80*0.10 + 100*0.05 = 35+16+15+12+8+5 = 91.0
    expect(summary.aspects).toHaveLength(6);
    expect(summary.overall_score).toBe(91);
    expect(summary.is_passed).toBe(true);
    expect(summary.performance_grade).toBe("Exceeds Target (Sangat Baik)");
    expect(getPerformanceGrade(82, 80)).toBe("Achieved (Memenuhi Target)");
    expect(getPerformanceGrade(70, 80)).toBe("Under Target (Perlu Peningkatan)");
    expect(getPerformanceGrade(55, 80)).toBe("Action Required (Perlu Perhatian Khusus)");
  });

  it("enforces UX guardrails: smart date defaults, dynamic monthly cycle, safe URLs & link auto-detect", () => {
    const today = new Date(2026, 10, 29); // 2026-11-29
    expect(getSmartDefaultDateForMonth("2026-11", today)).toBe("2026-11-29");
    expect(getSmartDefaultDateForMonth("2026-10", today)).toBe("2026-10-15");

    const cycle = calculateMonthlyCycle("2026-11", today);
    expect(cycle.remainingDays).toBe(1);
    expect(cycle.progressPercent).toBe(97);

    expect(isSafeHttpUrl("https://figma.com/design/123")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);

    expect(detectLinkCategory("https://www.figma.com/proto/abc").type).toBe("prototype");
    expect(detectLinkCategory("https://www.figma.com/design/abc").type).toBe("design");
    expect(detectLinkCategory("https://maze.co/reports/xyz").type).toBe("research");
    expect(detectLinkCategory("https://notion.so/spec").type).toBe("prd");
  });
});
