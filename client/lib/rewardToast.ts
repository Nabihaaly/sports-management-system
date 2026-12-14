import toast from "react-hot-toast";

import { EarnedReward } from "@/services/rewards";

// "You earned 15 points" (+ level up) after a paid booking
export const showEarnedToast = (reward?: EarnedReward | null) => {
  if (!reward) return;

  const tier = reward.tier.charAt(0) + reward.tier.slice(1).toLowerCase();

  toast.success(
    reward.tierChanged
      ? `You earned ${reward.points} points and reached ${tier} level!`
      : `You earned ${reward.points} reward points!`,
    { icon: "🏆" }
  );
};
