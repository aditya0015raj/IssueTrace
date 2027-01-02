import scanner from "./api/scan.js";
import handler from "./api/auth.js";
export default {
  worker: { format: "es" },
  plugins: [
    {
      name: "local-auth",
      configureServer(server) {
        for (const [path, fn] of [
          ["/api/auth", handler],
          ["/api/scan", scanner],
        ])
          server.middlewares.use(path, async (req, res) => {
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
              if (raw.length > 12000) return res.status(413).end();
            }
            try {
              req.body = JSON.parse(raw || "{}");
            } catch {
              return res.status(400).end();
            }
            return fn(req, res);
          });
      },
    },
  ],
};
