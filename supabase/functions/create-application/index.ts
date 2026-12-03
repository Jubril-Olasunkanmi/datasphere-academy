import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' }

const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] ?? character))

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
      const safeFirstName = escapeHtml(firstName)
      const safeLastName = escapeHtml(lastName)
      const safeCourseTitle = escapeHtml(course.title)
      const safeReference = escapeHtml(reference)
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
      ].join('\n')
      const confirmationHtml = [
        '<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#193d62;line-height:1.6">',
        '<h2 style="color:#0c1d32;margin-bottom:8px">Registration received</h2>',
        `<p>Hello <strong>${safeFirstName}</strong>,</p>`,
        '<p>Thank you for registering with <strong>Datasphere Academy</strong>.</p>',
        `<p>We have received your registration for <strong>${safeCourseTitle}</strong>.</p>`,
        `<p style="background:#f3f8fa;border-left:4px solid #64a3b7;padding:14px 16px"><strong>Registration reference:</strong><br><span style="font-size:20px;font-weight:700;letter-spacing:.04em;color:#0c1d32">${safeReference}</span></p>`,
        '<h3 style="color:#0c1d32;margin-top:28px;margin-bottom:8px">What happens next</h3>',
        '<ol><li>Our admissions team will review your registration.</li><li>We will contact you to confirm the next steps, cohort information and payment instructions.</li><li>Your place will be confirmed after the admissions process is completed.</li></ol>',
        '<p style="background:#fff8e8;border:1px solid #f0d48a;padding:14px 16px"><strong>Payment note:</strong> Payment is not being collected through the website at this stage. Please do not send payment until you receive official instructions from our admissions team.</p>',
        `<p>For help or changes to your details, reply to this email or contact <strong><a href="mailto:${admissionsEmail}" style="color:#193d62">${admissionsEmail}</a></strong>. Please include your registration reference.</p>`,
        '<p>Thank you for choosing Datasphere Academy.<br><strong>Building skills. Developing global talent.</strong></p>',
        '<p style="color:#6b7f8a;margin-top:28px">Datasphere Academy<br><a href="https://datasphereacademy.com" style="color:#193d62">datasphereacademy.com</a></p>',
        '</div>'
      ].join('\n')
      const confirmation = await fetch('https://api.resend.com/emails', { method: 'POST', ...base, body: JSON.stringify({ from: senderName, to: [email], reply_to: admissionsEmail, subject: `Registration received - ${course.title}`, text: confirmationText, html: confirmationHtml }) })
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
      ].join('\n')
      const notificationHtml = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#193d62;line-height:1.6"><h2 style="color:#0c1d32">New course registration</h2><p>A new registration has been received.</p><p><strong>Name:</strong> ${safeFirstName} ${safeLastName}<br><strong>Email:</strong> ${escapeHtml(email)}<br><strong>Course:</strong> ${safeCourseTitle}<br><strong>Reference:</strong> ${safeReference}<br><strong>WhatsApp:</strong> ${escapeHtml(body.whatsapp || 'Not provided')}<br><strong>Country:</strong> ${escapeHtml(body.country || 'Not provided')}<br><strong>Occupation:</strong> ${escapeHtml(body.occupation || 'Not provided')}<br><strong>Experience:</strong> ${escapeHtml(body.experience_level || 'Not provided')}</p></div>`
      const notification = await fetch('https://api.resend.com/emails', { method: 'POST', ...base, body: JSON.stringify({ from: senderName, to: [admissionsEmail], reply_to: email, subject: `New course registration - ${course.title}`, text: notificationText, html: notificationHtml }) })
      admissionsNotificationSent = notification.ok
      const notificationBody = await notification.text()
      console.log(JSON.stringify({ email_type: 'admissions_notification', ok: notification.ok, status: notification.status, response: notificationBody.slice(0, 500) }))
    }
    return new Response(JSON.stringify({ ...application, confirmation_sent: confirmationSent, admissions_notification_sent: admissionsNotificationSent }), { status: 201, headers: cors })
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid registration request.' }), { status: 400, headers: cors })
  }
})
