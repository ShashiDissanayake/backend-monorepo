import fp from "fastify-plugin";

// fp() makes this hook apply to EVERY route in the app
export default fp(
  async (app) => {
    app.addHook("onSend", async (_request, reply, payload) => {
      reply.header("X-Response-Time", `${reply.elapsedTime.toFixed(2)}ms`);
      return payload;
    });
  },
  { name: "response-time" }
);