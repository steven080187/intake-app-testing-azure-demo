# Intake App Setup Instructions

## Architecture Overview

- **Frontend**: Static HTML + vanilla JavaScript + CSS
- **Backend**: Vercel Serverless Functions (Node.js)
- **Storage**: Vercel Blob (for JSON/PDF files)
- **Database**: Supabase Postgres (metadata spine)

The browser submits intake data which:
1. Gets uploaded to Vercel Blob storage
2. Metadata is then saved to Supabase via `/api/intakes` endpoint
3. Browser never talks directly to Supabase (serverless function uses service role key)

---

## Prerequisites

1. **Node.js** (v18 or higher)
2. **Vercel CLI** - Install globally:
   ```bash
   npm install -g vercel
   ```
3. **Supabase account** with a project created
4. **Vercel Blob** storage configured in your Vercel project

---

## Database Setup

### 1. Create Supabase Table

Run this SQL in your Supabase SQL Editor:

```sql
CREATE TABLE public.intake_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'received',
  submitted_full_name TEXT,
  submitted_dob TEXT,
  submitted_phone TEXT,
  submitted_email TEXT,
  submitted_location TEXT,
  raw_json_path TEXT,
  pdf_path TEXT,
  raw_json JSONB
);

-- Create index for faster queries
CREATE INDEX idx_intake_submissions_created_at ON public.intake_submissions(created_at DESC);
CREATE INDEX idx_intake_submissions_status ON public.intake_submissions(status);
CREATE INDEX idx_intake_submissions_location ON public.intake_submissions(submitted_location);

-- Enable Row Level Security (optional, for additional security)
ALTER TABLE public.intake_submissions ENABLE ROW LEVEL SECURITY;

-- Create policy to allow service role to insert/select
CREATE POLICY "Service role can manage intake_submissions"
  ON public.intake_submissions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
```

### 2. Get Supabase Credentials

From your Supabase project settings:
- **Project URL**: `https://your-project.supabase.co`
- **Service Role Key**: Found in Settings > API > Project API keys > `service_role` (secret)

⚠️ **Important**: Never expose the service role key to the browser. Only use it in serverless functions.

---

## Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

This installs:
- `@supabase/supabase-js` - Supabase client library
- `@vercel/blob` - Vercel Blob storage client

### 2. Create Environment File

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` and fill in your credentials:

```env
# Vercel Blob Storage
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxxxx

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...your_service_role_key

# API Security (generate a secure random string)
INTAKE_API_KEY=your_secure_random_key_here
```

**Generate a secure API key:**
```bash
# On macOS/Linux:
openssl rand -base64 32

# Or use Node.js:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### 3. Link to Vercel Project (Optional)

If you want to use Vercel's environment:

```bash
vercel link
```

Follow the prompts to link to your Vercel project.

### 4. Run Development Server

```bash
vercel dev
```

This starts the local development server with serverless function support.

The app will be available at: `http://localhost:3000`

### 5. Configure Client-Side API Key (for testing)

Open browser console on any page and set the API key in localStorage:

```javascript
localStorage.setItem('intakeApiKey', 'your_secure_random_key_here');
```

This matches the `INTAKE_API_KEY` in your `.env` file.

---

## Testing the Integration

### 1. Test the `/api/intakes` Endpoint Directly

```bash
curl -X POST http://localhost:3000/api/intakes \
  -H "Content-Type: application/json" \
  -H "x-intake-api-key: your_secure_random_key_here" \
  -d '{
    "submitted_full_name": "John Doe",
    "submitted_dob": "1990-01-01",
    "submitted_phone": "555-1234",
    "submitted_email": "john@example.com",
    "submitted_location": "Van Nuys",
    "raw_json_path": "test/path.json",
    "pdf_path": "",
    "raw_json": {"test": true}
  }'
```

Expected response:
```json
{
  "ok": true,
  "intake_submission_id": "123e4567-e89b-12d3-a456-426614174000"
}
```

### 2. Test Full Intake Submission

1. Navigate to `http://localhost:3000/index.html`
2. Complete the intake form
3. Complete all consent forms
4. On the final page, click "Submit and Finish"
5. Check your Supabase table to verify the record was created

### 3. Verify in Supabase

Go to Supabase > Table Editor > `intake_submissions` to see the new record.

---

## Production Deployment

### 1. Deploy to Vercel

```bash
vercel --prod
```

### 2. Set Environment Variables in Vercel

Go to your Vercel project settings:
- Settings > Environment Variables

Add these variables:
- `BLOB_READ_WRITE_TOKEN`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `INTAKE_API_KEY`

Make sure to set them for **Production** environment.

### 3. Configure Production API Key

After deployment, you need to configure the production client to use the API key.

**Option A**: Hardcode in the app (less secure, simpler)
Edit `submit.js` line 146:
```javascript
const intakeApiKey = 'your_production_api_key';
```

**Option B**: Use a configuration endpoint
Create `/api/config.js`:
```javascript
export default function handler(req, res) {
  res.json({ intakeApiKey: process.env.INTAKE_API_KEY });
}
```

Then fetch it on app load (only expose if behind auth).

**Option C**: Keep in localStorage (requires manual setup per browser)
```javascript
localStorage.setItem('intakeApiKey', 'production_key');
```

### 4. Redeploy

```bash
vercel --prod
```

---

## Security Considerations

1. **Service Role Key**: Never expose this in client-side code. Only use in serverless functions.

2. **INTAKE_API_KEY**: This protects the `/api/intakes` endpoint. Use a strong random value (32+ bytes).

3. **HTTPS Only**: Ensure production deployment uses HTTPS (Vercel does this by default).

4. **Rate Limiting**: Consider adding rate limiting to prevent abuse:
   - Use Vercel's built-in rate limiting
   - Or implement custom rate limiting in the serverless function

5. **Input Validation**: The serverless function accepts all fields as-is. Consider adding validation for:
   - Email format
   - Phone format
   - Date format (DOB)

---

## Troubleshooting

### Error: "Unauthorized"
- Check that `x-intake-api-key` header matches `INTAKE_API_KEY` environment variable
- Verify localStorage contains the correct key: `localStorage.getItem('intakeApiKey')`

### Error: "Database error"
- Verify Supabase credentials are correct
- Check that the `intake_submissions` table exists
- Ensure service role has permissions to insert

### Error: "Server configuration error"
- Verify all environment variables are set in `.env` (local) or Vercel dashboard (production)
- Restart `vercel dev` after changing `.env`

### Supabase Insert Silent Failure
- Check browser console for warnings
- Verify the table schema matches expected fields
- Check Supabase logs in Dashboard > Logs

---

## API Reference

### POST `/api/intakes`

Saves intake submission metadata to Supabase.

**Headers:**
- `Content-Type: application/json`
- `x-intake-api-key: <your-api-key>`

**Request Body:**
```json
{
  "submitted_full_name": "string",
  "submitted_dob": "string (YYYY-MM-DD)",
  "submitted_phone": "string",
  "submitted_email": "string",
  "submitted_location": "string",
  "raw_json_path": "string (blob path)",
  "pdf_path": "string (blob path)",
  "raw_json": { /* full payload */ }
}
```

**Response (200 OK):**
```json
{
  "ok": true,
  "intake_submission_id": "uuid"
}
```

**Error Responses:**
- `401 Unauthorized` - Missing or invalid API key
- `405 Method Not Allowed` - Not a POST request
- `500 Internal Server Error` - Database or server error

---

## File Structure

```
Intake-App-Testing/
├── api/
│   ├── intakes.js          # NEW: Supabase integration endpoint
│   ├── submit.js           # Existing: Blob upload handler
│   └── ...
├── submit.js               # UPDATED: Calls /api/intakes after Blob upload
├── final.html              # Submission completion page
├── .env                    # Local environment variables (create from .env.example)
├── .env.example            # Template for environment variables
├── package.json            # UPDATED: Added @supabase/supabase-js
└── SETUP.md                # This file
```

---

## Next Steps

1. ✅ Create Supabase table
2. ✅ Install dependencies (`npm install`)
3. ✅ Configure `.env` file
4. ✅ Run `vercel dev` and test locally
5. ✅ Deploy to production with `vercel --prod`
6. ✅ Set production environment variables
7. Configure production API key delivery method
8. Test end-to-end submission in production

---

## Support

For issues or questions:
1. Check the Troubleshooting section above
2. Review Vercel function logs: `vercel logs`
3. Check Supabase logs in Dashboard > Logs
4. Verify environment variables are set correctly