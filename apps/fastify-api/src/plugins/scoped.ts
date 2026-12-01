import type { FastifyPluginAsync } from "fastify";

const scopedPlugin: FastifyPluginAsync = async (app) => {
  app.decorate("secret", "inside-only");

  app.get("/inside", async () => ({ hasSecret: app.hasDecorator("secret") }));
};

export default scopedPlugin;