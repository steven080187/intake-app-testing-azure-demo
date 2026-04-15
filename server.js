import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const apiDir = path.join(__dirname, "api");

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));
app.use(express.static(__dirname, { index: false }));

app.get("/", (_req, res) => {
  res.redirect("/intake.html");
});

async function resolveHandler(apiName) {
  const modulePath = path.join(apiDir, `${apiName}.js`);
  await fs.access(modulePath);
  const mod = await import(`file://${modulePath}`);
  if (typeof mod.default !== "function") {
    throw new Error(`API module ${apiName} does not export a default handler`);
  }
  return mod.default;
}

app.all("/api/:name", async (req, res) => {
  try {
    const handler = await resolveHandler(req.params.name);
    await handler(req, res);
  } catch (error) {
    if (String(error?.message || "").includes("ENOENT")) {
      return res.status(404).json({ ok: false, error: "API route not found" });
    }
    console.error(error);
    if (!res.headersSent) {
      return res.status(500).json({ ok: false, error: String(error?.message || error) });
    }
  }
});

app.use(async (req, res, next) => {
  if (req.method !== "GET") {
    return next();
  }

  const pathname = req.path === "/" ? "/index.html" : req.path;
  const candidate = path.join(__dirname, pathname);

  try {
    await fs.access(candidate);
    res.sendFile(candidate);
  } catch {
    next();
  }
});

app.use((_req, res) => {
  res.status(404).send("Not found");
});

app.listen(port, () => {
  console.log(`Intake app server listening on ${port}`);
});
