import { HeroBannerImage } from "@/components/pages/shared/HeroBannerImage";

/** Hero banner of the blog list ("The Blogs"). */
export function BlogHero() {
  return (
    <section className="blog-hero">
      <HeroBannerImage src="/images/blog-hero-bg-autumn.jpg" className="blog-hero-bg-img" />
      <div className="page-width blog-hero-inner">
        <div className="blog-hero-copy">
          <span className="blog-hero-eyebrow">
            The Health With Herbal Journal
          </span>
          <h1>The Blogs</h1>
          <p>
            Explore practical daily rituals, traditional Ayurvedic philosophy,
            and evidence-grounded botanical science to elevate your wellbeing
            naturally.
          </p>
        </div>
      </div>
    </section>
  );
}
