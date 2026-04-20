/* =============================================================
   contact.js — Contact Form powered by EmailJS
   Sends a real email to thedevhrishikg@gmail.com when someone
   fills the form. No backend needed — works from static hosting.

   ONE-TIME SETUP (5 minutes, free):
   ─────────────────────────────────
   1. Go to https://emailjs.com and sign up (free = 200 emails/month)

   2. Add an Email Service:
      Dashboard → Email Services → Add Service → Gmail
      Connect your Gmail (thedevhrishikg@gmail.com)
      Note your SERVICE_ID (e.g. "service_abc123")

   3. Create an Email Template:
      Dashboard → Email Templates → Create Template
      Use these variables in the template body:
        From:    {{from_name}} <{{from_email}}>
        Company: {{company}}
        Message: {{message}}
      Note your TEMPLATE_ID (e.g. "template_xyz789")

   4. Get your Public Key:
      Dashboard → Account → Public Key (e.g. "user_XXXXXX")

   5. Paste all three values below. Done!
   ============================================================= */

(function () {

  // ── ⚙️  CONFIGURATION — fill these in ───────────────────────
  const EMAILJS_SERVICE_ID  = 'service_b80fsk9';   // e.g. 'service_abc123'
  const EMAILJS_TEMPLATE_ID = 'template_zkgjgt6';  // e.g. 'template_xyz789'
  const EMAILJS_PUBLIC_KEY  = 'YbAmHdwZdChqs5OsL';   // e.g. 'AbCdEfGhIjKlMnOp'
  // ─────────────────────────────────────────────────────────────

  const form      = document.getElementById('contactForm');
  const submitBtn = form?.querySelector('.form-submit');
  if (!form || !submitBtn) return;

  // Check if EmailJS SDK is loaded (added in index.html <head>)
  function isEmailJSReady() {
    return typeof emailjs !== 'undefined';
  }

  // ── Set button to a visual state ─────────────────────────────
  function setButtonState(state) {
    const states = {
      idle:    { text: 'Send Message →',  bg: '',                  disabled: false },
      sending: { text: 'Sending...',       bg: 'var(--accent2)',    disabled: true  },
      success: { text: '✓ Message Sent!',  bg: 'var(--accent3)',    disabled: true  },
      error:   { text: '✗ Failed — try again', bg: 'var(--red)',   disabled: false },
    };
    const s = states[state] || states.idle;
    submitBtn.textContent      = s.text;
    submitBtn.style.background = s.bg;
    submitBtn.disabled         = s.disabled;
  }

  // ── Submit handler ────────────────────────────────────────────
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // If not configured, show helpful message
    if (EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY') {
      setButtonState('error');
      submitBtn.textContent = '⚙️ Email not configured yet';
      setTimeout(() => setButtonState('idle'), 3000);
      console.warn('EmailJS not configured. See js/contact.js for setup instructions.');
      return;
    }

    if (!isEmailJSReady()) {
      setButtonState('error');
      submitBtn.textContent = '✗ Email service not loaded';
      setTimeout(() => setButtonState('idle'), 3000);
      return;
    }

    setButtonState('sending');

    // Collect form values
    const templateParams = {
      from_name:  form.querySelector('input[type="text"]').value,
      from_email: form.querySelector('input[type="email"]').value,
      company:    form.querySelectorAll('input[type="text"]')[1]?.value || 'Not provided',
      message:    form.querySelector('textarea').value,
      to_email:   'thedevhrishikg@gmail.com',
    };

    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams, EMAILJS_PUBLIC_KEY);
      setButtonState('success');
      form.reset();
      // Reset button after 4 seconds
      setTimeout(() => setButtonState('idle'), 4000);

    } catch (err) {
      console.error('EmailJS error:', err);
      setButtonState('error');
      setTimeout(() => setButtonState('idle'), 4000);
    }
  });

})();
