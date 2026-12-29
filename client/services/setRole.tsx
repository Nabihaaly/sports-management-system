export async function updateRole(role: string) {
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/setRole`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: role,
      }),
    });

    return await response.json();
  } catch (error) {
    console.error("Error updating player:", error);
    throw error;
  }
}


