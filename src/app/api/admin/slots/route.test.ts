import { describe, it, expect } from "vitest";
import { buildSlotRows, parseGenerateParams } from "./route";

describe("parseGenerateParams", () => {
  const valid = {
    location_id: 1,
    date_from: "2026-05-01",
    date_to: "2026-05-15",
    weekdays: [3, 5],
    start_time: "09:00",
    end_time: "14:00",
    slot_minutes: 15,
  };

  it("accepts a well-formed body", () => {
    const result = parseGenerateParams(valid);
    expect("error" in result).toBe(false);
  });

  it("rejects end_time <= start_time", () => {
    const result = parseGenerateParams({ ...valid, start_time: "14:00", end_time: "09:00" });
    expect("error" in result).toBe(true);
  });

  it("rejects date_from > date_to", () => {
    const result = parseGenerateParams({ ...valid, date_from: "2026-05-15", date_to: "2026-05-01" });
    expect("error" in result).toBe(true);
  });

  it("rejects weekday > 6", () => {
    const result = parseGenerateParams({ ...valid, weekdays: [3, 7] });
    expect("error" in result).toBe(true);
  });

  it("rejects non-array weekdays", () => {
    const result = parseGenerateParams({ ...valid, weekdays: "wed,fri" });
    expect("error" in result).toBe(true);
  });
});

describe("buildSlotRows", () => {
  it("produces 20 fifteen-minute slots from 09:00 to 14:00 on one day", () => {
    const rows = buildSlotRows({
      location_id: 1,
      date_from: "2026-05-06", // Wed
      date_to: "2026-05-06",
      weekdays: [3], // Wed
      start_time: "09:00",
      end_time: "14:00",
      slot_minutes: 15,
    });
    expect(rows).toHaveLength(20);
    // First slot starts at 09:00 Bangkok = 02:00:00.000Z
    expect(rows[0].start_at).toBe("2026-05-06T02:00:00.000Z");
    // Last slot ends exactly at 14:00 Bangkok = 07:00:00.000Z
    expect(rows[19].end_at).toBe("2026-05-06T07:00:00.000Z");
    for (const r of rows) {
      expect(r.location_id).toBe(1);
      expect(r.capacity).toBe(1);
      expect(r.status).toBe("open");
    }
  });

  it("skips weekdays not in the list", () => {
    // 2026-05-04 = Mon, 05 = Tue, 06 = Wed, 07 = Thu, 08 = Fri
    const rows = buildSlotRows({
      location_id: 2,
      date_from: "2026-05-04",
      date_to: "2026-05-08",
      weekdays: [3, 5], // Wed + Fri only
      start_time: "09:00",
      end_time: "10:00",
      slot_minutes: 15,
    });
    // 4 slots * 2 days = 8
    expect(rows).toHaveLength(8);
  });

  it("returns 0 rows when the range has no matching weekday", () => {
    // 2026-05-02 = Sat, 03 = Sun — no Wed/Fri
    const rows = buildSlotRows({
      location_id: 1,
      date_from: "2026-05-02",
      date_to: "2026-05-03",
      weekdays: [3, 5],
      start_time: "09:00",
      end_time: "14:00",
      slot_minutes: 15,
    });
    expect(rows).toHaveLength(0);
  });

  it("does not emit a partial trailing slot", () => {
    // 09:00 to 09:35 with 15-min slots → 2 full slots (09:00-09:15, 09:15-09:30),
    // 09:30-09:45 would overshoot 09:35.
    const rows = buildSlotRows({
      location_id: 1,
      date_from: "2026-05-06",
      date_to: "2026-05-06",
      weekdays: [3],
      start_time: "09:00",
      end_time: "09:35",
      slot_minutes: 15,
    });
    expect(rows).toHaveLength(2);
  });
});
