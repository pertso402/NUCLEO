import { describe, expect, it } from "vitest";
import { addDays, weekday } from "@/lib/dates";
import { planWeek, workdaysLeft, type PlanTask } from "@/lib/metrics/plan-week";
import type { SeqArea } from "@/lib/metrics/sequence";

const t = (id: string, p: Partial<PlanTask> = {}): PlanTask => ({
  id,
  title: id,
  status: "todo",
  priority: 2,
  project_id: "p",
  area_id: "mk",
  sequence: null,
  due_on: null,
  estimate_minutes: 60,
  planned_on: null,
  ...p,
});
const AREAS: SeqArea[] = [
  { id: "mk", project_id: "p", name: "Marketing", priority: 1, sequential: true, position: 0 },
  { id: "co", project_id: "p", name: "Comercial", priority: 0, sequential: true, position: 1 },
];
const DAYS = ["2026-12-02", "2026-12-03", "2026-12-04"]; // qua, qui, sex

describe("planejar a semana", () => {
  it("dias úteis que faltam até domingo", () => {
    expect(workdaysLeft("2026-12-02", weekday, addDays)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(workdaysLeft("2026-12-05", weekday, addDays)).toEqual([]); // sábado
  });

  it("departamento mais prioritário escolhe primeiro e eles se revezam, respeitando a capacidade", () => {
    const tasks = [
      t("mk1", { sequence: 0, estimate_minutes: 120 }),
      t("mk2", { sequence: 1, estimate_minutes: 120 }),
      t("co1", { area_id: "co", sequence: 0, estimate_minutes: 120 }),
      t("co2", { area_id: "co", sequence: 1, estimate_minutes: 120 }),
    ];
    const plan = planWeek(tasks, AREAS, DAYS, 240);
    expect(Object.fromEntries(plan)).toEqual({ co1: "2026-12-02", mk1: "2026-12-02", co2: "2026-12-03", mk2: "2026-12-03" });
  });

  it("etapa nunca fica antes da anterior; já planejado ocupa o dia; o que não cabe espera", () => {
    const tasks = [
      t("mk1", { sequence: 0, planned_on: "2026-12-03", estimate_minutes: 200 }),
      t("mk2", { sequence: 1, estimate_minutes: 60 }),
      t("mk3", { sequence: 2, estimate_minutes: 240 }),
      t("mk4", { sequence: 3, estimate_minutes: 30 }),
      t("feita", { sequence: 4, status: "done" }),
    ];
    const plan = planWeek(tasks, AREAS, DAYS, 240);
    expect(plan.has("mk1")).toBe(false); // já estava planejada
    expect(plan.get("mk2")).toBe("2026-12-04"); // qui já tem 200 de 240; não pode ser quarta
    expect(plan.has("mk3")).toBe(false); // 240 não cabe na sexta depois da mk2
    expect(plan.has("mk4")).toBe(false); // sequência: espera a mk3
    expect(plan.has("feita")).toBe(false);
  });

  it("sem estimativa conta 60 min; tarefa sem departamento também entra", () => {
    const plan = planWeek([t("solta", { area_id: null, estimate_minutes: null })], AREAS, ["2026-12-04"], 60);
    expect(plan.get("solta")).toBe("2026-12-04");
  });
});
