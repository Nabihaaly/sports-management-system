export const metadata = { title: "Contact · Khiladi No.1" };

// NOTE FOR THE TEAM: replace the email and phone below with the real ones
// before applying to a payment gateway — reviews check that these work.
const CONTACT_EMAIL = "support@khiladino1.com";
const CONTACT_PHONE = "+92 300 0000000";

export default function ContactPage() {
  return (
    <div className="page-narrow space-y-6">
      <div>
        <p className="eyebrow">Support</p>
        <h1 className="page-title mt-1">Contact us</h1>
        <p className="mt-2 text-sm text-muted">
          Questions about a booking, a payment or your venue listing — we answer within 2
          working days.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <a href={`mailto:${CONTACT_EMAIL}`} className="card p-6 transition hover:border-ink">
          <p className="eyebrow">Email</p>
          <p className="mt-2 font-heading text-xl font-black text-ink">{CONTACT_EMAIL}</p>
          <p className="mt-1 text-sm text-muted">Best for refunds and account questions.</p>
        </a>

        <a
          href={`tel:${CONTACT_PHONE.replace(/[^\d+]/g, "")}`}
          className="card p-6 transition hover:border-ink"
        >
          <p className="eyebrow">Phone / WhatsApp</p>
          <p className="mt-2 font-heading text-xl font-black text-ink">{CONTACT_PHONE}</p>
          <p className="mt-1 text-sm text-muted">Monday to Saturday, 10:00–22:00 (PKT).</p>
        </a>
      </div>

      <div className="card p-6">
        <p className="eyebrow">Team</p>
        <p className="mt-2 text-sm leading-relaxed text-ink">
          Khiladi No.1 is built and operated in Karachi, Pakistan. For anything about a specific
          booking, include the booking reference from your account page so we can help faster.
        </p>
      </div>
    </div>
  );
}
