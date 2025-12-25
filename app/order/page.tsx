"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToken } from "@/lib/client";

export default function OrderDraftPage() {
  const router = useRouter();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/");
      return;
    }
    router.replace("/dashboard");
  }, [router]);

  return null;
}
