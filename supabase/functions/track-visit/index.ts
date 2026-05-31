import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
}

const BOT_PATTERNS = [
  'facebookexternalhit', 'meta-externalagent', 'googlebot', 'adsbot-google',
  'bingbot', 'python-requests', 'axios', 'curl', 'headlesschrome', 'phantomjs',
  'puppeteer', 'playwright', 'selenium',
]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const adminClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  const { slug, source } = await req.json()
  const ua = (req.headers.get('user-agent') ?? '').toLowerCase()
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? ''

  const { data: page } = await adminClient
    .from('landing_pages')
    .select('id, owner_id')
    .eq('slug', slug)
    .eq('status', 'active')
    .single()

  if (!page) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    })
  }

  const matchedBot = BOT_PATTERNS.find((b) => ua.includes(b))
  const isBot = !!matchedBot || /bot|crawler|spider/i.test(ua) || ua.length < 20

  const device = /mobile|android|iphone|ipad/i.test(ua)
    ? 'Mobile'
    : /tablet/i.test(ua)
    ? 'Tablet'
    : 'Desktop'

  await adminClient.from('visits').insert({
    page_id: page.id,
    owner_id: page.owner_id,
    ip_address: ip || null,
    user_agent: ua,
    kind: isBot ? 'bot' : 'human',
    bot_name: matchedBot ?? null,
    source: source ?? null,
    device,
  })

  return new Response(JSON.stringify({ ok: true, is_bot: isBot, device }), {
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
})
