import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: cors })
  try {
    const body = await request.json()
    const firstName = String(body.first_name ?? '').trim().slice(0, 120)
    const lastName = String(body.last_name ?? '').trim().slice(0, 120)
    const email = String(body.email ?? '').trim().toLowerCase().slice(0, 180)
    const courseSlug = String(body.course_slug ?? '').trim()
    if (!firstName || !lastName || !/^\S+@\S+\.\S+$/.test(email) || !courseSlug) return new Response(JSON.stringify({ error: 'Please complete the required registration fields.' }), { status: 400, headers: cors })
    const reference = `DSA-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: course } = await admin.from('courses').select('id, title').eq('slug', courseSlug).single()
    if (!course) return new Response(JSON.stringify({ error: 'Course not found' }), { status: 404, headers: cors })
    const { data: application, error } = await admin.from('applications').insert({ user_id: null, reference, course_id: course.id, first_name: firstName, last_name: lastName, email, whatsapp: body.whatsapp, country: body.country, city_state: body.city_state, occupation: body.occupation, experience_level: body.experience_level, laptop_os: body.laptop_os, payment_option: body.payment_option, consent_at: new Date().toISOString() }).select('id, reference').single()
    if (error) return new Response(JSON.stringify({ error: 'Unable to save application' }), { status: 400, headers: cors })
    const resendKey = Deno.env.get('RESEND_API_KEY')
    const fromEmail = Deno.env.get('FROM_EMAIL') || 'info@datasphereacademy.com'
    const senderName = `Datasphere Academy <${fromEmail}>`
    const admissionsEmail = Deno.env.get('ADMISSIONS_NOTIFICATION_EMAIL') || 'admissions@datasphereacademy.com'
    let confirmationSent = false
    let admissionsNotificationSent = false
    if (resendKey) {
      const base = { headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' } }
      const confirmationText = [
        `Hello ${firstName},`,
        '',
        'Thank you for registering with Datasphere Academy.',
        '',
        `We have received your registration for ${course.title}.`,
        `Registration reference: ${reference}`,
        '',
        'What happens next:',
        '1. Our admissions team will review your registration.',
        '2. We will contact you to confirm the next steps, cohort information and payment instructions.',
        '3. Your place will be confirmed after the admissions process is completed.',
        '',
        'Payment is not being collected through the website at this stage. Please do not send payment until you receive official instructions from our admissions team.',
        '',
        'For help or changes to your details, reply to this email or contact admissions@datasphereacademy.com. Please include your registration reference.',
        '',
        'Thank you for choosing Datasphere Academy.',
        'Building skills. Developing global talent.',
        '',
        'Datasphere Academy',
        'datasphereacademy.com'
      ].join('\\n')
      const confirmation = await fetch('https://api.resend.com/emails', { method: 'POST', ...base, body: JSON.stringify({ from: senderName, to: [email], reply_to: admissionsEmail, subject: `Registration received - ${course.title}`, text: confirmationText }) })
      confirmationSent = confirmation.ok
      const confirmationBody = await confirmation.text()
      console.log(JSON.stringify({ email_type: 'learner_confirmation', ok: confirmation.ok, status: confirmation.status, response: confirmationBody.slice(0, 500) }))
      const notificationText = [
        'A new course registration has been received.',
        '',
        `Name: ${firstName} ${lastName}`,
        `Email: ${email}`,
        `Course: ${course.title}`,
        `Reference: ${reference}`,
        `WhatsApp: ${body.whatsapp || 'Not provided'}`,
        `Country: ${body.country || 'Not provided'}`,
        `Occupation: ${body.occupation || 'Not provided'}`,
        `Experience: ${body.experience_level || 'Not provided'}`
      ].join('\\n')
      const notification = await fetch('https://api.resend.com/emails', { method: 'POST', ...base, body: JSON.stringify({ from: senderName, to: [admissionsEmail], reply_to: email, subject: `New course registration - ${course.title}`, text: notificationText }) })
      admissionsNotificationSent = notification.ok
      const notificationBody = await notification.text()
      console.log(JSON.stringify({ email_type: 'admissions_notification', ok: notification.ok, status: notification.status, response: notificationBody.slice(0, 500) }))
    }
    return new Response(JSON.stringify({ ...application, confirmation_sent: confirmationSent, admissions_notification_sent: admissionsNotificationSent }), { status: 201, headers: cors })
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid registration request.' }), { status: 400, headers: cors })
  }
})
