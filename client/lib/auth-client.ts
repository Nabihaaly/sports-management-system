import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // No baseURL: auth lives on this site at /api/auth (Next forwards it to
  // the backend), so the login cookie is always first-party.

  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: "string",
          input: false,     // signup pe user ye nahi bhej sakta
        },
      },
    }),
  ],
});

