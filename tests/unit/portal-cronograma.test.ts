import { describe, expect, it } from "vitest";
import { buildCronograma, dayLabel, isoInSP, weekStartOf, type CTask } from "../../portal/lib/cronograma";

let n = 0;
const t = (p: Partial<CTask>): CTask => ({
  id: `t${n++}`,
  title: `tarefa ${n}`,
  status: "planejado",
  project_name: "Chapelão",
  area_name: "Marketing",
  area_position: 0,
  planned_on: null,
  due_on: null,
  done_on: null,
  deliverable_url: null,
  sequence: null,
  ...p,
});

const TODAY = "2026-12-02"; // quarta

describe("cronograma do cliente", () => {
  it("semana seg–dom, rótulos e fuso de SP", () => {
    expect(weekStartOf(TODAY)).toBe("2026-11-30");
    expect(dayLabel("2026-12-02")).toBe("qua 2 dez");
    expect(isoInSP(new Date("2026-12-02T02:30:00Z"))).toBe("2026-12-01"); // 23h30 de terça em SP
  });

  it("coloca cada tarefa no dia; atrasada aparece hoje; entregue conta no dia que saiu", () => {
    const c = buildCronograma(
      [
        t({ title: "Reels", planned_on: "2026-12-03" }),
        t({ title: "Atrasada", due_on: "2026-11-20" }),
        t({ title: "Carrossel", status: "entregue", planned_on: "2026-12-04", done_on: "2026-12-01" }),
        t({ title: "Fazendo", status: "em_andamento", planned_on: "2026-12-02" }),
      ],
      TODAY,
    );
    const titles = (d: string) => c.week.days.find((x) => x.date === d)?.tasks.map((x) => x.title);
    expect(c.week.days.map((d) => d.date)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(titles("2026-12-01")).toEqual(["Carrossel"]);
    expect(titles("2026-12-02")).toEqual(["Fazendo", "Atrasada"]); // em andamento primeiro
    expect(titles("2026-12-03")).toEqual(["Reels"]);
    expect(c.week.total).toBe(4);
    expect(c.week.done).toBe(1);
    expect(c.doing).toBe(1);
    expect(c.week.days.find((d) => d.date === TODAY)?.isToday).toBe(true);
  });

  it("fim de semana só aparece com tarefa; sem data vai pra fila na ordem da sequência", () => {
    const c = buildCronograma(
      [
        t({ title: "Sábado", planned_on: "2026-12-05" }),
        t({ title: "Etapa 2", sequence: 1 }),
        t({ title: "Etapa 1", sequence: 0 }),
        t({ title: "Comercial 1", area_position: 1, sequence: 0 }),
      ],
      TODAY,
    );
    expect(c.week.days.map((d) => d.date)).toContain("2026-12-05");
    expect(c.week.days.map((d) => d.date)).not.toContain("2026-12-06");
    expect(c.queue.map((x) => x.title)).toEqual(["Etapa 1", "Etapa 2", "Comercial 1"]);
  });

  it("próximas semanas até o fim do mês que vem; entregas recentes de 30 dias", () => {
    const c = buildCronograma(
      [
        t({ title: "Semana que vem", planned_on: "2026-12-08" }),
        t({ title: "Janeiro", planned_on: "2027-01-20" }),
        t({ title: "Fevereiro", planned_on: "2027-02-03" }),
        t({ title: "Entregue ontem", status: "entregue", done_on: "2026-12-01" }),
        t({ title: "Entregue há 40 dias", status: "entregue", done_on: "2026-10-23" }),
      ],
      TODAY,
    );
    expect(c.upcoming.map((w) => [w.label.split(" ·")[0], w.tasks.map((x) => x.title)])).toEqual([
      ["Semana que vem", ["Semana que vem"]],
      ["18/01 – 24/01", ["Janeiro"]],
    ]);
    expect(c.recent.map((x) => x.title)).toEqual(["Entregue ontem"]);
  });
});
