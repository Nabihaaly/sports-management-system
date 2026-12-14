
import { getProfile } from "@/services/playerProfile"
import { getApplicationStatus } from "@/services/venueApplication"
import toast from "react-hot-toast"

export async function getHomeRoute(
  role: string,
  fromAccess: boolean = false
): Promise<string> {
  try {

    if (role === "PLAYER") {
      if (!fromAccess) {
        return "/dashboard"
      }

      const { profile } = await getProfile()

      // Skill level and area are mandatory: players who don't have them
      // yet (older profiles) are sent to finish their profile.
      return !profile ||
        !profile.isProfileComplete ||
        !profile.skillLevel ||
        !profile.areaId
        ? "/userProfile"
        : "/dashboard"
    }

    if (role === "OWNER") {
      const result = await getApplicationStatus()

      console.log("Application status response:", result)

      // No application submitted yet
      if (result?.status == null) {
        return "/venueApplication"
      }

      // Application approved
      if (result.status === "APPROVED") {
        return "/venueDashboard"
      }

      // Application pending or rejected
      return "/applicationStatus"
    }

    if (role === "ADMIN") {
      return "/admin"
    }

    toast.error("User role not recognized")
  } catch (error) {
    console.error("Error while determining home route:", error)
  }

  return "/"
}
