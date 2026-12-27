"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useSports } from "@/Context/SportsContext";
import { addFavorite, getFavoriteIds, removeFavorite } from "@/services/favorites";

// One shared list of saved venue ids for the whole page, so many hearts
// (one per card) need only ONE request.
let ids = new Set<string>();
let loadedFor: string | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function load(userId: string) {
  if (loadedFor === userId) return;
  if (!loading) {
    loading = getFavoriteIds()
      .then((list) => {
        ids = new Set(list);
      })
      .catch(() => {
        ids = new Set();
      })
      .finally(() => {
        loadedFor = userId;
        loading = null;
        emit();
      });
  }
  await loading;
}

export function useFavorites() {
  const { session, isLoggedIn, setshowsignin } = useSports();
  const userId = session?.user.id ?? null;
  const isPlayer = isLoggedIn && session?.user.role === "PLAYER";
  const [, rerender] = useState(0);

  useEffect(() => {
    const listener = () => rerender((n) => n + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!isPlayer || !userId) {
      // logged out (or not a player): forget the old user's list
      if (loadedFor !== null) {
        ids = new Set();
        loadedFor = null;
        emit();
      }
      return;
    }
    void load(userId);
  }, [isPlayer, userId]);

  const ready = isPlayer ? loadedFor === userId : true;

  const toggle = async (venueId: string) => {
    if (!isLoggedIn) {
      toast("Log in to save venues");
      setshowsignin(true);
      return;
    }
    if (!isPlayer) return;

    const wasSaved = ids.has(venueId);
    const next = new Set(ids);
    if (wasSaved) next.delete(venueId);
    else next.add(venueId);
    ids = next;
    emit();

    try {
      if (wasSaved) await removeFavorite(venueId);
      else await addFavorite(venueId);
      toast.success(wasSaved ? "Removed from saved venues" : "Saved to your venues");
    } catch (e) {
      // put it back the way it was
      const back = new Set(ids);
      if (wasSaved) back.add(venueId);
      else back.delete(venueId);
      ids = back;
      emit();
      toast.error(e instanceof Error ? e.message : "Could not update saved venues");
    }
  };

  return {
    ids, // newest first
    ready,
    isPlayer,
    // guests see the heart (it asks them to log in); owners and admins do not
    showHeart: !isLoggedIn || isPlayer,
    has: (venueId: string) => ids.has(venueId),
    toggle,
  };
}
