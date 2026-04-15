import { getJson } from "./_lib/storage.js";

export default async function handler(req, res) {
  const { pathname } = req.query;
  if (!pathname) return res.status(400).json({ ok: false, error: "Missing pathname" });

  try {
    const result = await getJson(pathname);
    if (result.statusCode !== 200) {
      return res.status(404).json({ ok: false, error: "Submission not found" });
    }
    res.status(200).json({ ok: true, submission: result.json });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
}
