// GET /api/admin/export?location_id&date_from&date_to → streamed .xlsx
// Admin auth required.

import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { supabaseAdmin } from "@/lib/supabase";
import { unauthorized, verifyAdmin } from "@/lib/admin-auth";
import { validateInt, validateISODate } from "@/lib/validation";
import {
  bangkokDateString,
  bangkokDayEndUtc,
  bangkokDayStartUtc,
  bangkokTimeString,
} from "@/lib/datetime";

export const runtime = "nodejs";

const STATUS_TH: Record<string, string> = {
  booked: "จองแล้ว",
  checked_in: "เช็คอินแล้ว",
  completed: "เสร็จสิ้น",
  no_show: "ไม่มา",
  cancelled: "ยกเลิก",
};

interface ExportRow {
  id: number;
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  status: string;
  checked_in_at: string | null;
  slots: {
    start_at: string;
    end_at: string;
    locations: { name: string } | null;
  } | null;
}

export async function GET(req: NextRequest): Promise<Response> {
  if (!(await verifyAdmin(req))) return unauthorized();

  const url = new URL(req.url);
  const fromRes = validateISODate(url.searchParams.get("date_from"), "date_from");
  if (!fromRes.ok) return badInput(fromRes.field, fromRes.error);
  const toRes = validateISODate(url.searchParams.get("date_to"), "date_to");
  if (!toRes.ok) return badInput(toRes.field, toRes.error);

  // location_id is optional — if omitted, export all locations in range.
  const locRaw = url.searchParams.get("location_id");
  let locationId: number | null = null;
  if (locRaw !== null && locRaw !== "") {
    const locRes = validateInt(locRaw, "location_id");
    if (!locRes.ok) return badInput(locRes.field, locRes.error);
    locationId = locRes.value;
  }

  const startUtc = bangkokDayStartUtc(fromRes.value).toISOString();
  const endUtc = bangkokDayEndUtc(toRes.value).toISOString();

  let query = supabaseAdmin()
    .from("bookings")
    .select(
      "id, employee_id, first_name, last_name, phone, status, checked_in_at, slots!inner(start_at, end_at, location_id, locations(name))",
    )
    .gte("slots.start_at", startUtc)
    .lt("slots.start_at", endUtc)
    .order("start_at", { foreignTable: "slots", ascending: true });
  if (locationId !== null) {
    query = query.eq("slots.location_id", locationId);
  }
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "db_error", details: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as unknown as ExportRow[];

  const wb = new ExcelJS.Workbook();
  wb.creator = "VR Training Booking";
  wb.created = new Date();
  const ws = wb.addWorksheet("Bookings");
  ws.columns = [
    { header: "รหัสพนักงาน", key: "employee_id", width: 14 },
    { header: "ชื่อจริง", key: "first_name", width: 18 },
    { header: "นามสกุล", key: "last_name", width: 18 },
    { header: "เบอร์โทร", key: "phone", width: 14 },
    { header: "วันที่", key: "date", width: 12 },
    { header: "เวลา", key: "time", width: 8 },
    { header: "สถานที่", key: "location", width: 24 },
    { header: "สถานะ", key: "status", width: 14 },
    { header: "เวลา check-in", key: "checked_in_at", width: 22 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).alignment = { vertical: "middle" };

  for (const row of rows) {
    const slotStart = row.slots?.start_at ?? null;
    ws.addRow({
      employee_id: row.employee_id,
      first_name: row.first_name,
      last_name: row.last_name,
      phone: row.phone,
      date: slotStart ? bangkokDateString(slotStart) : "",
      time: slotStart ? bangkokTimeString(slotStart) : "",
      location: row.slots?.locations?.name ?? "",
      status: STATUS_TH[row.status] ?? row.status,
      checked_in_at: row.checked_in_at
        ? `${bangkokDateString(row.checked_in_at)} ${bangkokTimeString(row.checked_in_at)}`
        : "",
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `vr-training-${fromRes.value}-${toRes.value}.xlsx`;

  return new Response(buffer as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

function badInput(field: string | undefined, details: string): NextResponse {
  return NextResponse.json({ error: "invalid_input", field, details }, { status: 400 });
}
