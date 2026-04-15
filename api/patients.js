import { getJson, listJson } from "./_lib/storage.js";

export default async function handler(req, res) {
  try {
    // List all blobs under patients/ so we can discover patientGuids
    const result = await listJson("patients/");

    const guids = Array.from(
      new Set(
        result
          .map((b) => b.pathname.split("/")[1])
          .filter((x) => x && x !== "_smoketest")
      )
    );

    // For each patientGuid, read system/patient.json
    const patients = [];
    for (const patientGuid of guids) {
      const cardPath = `patients/${patientGuid}/system/patient.json`;
      try {
        const result = await getJson(cardPath);
        if (result.statusCode === 200) {
          patients.push(result.json);
        } else {
          patients.push({ patientGuid, error: "missing patient.json" });
        }
      } catch {
        patients.push({ patientGuid, error: "failed to read patient.json" });
      }
    }

    // Sort most recent first (by lastSubmissionAt if present)
    patients.sort((a, b) =>
      String(b.lastSubmissionAt || "").localeCompare(String(a.lastSubmissionAt || ""))
    );

    res.status(200).json({
      ok: true,
      count: patients.length,
      patients
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
