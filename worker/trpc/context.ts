import { drizzle } from "drizzle-orm/d1";
import * as schema from "../db/schema";
import type { Db, TrpcContext } from "./init";

const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createDb(d1: D1Database): Db {
  return drizzle(d1, { schema });
}

export function createContext(env: Env, request: Request, waitUntil: TrpcContext["waitUntil"]): TrpcContext {
  const header = request.headers.get("x-waterline-device");
  return { db: createDb(env.DB), deviceId: header && DEVICE_ID.test(header) ? header.toLowerCase() : null, waitUntil };
}
