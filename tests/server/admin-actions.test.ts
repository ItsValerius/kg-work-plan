import { beforeEach, describe, expect, it, vi } from "vitest";

// Server actions are public endpoints: each admin-only one must check the role itself.
// The domain layer is mocked, so a call that reaches it means the check let it through.
const isAdmin = vi.fn<() => boolean>();
vi.mock("@/lib/auth/utils", () => ({
  getAuthenticatedUserId: async () => "helper-1",
  getAuthenticatedAdminUserId: async () => {
    if (!isAdmin()) throw new Error("Unauthorized");
    return "admin-1";
  },
}));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const domain = {
  createOrUpdateEvent: vi.fn(async () => ({ id: "event-1" })),
  deleteEvent: vi.fn(),
  duplicateEvent: vi.fn(async () => "event-2"),
  deleteTask: vi.fn(),
  deleteShift: vi.fn(),
  createOrUpdateShift: vi.fn(async () => ({ id: "shift-1" })),
  createOrUpdateTask: vi.fn(async () => ({ id: "task-1" })),
  removeUserFromTaskAction: vi.fn(),
};
vi.mock("@/domains/events/functions", () => domain);
vi.mock("@/domains/shifts/functions", () => domain);
vi.mock("@/domains/tasks/functions", () => domain);
const CapacityError = vi.hoisted(() => class CapacityError extends Error {});
const helperDomain = { createParticipant: vi.fn(), updateGroup: vi.fn() };
vi.mock("@/domains/participants/functions", () => ({
  ...domain,
  ...helperDomain,
  ALREADY_SIGNED_UP: "",
  SHIFT_OVER: "",
  CapacityError,
}));

const events = await import("@/server/actions/events");
const shifts = await import("@/server/actions/shifts");
const tasks = await import("@/server/actions/tasks");
const participants = await import("@/server/actions/participants");

const start = new Date("2026-11-11T17:00:00Z");
const end = new Date("2026-11-11T21:00:00Z");

/** What a form posts: every field a string. */
const formData = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const noState = { error: null };
const eventForm = formData({
  name: "Biwak",
  description: "",
  startDay: "2026-11-11",
  endDay: "2026-11-11",
});
const shiftForm = formData({
  eventId: "event-1",
  name: "Aufbau",
  day: "2026-11-11",
  start: "18:00",
  end: "22:00",
});
const taskForm = formData({
  eventId: "event-1",
  shiftId: "shift-1",
  shiftStart: start.toISOString(),
  name: "Theke",
  description: "",
  start: "18:00",
  requiredParticipants: "2",
});

const adminActions: [string, () => Promise<unknown>][] = [
  ["saveEvent", () => events.saveEvent(noState, eventForm)],
  ["deleteEvent", () => events.deleteEvent("event-1")],
  ["duplicateEvent", () => events.duplicateEvent("event-1", "Kopie", start, end)],
  ["deleteShift", () => events.deleteShift("shift-1")],
  ["deleteTask", () => events.deleteTask("task-1")],
  ["saveShift", () => shifts.saveShift(noState, shiftForm)],
  ["quickAddShift", () => shifts.quickAddShift(null, shiftForm)],
  ["saveTask", () => tasks.saveTask(noState, taskForm)],
  ["quickAddTask", () => tasks.quickAddTask(null, taskForm)],
  ["removeUserFromTaskAction", () => participants.removeUserFromTaskAction(["p-1"])],
];
const reachedDomain = () => Object.values(domain).some((fn) => fn.mock.calls.length > 0);

describe("admin-only server actions", () => {
  beforeEach(() => Object.values(domain).forEach((fn) => fn.mockClear()));

  it.each(adminActions)("%s refuses signed-in helpers", async (_name, run) => {
    isAdmin.mockReturnValue(false);
    const result = await run().catch((error: unknown) => error);
    const refused = result as { ok?: boolean; error?: string | null };
    expect(result instanceof Error || refused.ok === false || !!refused.error).toBe(true);
    expect(reachedDomain()).toBe(false);
  });

  it.each(adminActions)("%s lets admins through", async (_name, run) => {
    isAdmin.mockReturnValue(true);
    await run();
    expect(reachedDomain()).toBe(true);
  });
});

describe("helper actions report a full task", () => {
  const full = "Die neue Gruppengröße würde die maximale Teilnehmeranzahl von 2 überschreiten.";

  it("on sign-up, by error type rather than message text", async () => {
    helperDomain.createParticipant.mockRejectedValueOnce(new CapacityError("anything"));
    expect(await participants.signUpForTask({ taskId: "task-1", groupSize: 3 })).toEqual({
      ok: false,
      error: "So viele Plätze sind nicht mehr frei. Wähle eine kleinere Gruppe.",
    });
  });

  it("on a group change, with the domain's message", async () => {
    helperDomain.updateGroup.mockRejectedValueOnce(new CapacityError(full));
    expect(await participants.updateGroup({ participantId: "p-1", groupSize: 3 })).toEqual({
      ok: false,
      error: full,
    });
  });

  it("other errors stay generic", async () => {
    helperDomain.updateGroup.mockRejectedValueOnce(new Error(full));
    const result = await participants.updateGroup({ participantId: "p-1", groupSize: 3 });
    expect(result).toMatchObject({ ok: false });
    expect(result).not.toEqual({ ok: false, error: full });
  });
});
