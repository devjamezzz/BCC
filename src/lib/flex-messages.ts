// LINE Flex message builders for VR Safety Training booking confirmations
// and reminders. All copy is Thai; English is not used in push messages.

import { formatDateTH, formatTimeRange } from "@/lib/format";

type FlexMessage = Record<string, unknown>;

interface BookingPushInfo {
  start_at: string;
  end_at: string;
  location_name: string;
  employee_id: string;
  full_name: string;
}

/** Confirmation flex pushed right after a booking succeeds. */
export function bookingConfirmedFlex(info: BookingPushInfo): FlexMessage {
  const dateStr = formatDateTH(info.start_at);
  const timeStr = formatTimeRange(info.start_at, info.end_at);
  return {
    type: "flex",
    altText: `จองสำเร็จ ${dateStr} ${timeStr} @ ${info.location_name}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#0d3b66",
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: "จองอบรม VR สำเร็จ",
            color: "#ffffff",
            weight: "bold",
            size: "lg",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          kvRow("ชื่อ", info.full_name),
          kvRow("รหัสพนักงาน", info.employee_id),
          kvRow("วันที่", dateStr),
          kvRow("เวลา", timeStr),
          kvRow("สถานที่", info.location_name),
          {
            type: "separator",
            margin: "md",
          },
          {
            type: "text",
            text: "กรุณามาก่อนเวลา 10 นาที ระบบจะส่งข้อความเตือนล่วงหน้า 15 นาที",
            wrap: true,
            size: "sm",
            color: "#555555",
            margin: "md",
          },
        ],
      },
    },
  };
}

/** 15-minute reminder pushed by cron just before slot start. */
export function reminderFlex(info: BookingPushInfo): FlexMessage {
  const dateStr = formatDateTH(info.start_at);
  const timeStr = formatTimeRange(info.start_at, info.end_at);
  return {
    type: "flex",
    altText: `เตือน 15 นาที ${timeStr} @ ${info.location_name}`,
    contents: {
      type: "bubble",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#f4a261",
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: "เตือนล่วงหน้า 15 นาที",
            color: "#ffffff",
            weight: "bold",
            size: "lg",
          },
        ],
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "text",
            text: "ใกล้ถึงเวลาอบรม VR แล้ว",
            weight: "bold",
            size: "md",
          },
          kvRow("วันที่", dateStr),
          kvRow("เวลา", timeStr),
          kvRow("สถานที่", info.location_name),
          {
            type: "text",
            text: "กรุณาเดินทางมาที่จุดอบรมล่วงหน้า",
            wrap: true,
            size: "sm",
            color: "#555555",
            margin: "md",
          },
        ],
      },
    },
  };
}

function kvRow(label: string, value: string): FlexMessage {
  return {
    type: "box",
    layout: "baseline",
    spacing: "sm",
    contents: [
      {
        type: "text",
        text: label,
        size: "sm",
        color: "#888888",
        flex: 2,
      },
      {
        type: "text",
        text: value,
        size: "sm",
        color: "#111111",
        weight: "bold",
        wrap: true,
        flex: 5,
      },
    ],
  };
}
