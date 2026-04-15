import { createClient } from '@supabase/supabase-js';

export const config = {
  api: { bodyParser: { sizeLimit: '5mb' } }
};

/**
 * Vercel serverless function to save intake metadata to Supabase.
 * 
 * POST /api/intakes
 * Header: x-intake-api-key
 * Body: {
 *   submitted_full_name,
 *   submitted_dob,
 *   submitted_phone,
 *   submitted_email,
 *   submitted_location,
 *   raw_json_path,
 *   pdf_path,
 *   raw_json (full payload)
 * }
 */
export default async function handler(req, res) {
  // Only accept POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  // Validate API key
  const apiKey = req.headers['x-intake-api-key'];
  if (!apiKey || apiKey !== process.env.INTAKE_API_KEY) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  // Validate environment variables
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    console.error('Missing Supabase environment variables');
    return res.status(500).json({ 
      ok: false, 
      error: 'Server configuration error' 
    });
  }

  try {
    // Parse request body
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

    // Extract fields
    const {
      submitted_full_name,
      submitted_dob,
      submitted_phone,
      submitted_email,
      submitted_location,
      raw_json_path,
      pdf_path,
      raw_json
    } = payload;

    // Initialize Supabase client with service role key
    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Insert into intake_submissions table
    const { data, error } = await supabase
      .from('intake_submissions')
      .insert({
        status: 'received',
        submitted_full_name: submitted_full_name || null,
        submitted_dob: submitted_dob || null,
        submitted_phone: submitted_phone || null,
        submitted_email: submitted_email || null,
        submitted_location: submitted_location || null,
        raw_json_path: raw_json_path || null,
        pdf_path: pdf_path || null,
        raw_json: raw_json || null
      })
      .select('id')
      .single();

    if (error) {
      console.error('Supabase insert error:', error);
      return res.status(500).json({ 
        ok: false, 
        error: `Database error: ${error.message}` 
      });
    }

    return res.status(200).json({
      ok: true,
      intake_submission_id: data.id
    });

  } catch (e) {
    console.error('Handler error:', e);
    return res.status(500).json({ 
      ok: false, 
      error: String(e?.message || e) 
    });
  }
}
