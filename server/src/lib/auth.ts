import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL!;

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
  connectionTimeoutMillis: 30000,
  idleTimeoutMillis: 60000,
  max: 5,
});


const prisma = new PrismaClient({
  adapter,
});

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql", // or "mysql", "postgresql", ...etc
    }),

  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "PLAYER",
      },
    },
  },

   emailAndPassword: { 
    enabled: true, 
  }, 

  // CLIENT_URL: the deployed frontend (e.g. https://khiladino1.vercel.app).
  // AUTH_URL: where the browser reaches auth. In production that is the
  // frontend too, because the frontend forwards /api/auth to this server.
  trustedOrigins: [process.env.CLIENT_URL || "http://localhost:3000"],

  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.AUTH_URL || process.env.CLIENT_URL || "http://localhost:3001",
});