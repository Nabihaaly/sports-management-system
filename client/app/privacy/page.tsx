import Link from "next/link";

export const metadata = { title: "Privacy policy · Khiladi No.1" };

export default function PrivacyPage() {
  return (
    <div className="page-narrow space-y-6">
      <div>
        <p className="eyebrow">Legal</p>
        <h1 className="page-title mt-1">Privacy policy</h1>
        <p className="mt-2 text-sm text-muted">Last updated: December 2026</p>
      </div>

      <div className="card space-y-5 p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section>
          <h2 className="section-title">What we collect</h2>
          <p className="mt-2">
            Your account details (name, email), your player profile (display name, city, area,
            skill level, sports, photo and bio — all provided by you), your bookings and
            payments history, friend connections, reviews, and the live streams you start.
            Venue owners additionally provide business and venue details for verification.
          </p>
        </section>

        <section>
          <h2 className="section-title">What we use it for</h2>
          <p className="mt-2">
            To run the service: showing free slots, confirming bookings, matching you with
            players of a similar level, awarding reward points, telling your friends when you go
            live, and keeping venues and players accountable through reviews.
          </p>
        </section>

        <section>
          <h2 className="section-title">Payments</h2>
          <p className="mt-2">
            Card payments happen on our payment partner&apos;s secure page. Your card number
            never reaches our servers; we only receive confirmation that a payment succeeded or
            failed, with a reference number.
          </p>
        </section>

        <section>
          <h2 className="section-title">What other users see</h2>
          <p className="mt-2">
            Your public player card shows your display name, photo, city, skill level and
            preferred sports. Your email and booking history are never public. If you set
            yourself as available for matching, players searching for partners can find you.
          </p>
        </section>

        <section>
          <h2 className="section-title">Sharing</h2>
          <p className="mt-2">
            We share booking details with the venue you booked (so they know who is coming) and
            payment references with our payment partner. We do not sell your data to anyone.
          </p>
        </section>

        <section>
          <h2 className="section-title">Storage and your choices</h2>
          <p className="mt-2">
            Data is stored on secured cloud infrastructure. You can edit your profile and photo
            at any time from your account page, and you can ask us to delete your account via the{" "}
            <Link href="/contact" className="font-semibold underline underline-offset-4">
              contact page
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
