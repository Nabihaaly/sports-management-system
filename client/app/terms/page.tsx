import Link from "next/link";

export const metadata = { title: "Terms of service · Khiladi No.1" };

// Plain-language terms for a sports court booking platform.
export default function TermsPage() {
  return (
    <div className="page-narrow space-y-6">
      <div>
        <p className="eyebrow">Legal</p>
        <h1 className="page-title mt-1">Terms of service</h1>
        <p className="mt-2 text-sm text-muted">Last updated: December 2026</p>
      </div>

      <div className="card space-y-5 p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section>
          <h2 className="section-title">1. What Khiladi No.1 is</h2>
          <p className="mt-2">
            Khiladi No.1 is an online platform where players discover and book sports courts
            listed by independent venue owners in Pakistan, find other players, join tournaments
            and stream their matches. We provide the booking technology; the venues themselves
            are operated by their owners.
          </p>
        </section>

        <section>
          <h2 className="section-title">2. Accounts</h2>
          <p className="mt-2">
            You need an account to book. You are responsible for the accuracy of your account
            details and for keeping your password private. One person per account. We may suspend
            accounts used for fraud, abuse or repeated no-shows.
          </p>
        </section>

        <section>
          <h2 className="section-title">3. Bookings and holds</h2>
          <p className="mt-2">
            Picking a slot holds it for 10 minutes while you pay. A booking is confirmed only
            after successful payment. Split bookings are confirmed when every accepted
            participant has paid their share within the 20-minute payment window; otherwise the
            slot is released.
          </p>
        </section>

        <section>
          <h2 className="section-title">4. Payments</h2>
          <p className="mt-2">
            Online payments are processed by our payment partner on their secure page; we never
            see or store your card number. Prices are shown in Pakistani Rupees and include the
            venue&apos;s listed slot price. Refunds are handled under our{" "}
            <Link href="/refund-policy" className="font-semibold underline underline-offset-4">
              refund policy
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="section-title">5. Reward points</h2>
          <p className="mt-2">
            Points are earned on paid bookings and can reduce the price of future bookings within
            the published limits. Points have no cash value and expire if the account is closed.
          </p>
        </section>

        <section>
          <h2 className="section-title">6. Venue owners</h2>
          <p className="mt-2">
            Owners must list real venues they are authorised to operate, keep prices and
            schedules accurate, and honour confirmed bookings. Listings are reviewed before going
            live and may be removed for repeated complaints.
          </p>
        </section>

        <section>
          <h2 className="section-title">7. Live streams and conduct</h2>
          <p className="mt-2">
            Streams and chat must stay respectful and sports-related. Do not stream content you
            have no right to share. We may end streams or remove users who break these rules.
          </p>
        </section>

        <section>
          <h2 className="section-title">8. Liability</h2>
          <p className="mt-2">
            We connect players and venues but do not operate the courts. Play at your own risk
            and follow the venue&apos;s safety rules. Our liability for any claim is limited to
            the amount you paid for the booking concerned.
          </p>
        </section>

        <section>
          <h2 className="section-title">9. Changes and contact</h2>
          <p className="mt-2">
            We may update these terms; the date above shows the current version. Questions?{" "}
            <Link href="/contact" className="font-semibold underline underline-offset-4">
              Contact us
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
