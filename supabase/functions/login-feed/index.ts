import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-api-key, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

type LoginEventRow = {
  user_id: string
  college_id: string | null
  college_name: string | null
  district: string | null
  full_name: string | null
  email: string | null
  mobile: string | null
  login_at: string
}

type SubscriberRow = {
  id: string
  client_name: string
  webhook_url: string | null
  webhook_secret: string | null
  active: boolean
  expires_at: string
}

type AdminAuthResult =
  | { ok: true; user: { id: string } }
  | { ok: false; response: Response }

type SubscriberValidation =
  | { ok: true; subscriber: SubscriberRow }
  | { ok: false; response: Response }

const DISTRICT_NAMES: Record<string, string> = {
  TVM: 'Thiruvananthapuram',
  KOL: 'Kollam',
  PAT: 'Pathanamthitta',
  ALA: 'Alappuzha',
  KOT: 'Kottayam',
  IDU: 'Idukki',
  ERN: 'Ernakulam',
  THR: 'Thrissur',
  PAL: 'Palakkad',
  MAL: 'Malappuram',
  KOZ: 'Kozhikode',
  WAY: 'Wayanad',
  KAN: 'Kannur',
  KAS: 'Kasargode',
}

function displayDistrict(district: string | null) {
  if (!district) return null
  return DISTRICT_NAMES[district.toUpperCase()] || district
}

function oneYearFromNow() {
  const date = new Date()
  date.setUTCFullYear(date.getUTCFullYear() + 1)
  return date.toISOString()
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function errorResponse(message: string, status: number) {
  return jsonResponse({ error: message }, status)
}

function toHex(buffer: ArrayBuffer | Uint8Array) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  return Array.from(bytes).map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256Hex(value: string) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
}

async function hmacSha256Hex(secret: string, value: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(value)))
}

function randomToken(prefix: string) {
  return `${prefix}${toHex(crypto.getRandomValues(new Uint8Array(32)))}`
}

function indiaDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function previousIndiaDateString() {
  const today = indiaDateString()
  const date = new Date(`${today}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

function validateDigestDate(date: string) {
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : null
  if (!parsed || parsed.toISOString().slice(0, 10) !== date) {
    throw new Error('date must use YYYY-MM-DD format')
  }
  if (date >= indiaDateString()) {
    throw new Error('Digest is available only after the respective day has ended in Asia/Kolkata')
  }
}

async function getAuthenticatedUser(req: Request) {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return null

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  })

  const { data, error } = await supabaseUser.auth.getUser()
  if (error || !data.user) return null
  return data.user
}

async function requireAdmin(req: Request, supabaseAdmin: SupabaseClient): Promise<AdminAuthResult> {
  const user = await getAuthenticatedUser(req)
  if (!user) return { ok: false, response: errorResponse('Unauthorized: valid user token required', 401) }

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (error || !profile || profile.role !== 'admin') {
    return { ok: false, response: errorResponse('Forbidden: admin access required', 403) }
  }

  return { ok: true, user }
}

async function validateSubscriber(req: Request, supabaseAdmin: SupabaseClient): Promise<SubscriberValidation> {
  const apiKey = req.headers.get('x-api-key')
  if (!apiKey) return { ok: false, response: errorResponse('Missing x-api-key header', 401) }

  const apiKeyHash = await sha256Hex(apiKey)
  const { data: subscriber, error } = await supabaseAdmin
    .from('login_feed_subscribers')
    .select('id, client_name, webhook_url, webhook_secret, active, expires_at')
    .eq('api_key_hash', apiKeyHash)
    .maybeSingle()

  if (error) throw error
  if (!subscriber || !subscriber.active) return { ok: false, response: errorResponse('Invalid API key', 401) }
  if (new Date(subscriber.expires_at).getTime() <= Date.now()) {
    return { ok: false, response: errorResponse('API key has expired', 401) }
  }

  return { ok: true, subscriber: subscriber as SubscriberRow }
}

async function buildDigest(supabaseAdmin: SupabaseClient, digestDate: string) {
  const { data: events, error } = await supabaseAdmin
    .from('login_events')
    .select('user_id, college_id, college_name, district, full_name, email, mobile, login_at')
    .eq('login_date', digestDate)
    .order('login_at', { ascending: true })

  if (error) throw error

  const consolidated = new Map<string, {
    user_id: string
    college: string | null
    name: string | null
    district: string | null
    email: string | null
    mobile_number: string | null
    first_login_at: string
    last_login_at: string
    login_count: number
  }>()

  for (const event of (events || []) as LoginEventRow[]) {
    const existing = consolidated.get(event.user_id)
    if (existing) {
      existing.last_login_at = event.login_at
      existing.login_count += 1
      continue
    }

    consolidated.set(event.user_id, {
      user_id: event.user_id,
      college: event.college_name,
      name: event.full_name,
      district: displayDistrict(event.district),
      email: event.email,
      mobile_number: event.mobile,
      first_login_at: event.login_at,
      last_login_at: event.login_at,
      login_count: 1,
    })
  }

  const logins = Array.from(consolidated.values())
  return {
    digest_date: digestDate,
    timezone: 'Asia/Kolkata',
    generated_at: new Date().toISOString(),
    summary: {
      total_logins: events?.length || 0,
      unique_users: logins.length,
    },
    logins,
  }
}

async function handleTrackLogin(req: Request, supabaseAdmin: SupabaseClient) {
  const user = await getAuthenticatedUser(req)
  if (!user) return errorResponse('Unauthorized: valid user token required', 401)

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, mobile, college_id')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) throw profileError
  if (!profile) return errorResponse('User profile not found', 404)

  let collegeName: string | null = null
  let district: string | null = null

  if (profile.college_id) {
    const { data: college, error: collegeError } = await supabaseAdmin
      .from('colleges')
      .select('name, district')
      .eq('id', profile.college_id)
      .maybeSingle()

    if (collegeError) throw collegeError
    collegeName = college?.name ?? null
    district = college?.district ?? null
  }

  const { error: insertError } = await supabaseAdmin
    .from('login_events')
    .insert({
      user_id: user.id,
      college_id: profile.college_id,
      college_name: collegeName,
      district,
      full_name: profile.full_name,
      email: profile.email || user.email || null,
      mobile: profile.mobile,
    })

  if (insertError) throw insertError
  return jsonResponse({ success: true })
}

async function handleCreateSubscriber(req: Request, supabaseAdmin: SupabaseClient, body: Record<string, unknown>) {
  const adminResult = await requireAdmin(req, supabaseAdmin)
  if (!adminResult.ok) return adminResult.response

  const clientName = typeof body.client_name === 'string' ? body.client_name.trim() : ''
  const webhookUrl = typeof body.webhook_url === 'string' && body.webhook_url.trim() ? body.webhook_url.trim() : null

  if (!clientName) return errorResponse('client_name is required', 400)
  if (webhookUrl) {
    try {
      const parsed = new URL(webhookUrl)
      if (parsed.protocol !== 'https:') return errorResponse('webhook_url must use HTTPS', 400)
    } catch {
      return errorResponse('webhook_url must be a valid URL', 400)
    }
  }

  const apiKey = randomToken('nss_live_')
  const webhookSecret = webhookUrl ? randomToken('whsec_') : null
  const expiresAt = oneYearFromNow()

  const { data: subscriber, error } = await supabaseAdmin
    .from('login_feed_subscribers')
    .insert({
      client_name: clientName,
      api_key_hash: await sha256Hex(apiKey),
      webhook_url: webhookUrl,
      webhook_secret: webhookSecret,
      expires_at: expiresAt,
      created_by: adminResult.user.id,
    })
    .select('id, client_name, webhook_url, active, expires_at, created_at')
    .single()

  if (error) throw error

  return jsonResponse({
    subscriber,
    api_key: apiKey,
    webhook_secret: webhookSecret,
    notice: 'Store these credentials now. They cannot be retrieved later.',
  }, 201)
}

async function handleRotateSubscriberKey(req: Request, supabaseAdmin: SupabaseClient, body: Record<string, unknown>) {
  const adminResult = await requireAdmin(req, supabaseAdmin)
  if (!adminResult.ok) return adminResult.response

  const subscriberId = typeof body.subscriber_id === 'string' ? body.subscriber_id : ''
  if (!subscriberId) return errorResponse('subscriber_id is required', 400)

  const { data: existing, error: fetchError } = await supabaseAdmin
    .from('login_feed_subscribers')
    .select('id, webhook_url')
    .eq('id', subscriberId)
    .maybeSingle()

  if (fetchError) throw fetchError
  if (!existing) return errorResponse('Subscriber not found', 404)

  const apiKey = randomToken('nss_live_')
  const webhookSecret = existing.webhook_url ? randomToken('whsec_') : null
  const expiresAt = oneYearFromNow()

  const { data: subscriber, error } = await supabaseAdmin
    .from('login_feed_subscribers')
    .update({
      api_key_hash: await sha256Hex(apiKey),
      webhook_secret: webhookSecret,
      expires_at: expiresAt,
      active: true,
    })
    .eq('id', subscriberId)
    .select('id, client_name, webhook_url, active, expires_at, created_at')
    .single()

  if (error) throw error

  return jsonResponse({
    subscriber,
    api_key: apiKey,
    webhook_secret: webhookSecret,
    notice: 'Store these credentials now. They cannot be retrieved later.',
  })
}

async function handleRevokeSubscriber(req: Request, supabaseAdmin: SupabaseClient, body: Record<string, unknown>) {
  const adminResult = await requireAdmin(req, supabaseAdmin)
  if (!adminResult.ok) return adminResult.response

  const subscriberId = typeof body.subscriber_id === 'string' ? body.subscriber_id : ''
  if (!subscriberId) return errorResponse('subscriber_id is required', 400)

  const { data: subscriber, error } = await supabaseAdmin
    .from('login_feed_subscribers')
    .update({ active: false })
    .eq('id', subscriberId)
    .select('id, client_name, active, expires_at')
    .maybeSingle()

  if (error) throw error
  if (!subscriber) return errorResponse('Subscriber not found', 404)
  return jsonResponse({ subscriber })
}

async function handleDigest(req: Request, supabaseAdmin: SupabaseClient, body?: Record<string, unknown>) {
  const subscriberResult = await validateSubscriber(req, supabaseAdmin)
  if (!subscriberResult.ok) return subscriberResult.response

  const url = new URL(req.url)
  const requestedDate = url.searchParams.get('date') || (typeof body?.date === 'string' ? body.date : null) || previousIndiaDateString()

  try {
    validateDigestDate(requestedDate)
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : 'Invalid digest date', 400)
  }

  const digest = await buildDigest(supabaseAdmin, requestedDate)
  return jsonResponse(digest)
}

async function validateCronRequest(req: Request) {
  const expectedSecret = Deno.env.get('LOGIN_FEED_CRON_SECRET')
  if (!expectedSecret) return false
  const providedSecret = req.headers.get('x-cron-secret')
  if (!providedSecret) return false
  return await sha256Hex(providedSecret) === await sha256Hex(expectedSecret)
}

async function postDigestToWebhook(subscriber: SubscriberRow, digest: unknown) {
  if (!subscriber.webhook_url) return { status: 0, ok: false, error: 'Missing webhook URL' }

  const payload = JSON.stringify({ type: 'login_digest', data: digest })
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-NSS-Digest-Date': (digest as { digest_date?: string }).digest_date || '',
  }

  if (subscriber.webhook_secret) {
    headers['X-NSS-Signature'] = `sha256=${await hmacSha256Hex(subscriber.webhook_secret, payload)}`
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(subscriber.webhook_url, {
      method: 'POST',
      headers,
      body: payload,
      signal: controller.signal,
    })
    return { status: response.status, ok: response.ok, error: response.ok ? null : await response.text().catch(() => '') }
  } catch (error) {
    return { status: 0, ok: false, error: error instanceof Error ? error.message : 'Webhook delivery failed' }
  } finally {
    clearTimeout(timeout)
  }
}

async function handleDispatch(req: Request, supabaseAdmin: SupabaseClient, body: Record<string, unknown>) {
  if (!await validateCronRequest(req)) return errorResponse('Unauthorized: invalid cron secret', 401)

  const digestDate = typeof body.date === 'string' ? body.date : previousIndiaDateString()
  try {
    validateDigestDate(digestDate)
  } catch (error) {
    return errorResponse(error instanceof Error ? error.message : 'Invalid digest date', 400)
  }

  const digest = await buildDigest(supabaseAdmin, digestDate)
  const { data: subscribers, error } = await supabaseAdmin
    .from('login_feed_subscribers')
    .select('id, client_name, webhook_url, webhook_secret, active, expires_at')
    .eq('active', true)
    .not('webhook_url', 'is', null)
    .gt('expires_at', new Date().toISOString())

  if (error) throw error

  const deliveries = await Promise.all(((subscribers || []) as SubscriberRow[]).map(async (subscriber) => {
    const delivery = await postDigestToWebhook(subscriber, digest)
    const { error: deliveryInsertError } = await supabaseAdmin
      .from('login_feed_deliveries')
      .insert({
        subscriber_id: subscriber.id,
        digest_date: digestDate,
        status: delivery.ok ? 'success' : 'failed',
        response_status: delivery.status || null,
        error: delivery.error || null,
      })

    if (deliveryInsertError) console.error('Failed to record webhook delivery:', deliveryInsertError)
    return {
      subscriber_id: subscriber.id,
      client_name: subscriber.client_name,
      status: delivery.ok ? 'success' : 'failed',
      response_status: delivery.status || null,
      error: delivery.error || null,
    }
  }))

  return jsonResponse({
    success: true,
    digest_date: digestDate,
    subscriber_count: deliveries.length,
    successful_deliveries: deliveries.filter((delivery) => delivery.status === 'success').length,
    deliveries,
  })
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    if (!supabaseUrl || !supabaseServiceRoleKey) throw new Error('Missing Supabase environment variables')

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    if (req.method === 'GET') {
      return await handleDigest(req, supabaseAdmin)
    }

    if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    switch (body.action) {
      case 'track':
        return await handleTrackLogin(req, supabaseAdmin)
      case 'create-subscriber':
        return await handleCreateSubscriber(req, supabaseAdmin, body)
      case 'rotate-subscriber-key':
        return await handleRotateSubscriberKey(req, supabaseAdmin, body)
      case 'revoke-subscriber':
        return await handleRevokeSubscriber(req, supabaseAdmin, body)
      case 'digest':
        return await handleDigest(req, supabaseAdmin, body)
      case 'dispatch':
        return await handleDispatch(req, supabaseAdmin, body)
      default:
        return errorResponse('Unknown action. Expected track, create-subscriber, rotate-subscriber-key, revoke-subscriber, digest, or dispatch.', 400)
    }
  } catch (error) {
    console.error('login-feed error:', error)
    return errorResponse(error instanceof Error ? error.message : 'Internal Server Error', 500)
  }
})
