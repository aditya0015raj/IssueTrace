import { defineConfig, loadEnv } from "vite";
import analyze from "./api/analyze.js";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [
      {
        name: "local-api",
        configureServer(server) {
          server.middlewares.use("/api/analyze", async (req, res) => {
            res.status = (n) => {
              res.statusCode = n;
              return res;
            };
            res.json = (x) => {
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(x));
            };
            let raw = "";
            for await (const chunk of req) {
              raw += chunk;
              if (raw.length > 60000) return res.status(413).end();
            }
            try {
              req.body = JSON.parse(raw || "{}");
            } catch {
              return res.status(400).end();
            }
            await analyze(req, res);
          });
        },
      },
    ],
  };
});
