import Link from "next/link";

export const metadata = { title: "Page not found | Healthwithherbal" };

/** Shown for an address that is not a page of the site. */
export default function NotFound() {
  return (
    <main className="error-page">
      <div className="error-notice">
        <div className="error-notice-copy">
          <strong>Page not found</strong>
          <p>The page you are looking for does not exist or has moved.</p>
        </div>
        <div className="error-notice-actions">
          <Link href="/" className="error-notice-retry">Go to the home page</Link>
          <Link href="/shop" className="error-notice-secondary">Browse products</Link>
        </div>
      </div>
    </main>
  );
}
