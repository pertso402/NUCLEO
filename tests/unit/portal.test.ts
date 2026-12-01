import { describe, expect, it } from "vitest";
import { clientSees, seenAgo, visibilityReason, type PortalTaskLike } from "@/lib/metrics/portal";

const t = (p: Partial<PortalTaskLike> = {}): PortalTaskLike => ({ status: "todo", client_visible: null, moves_revenue: false, area_id: "mk", ...p });

describe("o cliente vê? (mesma regra da view portal.tasks)", () => {
  it("herda do departamento", () => {
    expect(clientSees(t(), true)).toBe(true);
    expect(clientSees(t(), false)).toBe(false);
  });
  it("faturamento e tarefa sem departamento ficam internas, a menos que você mostre", () => {
    expect(clientSees(t({ moves_revenue: true }), true)).toBe(false);
    expect(clientSees(t({ area_id: null }), true)).toBe(false);
    expect(clientSees(t({ area_id: null, client_visible: true }), null)).toBe(true);
    expect(visibilityReason(t({ moves_revenue: true }), true)).toBe("faturamento fica interno");
  });
  it("escolha da tarefa manda; descartada nunca aparece", () => {
    expect(clientSees(t({ client_visible: false }), true)).toBe(false);
    expect(clientSees(t({ client_visible: true }), false)).toBe(true);
    expect(clientSees(t({ status: "dropped", client_visible: true }), true)).toBe(false);
    expect(clientSees(t({ status: "done" }), true)).toBe(true);
  });
});

describe("último acesso", () => {
  const now = new Date("2026-12-01T20:00:00Z");
  it("formata em português curto", () => {
    expect(seenAgo(null, now)).toBe("nunca entrou");
    expect(seenAgo("2026-12-01T19:59:30Z", now)).toBe("agora");
    expect(seenAgo("2026-12-01T19:20:00Z", now)).toBe("há 40 min");
    expect(seenAgo("2026-12-01T15:00:00Z", now)).toBe("há 5 h");
    expect(seenAgo("2026-11-30T18:00:00Z", now)).toBe("ontem");
    expect(seenAgo("2026-11-27T20:00:00Z", now)).toBe("há 4 dias");
  });
});
