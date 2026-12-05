import { useState } from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { supabase } from './lib/supabase'

export function ContactPage({ PageHero, SectionLabel }: { PageHero: React.ComponentType<{ eyebrow: string; title: string; intro: string }>; SectionLabel: React.ComponentType<{ children: React.ReactNode }> }) {
  const [form, setForm] = useState({ name: '', email: '', whatsapp: '', subject: '', message: '', consent: false, website: '' })
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [error, setError] = useState('')
  const setField = (field: keyof typeof form, value: string | boolean) => setForm(current => ({ ...current, [field]: value }))
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setState('loading')
    if (!supabase) {
      setError('The enquiry form is not configured. Please email support@datasphereacademy.com directly.')
      setState('error')
      return
    }
    const { error: submitError } = await supabase.functions.invoke('submit-contact-enquiry', { body: form })
    if (submitError) {
      setError(submitError.message || 'We could not send your enquiry. Please try again or email support@datasphereacademy.com.')
      setState('error')
      return
    }
    setState('success')
  }
  return <><PageHero eyebrow="CONTACT THE ACADEMY" title="Have a question? Let’s talk." intro="Tell us what you need and our support team will get back to you with the right information." /><section className="section contact-section"><div className="container contact-layout"><div className="contact-copy"><SectionLabel>WE’RE HERE TO HELP</SectionLabel><h2>Send us an enquiry.</h2><p>Ask about a course, registration, cohort dates, private training or anything else you need clarified.</p><a href="mailto:support@datasphereacademy.com">support@datasphereacademy.com</a></div>{state === 'success' ? <div className="success-card contact-success"><div className="success-icon"><Check /></div><SectionLabel>MESSAGE SENT</SectionLabel><h2>Thanks for reaching out.</h2><p>Your enquiry has been sent to our support team. We’ll respond as soon as possible.</p><a className="button ghost" href="mailto:support@datasphereacademy.com">Email support <ArrowRight size={17} /></a></div> : <form className="contact-form" onSubmit={submit}><div className="contact-form-grid"><label>Full name *<input required value={form.name} onChange={event => setField('name', event.target.value)} /></label><label>Email address *<input required type="email" value={form.email} onChange={event => setField('email', event.target.value)} /></label><label>WhatsApp number<input value={form.whatsapp} onChange={event => setField('whatsapp', event.target.value)} placeholder="+234..." /></label><label>Subject<input value={form.subject} onChange={event => setField('subject', event.target.value)} placeholder="How can we help?" /></label><label className="contact-wide">Message *<textarea required rows={6} value={form.message} onChange={event => setField('message', event.target.value)} placeholder="Tell us how we can help." /></label><label className="contact-honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={event => setField('website', event.target.value)} /></label><label className="contact-consent contact-wide"><input required type="checkbox" checked={form.consent} onChange={event => setField('consent', event.target.checked)} /> I agree that Datasphere Academy may use these details to respond to my enquiry.</label></div>{state === 'error' && <div className="contact-message error" role="alert">{error}</div>}<button className="button primary" type="submit" disabled={state === 'loading'}>{state === 'loading' ? 'Sending enquiry…' : 'Send enquiry'} <ArrowRight size={17} /></button></form>}</div></section></>
}
