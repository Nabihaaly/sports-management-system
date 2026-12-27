import Link from "next/link";

export const metadata = { title: "Refund policy · Khiladi No.1" };

export default function RefundPolicyPage() {
  return (
    <div className="page-narrow space-y-6">
      <div>
        <p className="eyebrow">Legal</p>
        <h1 className="page-title mt-1">Refund policy</h1>
        <p className="mt-2 text-sm text-muted">Last updated: December 2026</p>
      </div>

      <div className="card space-y-5 p-6 text-sm leading-relaxed text-ink sm:p-8">
        <section>
          <h2 className="section-title">Cancelling a booking</h2>
          <p className="mt-2">
            Cancel at least <strong>24 hours before your slot</strong> and you get a{" "}
            <strong>full refund</strong> to the payment method you used. Cancellations less than
            24 hours before the slot are not refunded, because the venue can rarely resell the
            slot that late.
          </p>
        </section>

        <section>
          <h2 className="section-title">If the venue cancels</h2>
          <p className="mt-2">
            If the venue cancels your confirmed booking, or the court is unusable when you
            arrive (for example flooding or a power failure with no backup), you get a full
            refund whatever the timing.
          </p>
        </section>

        <section>
          <h2 className="section-title">Split bookings</h2>
          <p className="mt-2">
            Each player&apos;s share is refunded to that player. If the booking never confirms
            because not everyone paid within the payment window, every paid share is refunded in
            full automatically.
          </p>
        </section>

        <section>
          <h2 className="section-title">Payment taken but no booking</h2>
          <p className="mt-2">
            If your payment succeeds but the slot could not be confirmed (for example your hold
            expired during payment), we refund the full amount within 5–7 working days.
          </p>
        </section>

        <section>
          <h2 className="section-title">How refunds are paid</h2>
          <p className="mt-2">
            Refunds go back through the payment partner to the card or account you paid with,
            normally within 5–7 working days. Reward points used on a refunded booking are
            returned to your points balance.
          </p>
        </section>

        <section>
          <h2 className="section-title">How to ask</h2>
          <p className="mt-2">
            Use the{" "}
            <Link href="/contact" className="font-semibold underline underline-offset-4">
              contact page
            </Link>{" "}
            with your booking reference. We answer within 2 working days.
          </p>
        </section>
      </div>
    </div>
  );
}
