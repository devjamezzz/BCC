// Shared input validation used by booking + admin API routes.
// No external schema lib (keeps deps slim); each validator returns either
// a parsed value or a structured error object.

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; field?: string };

export function validateEmployeeId(raw: unknown): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: "employee_id must be a string", field: "employee_id" };
  const trimmed = raw.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: "employee_id must be exactly 6 digits", field: "employee_id" };
  }
  return { ok: true, value: trimmed };
}

export function validatePhone(raw: unknown): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: "phone must be a string", field: "phone" };
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 9 || digits.length > 10) {
    return { ok: false, error: "phone must be 9–10 digits", field: "phone" };
  }
  return { ok: true, value: digits };
}

export function validateName(raw: unknown, field: string): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: `${field} must be a string`, field };
  const trimmed = raw.trim();
  if (trimmed.length < 1 || trimmed.length > 80) {
    return { ok: false, error: `${field} length must be 1–80`, field };
  }
  return { ok: true, value: trimmed };
}

export function validateInt(raw: unknown, field: string, min = 1): ValidationResult<number> {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(n) || n < min) {
    return { ok: false, error: `${field} must be an integer >= ${min}`, field };
  }
  return { ok: true, value: n };
}

export function validateISODate(raw: unknown, field: string): ValidationResult<string> {
  if (typeof raw !== "string") return { ok: false, error: `${field} must be a YYYY-MM-DD string`, field };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { ok: false, error: `${field} must be YYYY-MM-DD`, field };
  }
  const d = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return { ok: false, error: `${field} is not a valid date`, field };
  }
  return { ok: true, value: raw };
}

export function validateTimeHHMM(raw: unknown, field: string): ValidationResult<string> {
  if (typeof raw !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw)) {
    return { ok: false, error: `${field} must be HH:MM`, field };
  }
  return { ok: true, value: raw };
}
