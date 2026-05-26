"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Legacy healthcheck route — redirect to the new admin home.
export default function HealthcheckPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin");
  }, [router]);
  return null;
}
