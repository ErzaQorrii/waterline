import { initTRPC, TRPCError } from "@trpc/server";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { ZodError, z } from "zod";
import type * as schema from "../db/schema";

export type Db = DrizzleD1Database<typeof schema>;

export interface TrpcContext {
  db: Db;
  deviceId: string | null;
  waitUntil: (promise: Promise<unknown>) => void;
}

const t = initTRPC.context<TrpcContext>().create({
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        fieldErrors: error.cause instanceof ZodError ? z.flattenError(error.cause).fieldErrors : null,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

export const deviceProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.deviceId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Missing device id. Reload the page and try again." });
  }
  return next({ ctx: { ...ctx, deviceId: ctx.deviceId } });
});
