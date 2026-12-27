"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// The old profile address now lives inside the account page.
export default function ProfileRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/account?tab=profile");
  }, [router]);
  return null;
}
