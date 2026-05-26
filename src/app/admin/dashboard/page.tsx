"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Legacy dashboard route — redirect to the new admin home.
export default function DashboardPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/admin");
  }, [router]);
  return null;
}
