import Link from "next/link";

// Slim global footer (mounted once in layout.tsx). The policy links are the
// pages payment-gateway reviews look for, so they must be on every page.
const SiteFooter = () => (
  <footer className="mt-16 border-t border-line">
    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-muted sm:flex-row">
      <span className="inline-flex items-center gap-2 font-heading text-base font-black uppercase tracking-tight text-ink">
        <span className="inline-block h-2.5 w-2.5 rounded-sm bg-lime" aria-hidden="true" />
        Khiladi No.1
      </span>

      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        <Link href="/terms" className="transition hover:text-ink">Terms</Link>
        <Link href="/privacy" className="transition hover:text-ink">Privacy</Link>
        <Link href="/refund-policy" className="transition hover:text-ink">Refund policy</Link>
        <Link href="/contact" className="transition hover:text-ink">Contact</Link>
      </nav>

      <span>© {new Date().getFullYear()} Khiladi No.1</span>
    </div>
  </footer>
);

export default SiteFooter;
