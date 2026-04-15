import { putJson } from "./_lib/storage.js";

export default async function handler(req, res) {
  try {
    const now = new Date().toISOString();
    const patientGuid = crypto.randomUUID();
    const submissionId = crypto.randomUUID();

    // Fake intake payload (safe, no PHI)
    const intake = {
      submissionId,
      patientGuid,
      createdAt: now,
      location: "Van Nuys",
      preferredLanguage: "English",
      substances: ["Methamphetamine"],
      note: "test submission"
    };

    // Store the intake JSON
    await putJson(
      `patients/${patientGuid}/intake/${submissionId}.json`,
      intake
    );

    // Store the patient "index card"
    const patientCard = {
      patientGuid,
      createdAt: now,
      lastSubmissionAt: now,
      lastSubmissionId: submissionId,
      location: intake.location,
      preferredLanguage: intake.preferredLanguage
    };

    await putJson(
      `patients/${patientGuid}/system/patient.json`,
      patientCard
    );

    res.status(200).json({
      ok: true,
      patientGuid,
      submissionId,
      wrote: [
        `patients/${patientGuid}/intake/${submissionId}.json`,
        `patients/${patientGuid}/system/patient.json`
      ]
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err?.message || err) });
  }
}
