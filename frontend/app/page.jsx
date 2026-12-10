 "use client";

import Link from "next/link";
import { useApp } from "@/context/AppContext";
import "./dashboard.css";

const categories = [
  { name: "Pottery", image: "https://images.unsplash.com/photo-1493106641515-6b5631de4bb9?w=400&q=80", href: "/products?category=Pottery" },
  { name: "Jewellery", image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=400&q=80", href: "/products?category=Jewellery" },
  { name: "Textiles", image: "https://images.unsplash.com/photo-1605000797499-95a51c5269ae?w=400&q=80", href: "/products?category=Textiles" },
  { name: "Paintings", image: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=400&q=80", href: "/products?category=Paintings" },
  { name: "Woodwork", image: "/crafts/woodwork.jpg", href: "/products?category=Woodwork" },
  { name: "Candles", image: "/crafts/candles.jpg", href: "/products?category=Candles" },
];


export default function HomePage() {
  const { user, darkMode } = useApp();
  const buyer = user?.role === "buyer";
  return <article className={`craft-home ${darkMode ? "night" : ""}`}>
    <section className="craft-hero">
      <div className="hero-copy">
        <p className="craft-kicker">{buyer ? `Welcome back, ${user.name.split(" ")[0]}` : "The HandArt collection"}</p>
        <h1>Beauty in<br/>the <em>making.</em></h1>
        <p>Discover Indian craft through the hands, materials and stories behind each piece. We’re welcoming our first artisans — bring your handmade work to HandArt.</p>
        <div className="craft-actions"><Link href="/products">Explore the collection <span aria-hidden="true">↗</span></Link>
        <Link href={buyer ? "/my-account" : user ? "/studio" : "/signup?role=artisan"}>{buyer ? "My account" : user ? "Artisan studio" : "Join as an artisan"}</Link></div>
      </div>
      <figure><img src="/crafts/weaver.jpg" alt="A weaver working at a spinning wheel, framed by painted textile motifs" fetchPriority="high"/><figcaption>Venkatagiri · Textile craft</figcaption></figure>
    </section>
    <section className="craft-shelf"><div className="shelf-head"><h2>Explore by craft</h2><Link href="/products">View collection →</Link></div>
    <p>Discover the kinds of craft you can share here. Category and story images are inspiration, not products for sale.</p>
    <div className="craft-categories">{categories.map(c=><Link key={c.name} href={c.href}><img loading="lazy" src={c.image} alt=""/><span>{c.name}</span></Link>)}</div></section>
    <section className="craft-story"><img loading="lazy" src="/crafts/textile-boat.jpg" alt="A sailboat framed by a flowing floral textile"/>
      <div><p className="craft-kicker">Why HandArt</p><h2>Craft with purpose.</h2><p>A place for independent makers, student creators and handmade businesses. Share your craft story, list what you can fulfil, and arrange delivery directly with your buyers. HandArt charges 0% commission; buyers pay you at delivery or handover.</p><Link href="/how-it-works">How HandArt works →</Link></div></section>
    <section className="craft-close"><h2>{buyer ? "Your collection" : "Begin your craft story."}</h2><div className="craft-actions">
      <Link href={buyer ? "/wishlist" : user ? "/studio" : "/signup"}>{buyer ? "Open wishlist" : user ? "Visit studio" : "Create an account"}</Link><Link href={buyer ? "/cart" : "/our-story"}>{buyer ? "Open cart" : "Our story"}</Link></div></section>
  </article>;
}
