import Link from "next/link";
import RacketBuddy from "./RacketBuddy";
import FooterKhellu from "./FooterKhellu";

// Slim global footer. Khellu peeks out of the line above it.
// The policy links are the pages payment-gateway reviews look for.
const SiteFooter = () => (
  <footer>
    {/* Khellu peeks out of the footer line */}
    <FooterKhellu />

    <div className="border-t border-line">
    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-muted sm:flex-row">
      <span className="inline-flex items-center gap-2 font-heading text-base font-extrabold text-ink">
        <RacketBuddy className="h-7 w-auto text-ink" />
        Khellu
      </span>

      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <Link href="/terms" className="transition hover:text-ink">Terms</Link>
        <Link href="/privacy" className="transition hover:text-ink">Privacy</Link>
        <Link href="/refund-policy" className="transition hover:text-ink">Refund policy</Link>
        <Link href="/contact" className="transition hover:text-ink">Contact</Link>
      </nav>

      <span>Made in Karachi · © {new Date().getFullYear()}</span>
    </div>
    </div>
  </footer>
);

export default SiteFooter;
