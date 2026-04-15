import { getJson, listJson } from "./_lib/storage.js";

export default async function handler(req, res) {
  try {
    const patientGuid = req.query.patientGuid;
    if (!patientGuid) {
      return res.status(400).json({ ok: false, error: "Missing patientGuid" });
    }

    // Read patient card JSON (private)
    const patientCardPath = `patients/${patientGuid}/system/patient.json`;
    const patientCardResult = await getJson(patientCardPath);

    if (!patientCardResult || patientCardResult.statusCode !== 200) {
      return res.status(404).json({ ok: false, error: "patient.json not found" });
    }

    const patientCard = patientCardResult.json;

    // List submissions
    const intakeList = await listJson(`patients/${patientGuid}/intake/`);

    const submissions = intakeList
      .filter((b) => b.pathname.endsWith(".json"))
      .map((b) => {
        const filename = b.pathname.split("/").pop();
        const submissionId = filename?.replace(".json", "") ?? "";
        return {
          submissionId,
          pathname: b.pathname,
          uploadedAt: b.uploadedAt || null,
        };
      })
      .sort((a, b) => (b.uploadedAt || "").localeCompare(a.uploadedAt || ""));

    // Load latest intake JSON (optional but useful)
    let latestSubmission = null;
    if (submissions.length > 0) {
      const latestPath = submissions[0].pathname;
      const latestResult = await getJson(latestPath);

      if (latestResult?.statusCode === 200) {
        latestSubmission = {
          submissionId: submissions[0].submissionId,
          uploadedAt: submissions[0].uploadedAt,
          intake: latestResult.json,
        };
      }
    }

    res.status(200).json({
      ok: true,
      patientGuid,
      patientCard,
      submissions,
      latestSubmission,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
