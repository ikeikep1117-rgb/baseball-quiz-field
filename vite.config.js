import { defineConfig } from "vite";
export default defineConfig(({ command }) => ({
  server: {
    host: "127.0.0.1",
    fs: {
      deny: [
        ".env*",
        "**/.git/**",
        "**/.local/**",
        "**/data/**",
        "**/server/**",
        "**/.tools/**",
      ],
    },
  },
  plugins:
    command === "serve" && process.env.BQF_TEST === "1" && !process.env.VERCEL
      ? [
          {
            name: "isolated-local-db",
            async configureServer(server) {
              const useFirebase = !!process.env.FIRESTORE_EMULATOR_HOST;
              const db = useFirebase
                ? (await import("./scripts/emulator.js")).emulator()
                : await (await import("./scripts/local.js")).local();
              server.httpServer?.on("close", () =>
                useFirebase ? db.terminate() : db.close(),
              );
              server.middlewares.use("/api/field", async (req, res) => {
                if (
                  !/^127\.0\.0\.1:\d+$/.test(req.headers.host) ||
                  req.headers.origin !== "http://" + req.headers.host ||
                  req.method !== "POST"
                ) {
                  res.statusCode = 403;
                  res.end();
                  return;
                }
                let s = "";
                for await (const chunk of req) s += chunk;
                try {
                  const { service } = await import("./server/service.js");
                  const n = req.headers["x-local-user"] === "2" ? 2 : 1,
                    uid = "00000000-0000-4000-8000-00000000000" + n;
                  if (useFirebase) {
                    const { fireService } =
                      await import("./server/fire-service.js");
                    const value = await fireService(
                      db,
                      { uid, admin: n === 1, fresh: true },
                      JSON.parse(s),
                    );
                    res.setHeader("Content-Type", "application/json");
                    res.end(JSON.stringify(value));
                    return;
                  }
                  await db.query(
                    "insert into auth.users values($1) on conflict do nothing",
                    [uid],
                  );
                  res.setHeader("Content-Type", "application/json");
                  res.end(
                    JSON.stringify(
                      await db.transaction((tx) =>
                        service(
                          tx,
                          { uid, admin: n === 1, fresh: true },
                          JSON.parse(s),
                        ),
                      ),
                    ),
                  );
                } catch (e) {
                  console.error(e.message);
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: e.message }));
                }
              });
            },
          },
        ]
      : [],
  define: {
    __LOCAL_TEST__: JSON.stringify(
      command === "serve" &&
        process.env.BQF_TEST === "1" &&
        !process.env.VERCEL,
    ),
  },
}));
