import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
}

async function sha256(value: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(value)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const body = await req.json()
  const {
    page_id,
    event_name,
    event_id,
    user_data = {},
    custom_data,
    event_source_url,
  } = body

  const { data: pixelRows } = await adminClient
    .from('pixels')
    .select('id, pixel_id')
    .eq('page_id', page_id)
    .eq('is_active', true)

  if (!pixelRows?.length) {
    return new Response(JSON.stringify({ ok: false, reason: 'no pixel' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }

  const results = []
  for (const pixelRow of pixelRows) {
    const { data: secret } = await adminClient
      .from('pixel_secrets')
      .select('capi_token, test_event_code')
      .eq('pixel_id', pixelRow.id)
      .maybeSingle()

    if (!secret?.capi_token) continue

    const hashedUserData: Record<string, string | undefined> = {}
    if (user_data.email) hashedUserData.em = await sha256(user_data.email.trim().toLowerCase())
    if (user_data.phone) hashedUserData.ph = await sha256(user_data.phone.replace(/\D/g, ''))
    if (user_data.firstName) hashedUserData.fn = await sha256(user_data.firstName.trim().toLowerCase())
    if (user_data.lastName) hashedUserData.ln = await sha256(user_data.lastName.trim().toLowerCase())
    if (user_data.city) hashedUserData.ct = await sha256(user_data.city.trim().toLowerCase())
    if (user_data.state) hashedUserData.st = await sha256(user_data.state.trim().toLowerCase())
    if (user_data.zip) hashedUserData.zp = await sha256(user_data.zip.trim())
    if (user_data.client_ip_address) hashedUserData.client_ip_address = user_data.client_ip_address
    if (user_data.client_user_agent) hashedUserData.client_user_agent = user_data.client_user_agent
    if (user_data.fbc) hashedUserData.fbc = user_data.fbc
    if (user_data.fbp) hashedUserData.fbp = user_data.fbp

    const payload: Record<string, unknown> = {
      data: [
        {
          event_name,
          event_time: Math.floor(Date.now() / 1000),
          event_id,
          event_source_url,
          user_data: hashedUserData,
          custom_data,
        },
      ],
    }
    if (secret.test_event_code) payload.test_event_code = secret.test_event_code

    const url = `https://graph.facebook.com/v19.0/${pixelRow.pixel_id}/events?access_token=${secret.capi_token}`
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    results.push({ pixel_id: pixelRow.pixel_id, status: res.status })
  }

  return new Response(JSON.stringify({ ok: true, results }), {
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
})
