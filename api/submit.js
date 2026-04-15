import { randomUUID } from "node:crypto";
import { query } from "./_lib/db.js";

export const config = {
  api: { bodyParser: { sizeLimit: "5mb" } }
};

function safeStr(value) {
  return value === null || value === undefined ? "" : String(value);
}

function findField(obj, needles) {
  if (!obj || typeof obj !== "object") return "";
  for (const [key, value] of Object.entries(obj)) {
    if (!safeStr(value).trim()) continue;
    const lowered = key.toLowerCase();
    if (needles.some((needle) => lowered.includes(needle))) return safeStr(value);
  }
  return "";
}

function normalizeDate(value, fallbackIso) {
  const raw = safeStr(value).trim();
  if (!raw) return fallbackIso.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return fallbackIso.slice(0, 10);
  return parsed.toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const submissionId = randomUUID();
    const patientId = payload?.patientGuid || randomUUID();
    const now = new Date().toISOString();

    const sections = payload?.sections || {};
    const intake = sections?.intake || {};
    const intakeFields = intake?.fields || {};
    const intakeRadios = intake?.radios || {};

    const fullName = safeStr(
      payload?.patient?.fullName ||
      intakeFields["s5::Full legal name"] ||
      findField(intakeFields, ["full legal name", "legal name", "full name"])
    ).trim();
    const location = safeStr(intakeRadios?.location || "").trim() || null;
    const intakeDate = normalizeDate(payload?.meta?.submittedAt || now, now);
    const dob = safeStr(payload?.patient?.dob || findField(intakeFields, ["date of birth", "dob"])).trim() || null;
    const phone = safeStr(payload?.patient?.phone || findField(intakeFields, ["cell phone", "phone", "mobile"])).trim() || null;
    const email = safeStr(findField(intakeFields, ["email"])).trim() || null;

    await query(
      `insert into public.patients (
        id,
        full_name,
        status,
        location,
        intake_date,
        flags,
        created_at,
        updated_at
      ) values ($1, $2, $3, $4, $5, $6, $7, $8)
      on conflict (id) do update set
        full_name = excluded.full_name,
        location = excluded.location,
        intake_date = excluded.intake_date,
        updated_at = excluded.updated_at`,
      [
        patientId,
        fullName || null,
        "new",
        location,
        intakeDate,
        "{}",
        now,
        now,
      ]
    );

    const intakeRows = await query(
      `insert into public.intake_submissions (
        id,
        patient_id,
        submission_id,
        status,
        raw_json_path,
        raw_json,
        pdf_path,
        submitted_full_name,
        submitted_dob,
        submitted_phone,
        submitted_email,
        submitted_location,
        created_at,
        updated_at
      ) values (
        $1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12, $13, $14
      )
      returning id`,
      [
        randomUUID(),
        patientId,
        submissionId,
        "received",
        `azure-demo-inline://${submissionId}.json`,
        JSON.stringify(payload),
        null,
        fullName || null,
        dob,
        phone,
        email,
        location,
        now,
        now,
      ]
    );

    return res.status(200).json({
      ok: true,
      patientGuid: patientId,
      submissionId,
      intake_submission_id: intakeRows[0]?.id ?? null,
      wrote: {
        patientIntakePath: `azure-demo-inline://${submissionId}.json`,
      },
    });
  } catch (error) {
    console.error("intake azure demo submit error:", error);
    return res.status(500).json({
      ok: false,
      error: String(error?.message || error),
    });
  }
}
