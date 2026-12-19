import { describe, expect, it } from "vitest";
import { eventFormSchema } from "@/domains/events/types";
import { shiftFormSchema } from "@/domains/shifts/types";
import { taskFormSchema } from "@/domains/tasks/types";

describe("form schemas read what the forms post", () => {
  it("turns event days into Berlin midnights", () => {
    const event = eventFormSchema.parse({
      id: "",
      name: "Biwak",
      description: "",
      startDay: "2026-07-01",
      endDay: "2026-07-02",
    });
    expect(event.id).toBeUndefined();
    expect(event.startDate.toISOString()).toBe("2026-06-30T22:00:00.000Z");
    expect(event.endDate.toISOString()).toBe("2026-07-01T22:00:00.000Z");
  });

  it("puts a shift end before its start on the next day", () => {
    const shift = shiftFormSchema.parse({
      eventId: "event-1",
      name: "Nacht",
      day: "2026-11-11",
      start: "22:00",
      end: "02:00",
    });
    expect(shift.startTime.toISOString()).toBe("2026-11-11T21:00:00.000Z");
    expect(shift.endTime.toISOString()).toBe("2026-11-12T01:00:00.000Z");
  });

  it("places a task time on the shift's day, or the next one at night", () => {
    const fields = {
      eventId: "event-1",
      shiftId: "shift-1",
      shiftStart: "2026-11-11T21:00:00.000Z",
      name: "Theke",
      description: "",
      requiredParticipants: "2",
    };
    expect(taskFormSchema.parse({ ...fields, start: "23:00" }).startTime.toISOString()).toBe(
      "2026-11-11T22:00:00.000Z",
    );
    expect(taskFormSchema.parse({ ...fields, start: "01:00" }).startTime.toISOString()).toBe(
      "2026-11-12T00:00:00.000Z",
    );
  });

  it("rejects malformed days and times", () => {
    expect(
      shiftFormSchema.safeParse({
        eventId: "e",
        name: "x",
        day: "11.11.2026",
        start: "18:00",
        end: "22:00",
      }).success,
    ).toBe(false);
    expect(
      shiftFormSchema.safeParse({
        eventId: "e",
        name: "x",
        day: "2026-11-11",
        start: "25:00",
        end: "22:00",
      }).success,
    ).toBe(false);
  });

  it("rejects days that don't exist instead of throwing or rolling over", () => {
    for (const day of ["2026-13-01", "2026-02-30"]) {
      expect(
        eventFormSchema.safeParse({ name: "x", description: "", startDay: day, endDay: day })
          .success,
      ).toBe(false);
    }
  });
});
