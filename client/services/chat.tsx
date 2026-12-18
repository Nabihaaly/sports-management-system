const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

// Sends a message to the assistant (through NestJS, which checks the login
// and forwards it to the Python chatbot).
export async function askChatbot(message: string): Promise<string> {
  const response = await fetch(`${API_URL}/chat`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      Array.isArray(data?.message)
        ? data.message.join(", ")
        : data?.message || "The assistant could not answer. Please try again."
    );
  }

  return data.answer ?? "";
}
