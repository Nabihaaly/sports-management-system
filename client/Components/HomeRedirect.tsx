"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useSports } from "@/Context/SportsContext";
import { getHomeRoute } from "@/lib/redirectAfterAuth";

const ROLES = ["PLAYER", "OWNER", "ADMIN"];

// Landing page sirf guests ke liye hai. Logged-in user (owner/player/admin)
// "/" pe aaye to usko uske role ke home pe bhej do (wahi rules jo Signin use karta hai).
const HomeRedirect = () => {
  const { session, isLoggedIn, isLoading } = useSports();
  const router = useRouter();
  const role = session?.user.role as string | undefined;

  useEffect(() => {
    if (isLoading || !isLoggedIn || !role || !ROLES.includes(role)) return;
    let cancelled = false;
    getHomeRoute(role).then((route) => {
      if (!cancelled && route !== "/") router.replace(route);
    });
    return () => {
      cancelled = true;
    };
  }, [isLoading, isLoggedIn, role, router]);

  // Google sign in comes back here with ?error=... when it did not work.
  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (!error) return;
    if (error === "account_not_linked") {
      toast.error("This email already has a password. Please sign in with your email and password.", {
        id: "google-error",
        duration: 8000,
      });
    } else if (error !== "access_denied") {
      toast.error("Google sign in did not work. Please try again.", { id: "google-error" });
    }
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return null;
};

export default HomeRedirect;
