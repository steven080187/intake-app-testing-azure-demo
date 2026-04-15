import { getJson, putJson } from "./_lib/storage.js";

function safeStr(x){ return (x === null || x === undefined) ? "" : String(x); }

function pickFirst(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null && safeStr(v).trim() !== "") return v;
  }
  return "";
}

function findFieldValueByKeyContains(obj, needles) {
  if (!obj || typeof obj !== "object") return "";
  for (const [k, v] of Object.entries(obj)) {
    if (!safeStr(v).trim()) continue;
    const key = String(k).toLowerCase();
    if (needles.some(n => key.includes(n))) return v;
  }
  return "";
}

export default async function handler(req, res) {

  // Sanitize GUID (kills accidental backslashes and junk)
  const raw = req.query.patientGuid;
  const patientGuid = String(raw || "")
    .trim()
    .replace(/\\/g, "")
    .replace(/[^0-9a-fA-F-]/g, "");

  if (!patientGuid) {
    return res.status(400).json({ ok: false, error: "Missing or invalid patientGuid" });
  }

  try {

    // 1) Load patient card
    const cardPath = `patients/${patientGuid}/system/patient.json`;

    const cardRes = await getJson(cardPath);
    if (!cardRes || cardRes.statusCode !== 200) {
      return res.status(404).json({ ok: false, error: "Patient card not found", cardPath });
    }

    const card = cardRes.json;

    const lastSubmissionId = card?.lastSubmissionId;
    if (!lastSubmissionId) {
      return res.status(400).json({
        ok: false,
        error: "Patient card missing lastSubmissionId",
        patientCard: card
      });
    }

    // 2) Load latest intake file directly
    const intakePath = `patients/${patientGuid}/intake/${lastSubmissionId}.json`;

    const intakeRes = await getJson(intakePath);
    if (!intakeRes || intakeRes.statusCode !== 200) {
      return res.status(404).json({ ok: false, error: "Latest intake not found", intakePath });
    }

    const latestRecord = intakeRes.json;

    // 3) Extract fields
    const payload = latestRecord?.data || {};
    const sections = payload?.sections || payload?.data?.sections || {};
    const intake = sections?.intake || {};
    const intakeFields = intake?.fields || {};
    const intakeRadios = intake?.radios || {};

    const displayName = pickFirst(
      payload?.patient?.fullName,
      payload?.data?.patient?.fullName,
      intakeFields?.["s5::Full legal name"],
      intakeFields?.["Full legal name"],
      findFieldValueByKeyContains(intakeFields, ["full legal name", "legal name", "full name", "name"])
    );

    const location = pickFirst(
      intakeRadios?.location,
      card?.location,
      findFieldValueByKeyContains(intakeFields, ["location", "site"]),
      "Unknown"
    );

    const preferredLanguage = pickFirst(
      intakeRadios?.language,
      card?.preferredLanguage,
      findFieldValueByKeyContains(intakeFields, ["preferred language", "language"]),
      "Unknown"
    );

    // 4) Write repaired card (OVERWRITE ENABLED)
    const repaired = {
      patientGuid,
      createdAt: card?.createdAt || latestRecord?.createdAt || new Date().toISOString(),
      lastSubmissionAt: latestRecord?.createdAt || card?.lastSubmissionAt || new Date().toISOString(),
      lastSubmissionId: latestRecord?.id || lastSubmissionId,
      location,
      preferredLanguage,
      status: card?.status || "Active",
      ...(displayName ? { displayName } : {})
    };

    await putJson(cardPath, repaired, {
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true
    });

    return res.status(200).json({
      ok: true,
      repaired: true,
      patientGuid,
      intakePath,
      displayName: repaired.displayName || null,
      patientCard: repaired
    });

  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
}
