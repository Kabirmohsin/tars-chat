"use client";

import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect, useRef } from "react";

export default function UserSync() {
  const { user, isLoaded } = useUser();
  const upsertUser = useMutation(api.users.upsertUser);
  const setOnlineStatus = useMutation(api.users.setOnlineStatus);
  const visibilityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isLoaded || !user) return;

    const syncUser = async () => {
      await upsertUser({
        clerkId: user.id,
        name: user.fullName ?? user.username ?? "Anonymous",
        email: user.emailAddresses[0]?.emailAddress ?? "",
        imageUrl: user.imageUrl,
      });
      await setOnlineStatus({ clerkId: user.id, isOnline: true });
    };

    syncUser();

    const handleOffline = () => {
      setOnlineStatus({ clerkId: user.id, isOnline: false });
    };

    const handleVisibility = () => {
      if (visibilityTimer.current) clearTimeout(visibilityTimer.current);

      if (document.hidden) {
        // Wait 3 seconds before marking offline — prevents flickering
        visibilityTimer.current = setTimeout(() => {
          setOnlineStatus({ clerkId: user.id, isOnline: false });
        }, 3000);
      } else {
        // Mark online immediately when tab becomes visible
        setOnlineStatus({ clerkId: user.id, isOnline: true });
      }
    };

    window.addEventListener("beforeunload", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (visibilityTimer.current) clearTimeout(visibilityTimer.current);
      window.removeEventListener("beforeunload", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [user, isLoaded, upsertUser, setOnlineStatus]);

  return null;
}