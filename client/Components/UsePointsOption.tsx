"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getMyRewards,
  MyRewards,
  previewRedeemablePoints,
} from "@/services/rewards";

type Props = {
  // Price the points would apply to (full booking, split share or tournament)
  pricePKR: number;
  checked: boolean;
  onChange: (checked: boolean, discountPKR: number) => void;
  // true while a payment is opening: the choice is locked in
  disabled?: boolean;
  // "dark" for use on dark cards
  tone?: "light" | "dark";
};

// "Use X points (Rs X off)" checkbox for payment screens.
// The amount shown is a preview: the server recalculates it when paying.
export default function UsePointsOption({
  pricePKR,
  checked,
  onChange,
  disabled = false,
  tone = "light",
}: Props) {
  const [rewards, setRewards] = useState<MyRewards | null>(null);

  useEffect(() => {
    getMyRewards()
      .then(setRewards)
      .catch(() => setRewards(null));
  }, []);

  if (!rewards) return null;

  const { balance, rules } = rewards;
  const points = previewRedeemablePoints(balance, pricePKR, rules);
  const discountPKR = points * rules.pointValuePKR;

  const muted = tone === "dark" ? "text-white/70" : "text-muted";
  const strong = tone === "dark" ? "text-white" : "text-ink";

  if (points === 0) {
    return (
      <p className={`text-xs ${muted}`}>
        You have {balance} reward points.{" "}
        {balance < rules.minPointsToRedeem
          ? `Collect ${rules.minPointsToRedeem} to start using them.`
          : ""}{" "}
        <Link href="/player/rewards" className="underline">
          View rewards
        </Link>
      </p>
    );
  }

  return (
    <label
      className={`flex items-start gap-3 rounded-2xl border p-3 ${
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      } ${tone === "dark" ? "border-white/20 bg-white/10" : "border-line bg-mist/40"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked, discountPKR)}
        className="mt-1 h-4 w-4 accent-forest"
      />
      <span className="text-sm">
        <span className={`font-semibold ${strong}`}>
          Use {points} points: Rs {discountPKR.toLocaleString()} off
        </span>
        <span className={`block text-xs ${muted}`}>
          You have {balance} points. Points can cover up to{" "}
          {rules.maxDiscountPercent}% of the price.
        </span>
      </span>
    </label>
  );
}
