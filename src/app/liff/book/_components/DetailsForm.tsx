"use client";
import { useState } from "react";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";

export interface FormValues {
  employee_id: string;
  first_name: string;
  last_name: string;
  phone: string;
}

interface FormErrors {
  employee_id?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
}

interface DetailsFormProps {
  onSubmit: (values: FormValues) => Promise<void>;
  submitting: boolean;
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  if (!/^\d{6}$/.test(values.employee_id.trim())) {
    errors.employee_id = "รหัสพนักงานต้องเป็นตัวเลข 6 หลัก";
  }
  if (values.first_name.trim().length < 1 || values.first_name.trim().length > 80) {
    errors.first_name = "กรุณากรอกชื่อจริง (1–80 ตัวอักษร)";
  }
  if (values.last_name.trim().length < 1 || values.last_name.trim().length > 80) {
    errors.last_name = "กรุณากรอกนามสกุล (1–80 ตัวอักษร)";
  }
  const phoneDigits = values.phone.replace(/[^\d]/g, "");
  if (phoneDigits.length < 9 || phoneDigits.length > 10) {
    errors.phone = "กรุณากรอกเบอร์โทร 9–10 หลัก";
  }

  return errors;
}

export function DetailsForm({ onSubmit, submitting }: DetailsFormProps) {
  const [values, setValues] = useState<FormValues>({
    employee_id: "",
    first_name: "",
    last_name: "",
    phone: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof FormValues, boolean>>>({});

  const handleChange = (field: keyof FormValues, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (touched[field]) {
      setErrors(validate(next));
    }
  };

  const handleBlur = (field: keyof FormValues) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors(validate(values));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allTouched = { employee_id: true, first_name: true, last_name: true, phone: true };
    setTouched(allTouched);
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    await onSubmit(values);
  };

  return (
    <form onSubmit={(e) => { void handleSubmit(e); }} className="space-y-4" noValidate>
      <Input
        label="รหัสพนักงาน"
        id="employee_id"
        inputMode="numeric"
        maxLength={6}
        pattern="\d{6}"
        placeholder="xxxxxx"
        autoComplete="off"
        value={values.employee_id}
        onChange={(e) => handleChange("employee_id", e.target.value.replace(/[^\d]/g, ""))}
        onBlur={() => handleBlur("employee_id")}
        error={touched.employee_id ? errors.employee_id : undefined}
        hint="ตัวเลข 6 หลัก"
      />
      <Input
        label="ชื่อจริง"
        id="first_name"
        placeholder="สมชาย"
        autoComplete="given-name"
        value={values.first_name}
        onChange={(e) => handleChange("first_name", e.target.value)}
        onBlur={() => handleBlur("first_name")}
        error={touched.first_name ? errors.first_name : undefined}
      />
      <Input
        label="นามสกุล"
        id="last_name"
        placeholder="ใจดี"
        autoComplete="family-name"
        value={values.last_name}
        onChange={(e) => handleChange("last_name", e.target.value)}
        onBlur={() => handleBlur("last_name")}
        error={touched.last_name ? errors.last_name : undefined}
      />
      <Input
        label="เบอร์โทรศัพท์"
        id="phone"
        inputMode="numeric"
        maxLength={10}
        placeholder="0812345678"
        autoComplete="tel"
        value={values.phone}
        onChange={(e) => handleChange("phone", e.target.value.replace(/[^\d]/g, ""))}
        onBlur={() => handleBlur("phone")}
        error={touched.phone ? errors.phone : undefined}
        hint="9–10 หลัก ไม่ต้องใส่ขีด"
      />

      <Button type="submit" className="w-full" loading={submitting} size="lg">
        ยืนยันการจอง
      </Button>
    </form>
  );
}
