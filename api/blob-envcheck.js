import { getStorageDebugInfo } from "./_lib/storage.js";

export default async function handler(req, res) {
  res.status(200).json({
    ok: true,
    storage: getStorageDebugInfo(),
  });
}
