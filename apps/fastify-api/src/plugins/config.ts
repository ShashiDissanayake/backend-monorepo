import fp from "fastify-plugin";

// Tell TypeScript that app.config exists
declare module "fastify" {
  interface FastifyInstance {
    config: { appName: string; version: string };
  }
}

// fp() makes this decorator visible to the whole app
export default fp(async (app) => {
  app.decorate("config", { appName: "Tour API", version: "0.1.0" });
});