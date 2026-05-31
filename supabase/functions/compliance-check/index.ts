import { createClient } from 'jsr:@supabase/supabase-js@2'
import { runCompliance } from '../_shared/rules.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response('Unauthorized', { status: 401, headers: corsHeaders })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  )

  const { page_id } = await req.json()

  const { data: page, error } = await supabase
    .from('landing_pages')
    .select('*')
    .eq('id', page_id)
    .single()

  if (error || !page) {
    return new Response('Not found', { status: 404, headers: corsHeaders })
  }

  const { data: { user } } = await supabase.auth.getUser()

  const result = runCompliance({
    headline: page.headline ?? '',
    description: page.description ?? '',
    cta_text: page.cta_text ?? '',
    business_name: page.business_name ?? '',
    benefits: page.benefits ?? [],
    risk_category: page.risk_category ?? 'none',
    show_privacy_link: page.show_privacy_link ?? true,
    show_contact_info: page.show_contact_info ?? true,
  })

  await supabase.from('compliance_checks').insert({
    page_id,
    owner_id: user?.id,
    score: result.score,
    results: result.checks,
  })

  await supabase
    .from('landing_pages')
    .update({ compliance_score: result.score })
    .eq('id', page_id)

  return new Response(JSON.stringify(result), {
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })
})
