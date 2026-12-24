import { person } from '../facts';

export interface Message { name: string; email: string; company: string; message: string }

// These three values are public by design (EmailJS browser keys).
const SERVICE_ID = 'service_b80fsk9';
const TEMPLATE_ID = 'template_zkgjgt6';
const PUBLIC_KEY = 'Sz_xOgUoXbXb83coi';

/** The only file that talks to EmailJS. The package is downloaded on first use, so a failed download rejects like a failed send. */
export async function sendMessage(m: Message): Promise<void> {
  const emailjs = await import('@emailjs/browser');
  await emailjs.send(
    SERVICE_ID,
    TEMPLATE_ID,
    {
      from_name: m.name,
      from_email: m.email,
      company: m.company.trim() === '' ? 'Not provided' : m.company,
      message: m.message,
      to_email: person.email,
    },
    { publicKey: PUBLIC_KEY },
  );
}
