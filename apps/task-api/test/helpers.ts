import type { InjectOptions } from "fastify";
import { buildApp } from "../src/app.js";
import { client } from "../src/db/client.js";

export type App = Awaited<ReturnType<typeof buildApp>>;

// One app for the whole run: the DB pool is a module singleton and
// app.close() ends it, so it is closed only once (global afterAll in setup.ts)
let appPromise: Promise<App> | undefined;
export const getApp = () => (appPromise ??= buildApp().then(async (app) => (await app.ready(), app)));

export async function closeApp() {
  if (appPromise) await (await appPromise).close(); // onClose hook ends the pool
  else await client.end();
}

// Every test starts from empty tables
export async function resetDb() {
  await client`TRUNCATE users, tasks RESTART IDENTITY CASCADE`;
}

// Rate limits are per IP and kept in memory for the whole run. A fresh fake
// IP per request keeps tests independent; pass `ip` to reuse one on purpose.
let ipCounter = 0;
export const nextIp = () => {
  ipCounter++;
  return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
};

type Req = {
  method: InjectOptions["method"];
  url: string;
  token?: string;
  body?: unknown;
  ip?: string;
};

export async function request({ method, url, token, body, ip }: Req) {
  const app = await getApp();
  return app.inject({
    method,
    url,
    remoteAddress: ip ?? nextIp(),
    headers: token ? { authorization: `Bearer ${token}` } : {},
    ...(body === undefined ? {} : { payload: body as InjectOptions["payload"] }),
  });
}

export const PASSWORD = "correct-horse-battery";

export async function register(email: string, password = PASSWORD) {
  return request({ method: "POST", url: "/auth/register", body: { email, password } });
}

export async function login(email: string, password = PASSWORD, ip?: string) {
  return request({ method: "POST", url: "/auth/login", body: { email, password }, ip });
}

// Registers + logs in, returns the user id and access token
export async function createUser(email: string) {
  const reg = await register(email);
  if (reg.statusCode !== 201) throw new Error(`register failed: ${reg.statusCode} ${reg.body}`);
  const res = await login(email);
  if (res.statusCode !== 200) throw new Error(`login failed: ${res.statusCode} ${res.body}`);
  return { id: reg.json<{ id: string }>().id, token: res.json<{ accessToken: string }>().accessToken };
}

export type TaskBody = {
  id: string;
  title: string;
  description: string;
  status: "todo" | "in_progress" | "done";
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

export async function createTask(token: string, body: Record<string, unknown> = { title: "Write tests" }) {
  const res = await request({ method: "POST", url: "/tasks", token, body });
  if (res.statusCode !== 201) throw new Error(`create failed: ${res.statusCode} ${res.body}`);
  return res.json<TaskBody>();
}

// Polls until `check` returns a value (not undefined) or the timeout passes.
// Used for fire-and-forget work, instead of a fixed sleep.
export async function waitFor<T>(check: () => T | undefined, timeoutMs = 2000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`waitFor: condition not met within ${timeoutMs} ms`);
    await Bun.sleep(20);
  }
}
