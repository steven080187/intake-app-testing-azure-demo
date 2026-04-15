import { getJson, putJson } from "./_lib/storage.js";

export const config = {
  api: { bodyParser: { sizeLimit: "5mb" } }
};

function pickFirst(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return "";
}

function findFieldValueByKeyContains(obj, needles) {
  // obj is usually intake.fields; needles is array like ["language", "preferred language"]
  if (!obj || typeof obj !== "object") return "";
  const entries = Object.entries(obj);
  for (const [k, v] of entries) {
    if (v === undefined || v === null || String(v).trim() === "") continue;
    const key = String(k).toLowerCase();
    if (needles.some(n => key.includes(n))) return v;
  }
  return "";
}

async function tryReadPatientCard(patientGuid) {
  try {
    const result = await getJson(`patients/${patientGuid}/system/patient.json`);
    if (result.statusCode !== 200) return null;
    return result.json;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body) : req.body;

    const createdAt = new Date().toISOString();
    const submissionId = crypto.randomUUID();

    // Reuse a patientGuid if the UI supplies one; otherwise create new
    const patientGuid =
      pickFirst(
        payload?.patientGuid,
        payload?.data?.patientGuid,
        payload?.patient?.patientGuid
      ) || crypto.randomUUID();

    // This is the exact “record” your admin packet renderer expects
    const record = {
      id: submissionId,
      createdAt,
      data: payload
    };

    // Legacy path (keep your old Submissions view alive)
    const submissionsPath = `submissions/${createdAt}_${submissionId}.json`;
    await putJson(submissionsPath, record, {
      contentType: "application/json",
      addRandomSuffix: false
    });

    // New patient database path
    const patientIntakePath = `patients/${patientGuid}/intake/${submissionId}.json`;
    await putJson(patientIntakePath, record, {
      contentType: "application/json",
      addRandomSuffix: false
    });

    // Pull likely spots for intake fields
    const sections = payload?.sections || payload?.data?.sections || {};
    const intake = sections?.intake || {};
    const intakeFields = intake?.fields || {};
    const intakeRadios = intake?.radios || {};

    // Name: try patient.fullName first (your packet renderer uses this)
    const displayName = pickFirst(
      payload?.patient?.fullName,
      payload?.data?.patient?.fullName,
      intakeFields?.["legal name"],
      intakeFields?.["Legal name"],
      findFieldValueByKeyContains(intakeFields, ["legal name", "full name", "name"])
    );

    // Location: try radios/fields, then fallback
    const location = pickFirst(
      payload?.location,
      intakeRadios?.location,
      intakeFields?.location,
      findFieldValueByKeyContains(intakeFields, ["location", "site"]),
      "Unknown"
    );

    // Preferred language: your keys vary, so we search
    const preferredLanguage = pickFirst(
      payload?.preferredLanguage,
      intakeRadios?.language,
      intakeFields?.language,
      findFieldValueByKeyContains(intakeFields, ["preferred language", "language"]),
      "Unknown"
    );

    // Preserve createdAt if patient already exists
    const existingCard = await tryReadPatientCard(patientGuid);

    const patientCard = {
      patientGuid,
      createdAt: existingCard?.createdAt || createdAt,
      lastSubmissionAt: createdAt,
      lastSubmissionId: submissionId,
      location,
      preferredLanguage,
      status: "Active",

      // For demo/testing only. For real PHI mode later, remove this.
      ...(displayName ? { displayName } : {})
    };

    await putJson(`patients/${patientGuid}/system/patient.json`, patientCard, {
      contentType: "application/json",
      addRandomSuffix: false
    });

    return res.status(200).json({
      ok: true,
      patientGuid,
      submissionId,
      wrote: {
        submissionsPath,
        patientIntakePath,
        patientCardPath: `patients/${patientGuid}/system/patient.json`
      }
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
}
