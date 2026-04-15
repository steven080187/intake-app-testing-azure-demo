import { getStorageDebugInfo, listJson, putJson } from './_lib/storage.js';

export default async function handler(req, res) {
  try {
    const key = 'patients/_smoketest/system/patient.json';

    const payload = {
      patientGuid: '_smoketest',
      createdAt: new Date().toISOString(),
      note: 'blob write/read ok'
    };

    await putJson(
      key,
      payload,
      {
        addRandomSuffix: false
      }
    );

    const result = await listJson('patients/_smoketest/');

    res.status(200).json({
      ok: true,
      storage: getStorageDebugInfo(),
      wrote: key,
      found: result.map((blob) => blob.pathname)
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      error: err.message
    });
  }
}
