"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import styles from "./story.module.css";

const postcards = [
  { title: "Written in wood", category: "Woodwork", image: "/crafts/woodwork.jpg", alt: "Hands carving a hummingbird and flowers into wood", label: "A note from the workshop", message: "A line becomes a leaf. A patient cut becomes a wing. We love the small decisions a maker leaves in a piece — details that invite you to look a little closer.", sign: "For the spaces you call home" },
  { title: "Threads of belonging", category: "Textiles", image: "/crafts/Kantha of Bengal (1).jpg", alt: "Decorative textile with detailed stitching", label: "A note in every stitch", message: "Cloth can hold colour, memory and a sense of home. HandArt brings textile makers and curious collectors together, so the conversation can continue beyond the finished piece.", sign: "For stories worth keeping" },
  { title: "Little rituals of light", category: "Candles", image: "/crafts/candles.jpg", alt: "Lit candles in handmade leaf-decorated holders", label: "A note for everyday moments", message: "Some things make an ordinary evening feel special. A warm glow, a favourite corner, a thoughtfully made object. There is room for craft in the little rituals, too.", sign: "For a slower kind of evening" },
];

export default function OurStoryPage() {
  const { user, darkMode } = useApp();
  const reduce = useReducedMotion();
  const [opened, setOpened] = useState(null);
  const reveal = { initial: false, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: .15 } };
  return <article className={`${styles.story} ${darkMode ? styles.night : ""}`}>
    <section className={styles.hero} aria-labelledby="story-title">
      <div className={styles.heroBorder} aria-hidden="true" />
      <div className={styles.heroCopy}>
        <p className={styles.eyebrow}>HandArt · Our story</p>
        <h1 id="story-title">Made by hands.<br/><em>Carried by stories.</em></h1>
        <p className={styles.intro}>A meeting place for the makers, the keepers, and the beautifully curious. Discover the human touch behind the things we bring home.</p>
        <a className={styles.creamButton} href="#postcards">Open a postcard <span aria-hidden="true">↗</span></a>
        <span className={styles.heroNote}>From a maker’s hands to your everyday.</span>
      </div>
      <div className={styles.collage} aria-label="A scrapbook of craft">
        <div className={styles.pattern} aria-hidden="true" />
        <motion.figure className={styles.mainPhoto} initial={false} animate={reduce ? {} : { rotate: [-3, -1, -3] }} transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}>
          <img src="/crafts/woodwork.jpg" alt="A maker carving floral details into wood" fetchPriority="high" width="689" height="555" />
          <figcaption>The beauty is in the making.</figcaption>
        </motion.figure>
        <figure className={styles.smallPhoto}><img src="/crafts/weaver.jpg" alt="An artisan at a spinning wheel" width="736" height="736"/><figcaption>Hands. Heart. Heritage.</figcaption></figure>
        <div className={styles.seal} aria-hidden="true">THE<br/><strong>H</strong><br/>HUMAN TOUCH</div>
        <div className={styles.postmark} aria-hidden="true">HANDART<br/><span>WITH LOVE · INDIA</span></div>
        <span className={styles.flower} aria-hidden="true">✺</span>
      </div>
      <div className={styles.heroFoot}><span>Objects with a little more soul</span><span aria-hidden="true">Scroll to discover ↓</span></div>
    </section>

    <motion.section {...reveal} className={styles.letter}>
      <div><p className={styles.eyebrow}>The thought behind HandArt</p><h2>Not just a piece.<br/><em>A person’s craft.</em></h2></div>
      <div className={styles.letterCopy}><p>We believe the story of an object begins long before it reaches your doorstep. It begins with an idea, a material, and someone willing to spend time making something of their own.</p><p>HandArt gives independent artisans a place to share their work — and gives you a way to discover it, meet the maker, and choose something that feels personal.</p><span className={styles.signature}>With love, HandArt</span></div>
    </motion.section>

    <section id="postcards" className={styles.archive} aria-labelledby="postcard-title">
      <div className={styles.archiveHead}><div><p className={styles.eyebrow}>Notes from the world of making</p><h2 id="postcard-title">A postcard for you.</h2></div><p>Every craft has a story.<br/>Click a postcard to turn it over.</p></div>
      <div className={styles.cards}>
        {postcards.map((card, i) => <motion.div key={card.category} className={styles.cardWrap} initial={false} whileInView={reduce ? {} : { y: [18, 0] }} viewport={{ once: true, amount: .2 }} transition={{ duration: .6, delay: i * .1 }}>
          <button className={`${styles.card} ${opened === i ? styles.open : ""}`} onClick={() => setOpened(opened === i ? null : i)} aria-label={`${opened === i ? "Close" : "Open"} postcard: ${card.title}`} aria-pressed={opened === i}>
            <span className={styles.cardInner}>
              <span className={styles.front} aria-hidden={opened === i}>
                <span className={styles.cardTop}>THE HANDART POST <span>No. 0{i + 1}</span></span>
                <span className={styles.photoFrame}><img src={card.image} alt={card.alt} loading="lazy" /></span>
                <span className={styles.cardCategory}>{card.category} · Made with care</span>
                <span className={styles.cardTitle}>{card.title}</span>
                <span className={styles.flipHint}>Turn over to read <span aria-hidden="true">↗</span></span>
              </span>
              <span className={styles.back} aria-hidden={opened !== i}>
                <span className={styles.backTop}>POST CARD <span className={styles.stamp} aria-hidden="true">✺<small>HANDART</small></span></span>
                <span className={styles.eyebrow}>{card.label}</span>
                <span className={styles.message}>{card.message}</span>
                <span className={styles.cardSign}>{card.sign}</span>
                <span className={styles.address}>To: A lover of handmade things<br/>From: The world of making</span>
                <span className={styles.flipHint}>Turn back ↶</span>
              </span>
            </span>
          </button>
          <Link className={styles.categoryLink} href={`/products?category=${card.category}`}>Explore {card.category.toLowerCase()} <span aria-hidden="true">↗</span></Link>
        </motion.div>)}
      </div>
    </section>

    <section className={styles.belonging}>
      <figure><img src="/crafts/textile-boat.jpg" alt="A sailboat framed by flowing floral textile artwork" loading="lazy"/><figcaption>A thread between the past and the everyday.</figcaption></figure>
      <div><p className={styles.eyebrow}>A place for your craft story</p><h2>Tradition lives<br/>when we <em>keep making.</em></h2><p>Whether you make in a workshop, a studio, or a quiet corner of your home, there is a place for your work here.</p><p>Browse at your own pace. Ask the artisan about their piece. Agree delivery directly, and pay on delivery or handover.</p><div className={styles.actions}><Link className={styles.creamButton} href="/products">Find your next keepsake ↗</Link><Link className={styles.textLink} href={user?.role === "artisan" ? "/studio" : "/signup?role=artisan"}>{user?.role === "artisan" ? "Visit your studio" : "Share your craft"} →</Link></div></div>
    </section>
    <footer className={styles.footer}><span>The HandArt</span><p>Thoughtfully found. Personally made.</p><Link href="/products">Continue exploring ↗</Link></footer>
  </article>;
}
