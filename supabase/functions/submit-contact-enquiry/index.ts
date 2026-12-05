import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: corsHeaders })
const text = (value: unknown, max = 2000) => String(value ?? '').trim().slice(0, max)

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  try {
    const body = await request.json()
    if (text(body.website, 120)) return json({ ok: true, notification_sent: false })
    const name = text(body.name, 120)
    const email = text(body.email, 180).toLowerCase()
    const subject = text(body.subject, 180)
    const message = text(body.message, 3000)
    const whatsapp = text(body.whatsapp, 60)
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message || !Boolean(body.consent)) return json({ error: 'Please complete the required fields.' }, 400)
    const url = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !serviceKey) return json({ error: 'The enquiry service is not configured.' }, 503)
    const admin = createClient(url, serviceKey)
    const { data: recent } = await admin.from('enquiries').select('id').eq('kind', 'contact').eq('email', email).gte('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString()).limit(1)
    if (recent?.length) return json({ error: 'A recent enquiry from this email address is already being reviewed.' }, 429)
    const { error } = await admin.from('enquiries').insert({ kind: 'contact', name, email, whatsapp, message: subject ? `${subject}\n\n${message}` : message, consent_at: new Date().toISOString() })
    if (error) return json({ error: 'We could not save your enquiry.' }, 500)
    const resendKey = Deno.env.get('RESEND_API_KEY')
    const fromEmail = Deno.env.get('FROM_EMAIL') || 'info@datasphereacademy.com'
    const supportEmail = Deno.env.get('SUPPORT_NOTIFICATION_EMAIL') || 'support@datasphereacademy.com'
    let notificationSent = false
    if (resendKey) {
      const notification = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `Datasphere Academy <${fromEmail}>`,
          to: [supportEmail],
          reply_to: email,
          subject: subject ? `Website enquiry: ${subject}` : `New website enquiry from ${name}`,
          text: [`Name: ${name}`, `Email: ${email}`, `WhatsApp: ${whatsapp || 'Not provided'}`, `Subject: ${subject || 'Not provided'}`, '', message].join('\n')
        })
      })
      notificationSent = notification.ok
      console.log(JSON.stringify({ email_type: 'support_contact_enquiry', ok: notification.ok, status: notification.status }))
    }
    return json({ ok: true, notification_configured: Boolean(resendKey), notification_sent: notificationSent })
  } catch {
    return json({ error: 'Invalid enquiry request.' }, 400)
  }
})
