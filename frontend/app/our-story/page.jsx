"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import styles from "./story.module.css";

const crafts = [
  { id: "kantha", name: "Kantha", region: "West Bengal", detail: "Running stitches, embroidered motifs and stories carried in cloth. This postcard celebrates the textile traditions of Bengal.", category: "Textiles" },
  { id: "blue-pottery", name: "Blue Pottery", region: "Rajasthan", detail: "Floral patterns in cobalt blue bring this illustrated postcard of Jaipur’s pottery tradition to life.", category: "Pottery" },
  { id: "madhubani", name: "Madhubani Painting", region: "Bihar", detail: "Nature, daily life and sacred stories meet in the richly patterned visual language of Mithila.", category: "Paintings" },
  { id: "chikankari", name: "Chikankari", region: "Uttar Pradesh", detail: "Delicate white embroidery and floral details are at the heart of this postcard celebrating Lucknow’s craft tradition.", category: "Textiles" },
  { id: "bidriware", name: "Bidriware", region: "Karnataka", detail: "Silver inlay against dark metal creates the striking contrast celebrated in this illustration of Bidar’s metalwork.", category: null },
  { id: "longpi", name: "Longpi Pottery", region: "Manipur", detail: "Dark hand-shaped vessels and cane details take centre stage in this postcard celebrating Longpi pottery.", category: "Pottery" },
  { id: "dhokra", name: "Dhokra Art", region: "Odisha", detail: "Figures, animals and folk motifs bring lost-wax metal casting to life. This postcard focuses on Odisha, one of the regions where Dhokra is practised.", category: null },
  { id: "pashmina", name: "Pashmina", region: "Jammu & Kashmir", detail: "Fine woven wool, rich patterns and mountain landscapes come together in this postcard inspired by Kashmir’s shawl-making tradition.", category: "Textiles" },
];

function Postcard({ craft, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; trigger?.focus(); };
  }, []);
  return <dialog ref={ref} className={styles.dialog} aria-labelledby="postcard-title" onCancel={close} onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className={styles.dialogBody}>
      <button className={styles.close} onClick={close} aria-label="Close postcard" autoFocus>×</button>
      <img src={`/story/${craft.id}.webp`} alt={`${craft.name}: illustrated postcard of ${craft.region}`} width="1000" height="1333" />
      <div className={styles.dialogCopy}><p className={styles.eyebrow}>A postcard from {craft.region}</p><h2 id="postcard-title">{craft.name}</h2><p>{craft.detail}</p><p className={styles.fine}>An illustrated celebration of craft, not a product listing.</p><Link className={styles.button} href={craft.category ? `/products?category=${craft.category}` : "/products"}>Explore {craft.category?.toLowerCase() || "the collection"} ↗</Link></div>
    </div>
  </dialog>;
}

export default function OurStoryPage() {
  const { darkMode } = useApp();
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState(null);
  return <article className={`${styles.story} ${darkMode ? styles.night : ""}`}>
    <header className={styles.titleBar}><span>THE HANDART JOURNAL</span><p>Our story</p><span>HANDS · HERITAGE · HOME</span></header>
    <section className={styles.hero} aria-labelledby="story-heading">
      <div className={styles.heroWords}><p className={styles.eyebrow}>The art of making</p><h1 id="story-heading" lang="hi">कारीगरी</h1><p className={styles.translation}>Karigari / craftsmanship</p><p className={styles.definition}>An idea, shaped by hand.<br/>A tradition, carried with care.</p><a href="#craft-map" className={styles.textLink}>Begin the journey <span aria-hidden="true">↓</span></a></div>
      <div className={styles.collage}>
        <motion.figure className={styles.artPhoto} initial={false} animate={reduce ? {} : { y: [12, 0] }} transition={{ duration: .8 }}><img src="/story/traditional-art.webp" alt="Colourful traditional devotional painting" width="735" height="899" /></motion.figure>
        <motion.figure className={styles.brassPhoto} initial={false} animate={reduce ? {} : { y: [22, 0] }} transition={{ duration: .9 }}><img src="/story/brass.webp" alt="A brass Dhokra musician figure" width="736" height="736" fetchPriority="high" /></motion.figure>
        <motion.figure className={styles.artistsPhoto} initial={false} animate={reduce ? {} : { y: [30, 0] }} transition={{ duration: 1 }}><img src="/story/artists.webp" alt="Artisans painting detailed figures together" width="735" height="765" /></motion.figure>
        <motion.figure className={styles.potteryPhoto} initial={false} animate={reduce ? {} : { y: [38, 0] }} transition={{ duration: 1.1 }}><img src="/story/painting-pottery.webp" alt="A hand painting a blue floral ceramic bowl" width="736" height="977" /></motion.figure>
        <p className={styles.collageCaption}>Every piece has<br/>a story <em>of its own.</em></p>
        <span className={styles.flower} aria-hidden="true">✺</span>
      </div>
    </section>

    <section className={styles.mapSection} id="craft-map" aria-labelledby="map-heading">
      <div className={styles.sectionHeading}><p className={styles.eyebrow}>Many places. Many hands. One shared love of craft.</p><h2 id="map-heading">Know the stories <em>of India.</em></h2><p>A journey through colour, material and the people who keep making.</p></div>
      <div className={styles.mapLayout}>
        <div className={styles.mapNote}><span className={styles.chapter}>01 / A living heritage</span><p>From a single stitch<br/>to a carefully shaped vessel,<br/>there is a world to discover.</p><span lang="hi" className={styles.hindiNote}>हर कला, एक कहानी।</span></div>
        <figure className={styles.mapFigure}><img src="/story/india.webp" alt="Decorative illustrated map of India filled with regional craft motifs" width="1200" height="1600" loading="lazy"/><figcaption>Illustrated craft map · Artistic representation</figcaption></figure>
        <nav className={styles.regionIndex} aria-label="Explore regional craft postcards"><span className={styles.chapter}>Choose a story</span>{crafts.map((craft, index) => <button key={craft.id} onClick={() => setSelected(craft)} aria-haspopup="dialog"><span className={styles.number}>{String(index + 1).padStart(2, "0")}</span><span>{craft.name}<small>{craft.region}</small></span><span aria-hidden="true">↗</span></button>)}</nav>
      </div>
    </section>

    <section className={styles.archive} id="postcards" aria-labelledby="archive-heading">
      <div className={styles.archiveHeader}><div><p className={styles.eyebrow}>The HandArt postcard collection</p><h2 id="archive-heading">Little windows.<br/><em>Extraordinary stories.</em></h2></div><p>Pick a postcard.<br/>Take a closer look at the craft.</p></div>
      <div className={styles.cards}>{crafts.map((craft, index) => <motion.div key={craft.id} className={styles.cardWrap} initial={false} whileInView={reduce ? {} : { y: [16, 0] }} viewport={{ once: true, amount: .1 }} transition={{ duration: .5 }}>
        <button className={styles.postcard} onClick={() => setSelected(craft)} aria-label={`Open ${craft.name} postcard`} aria-haspopup="dialog"><span className={styles.perforated}><img src={`/story/${craft.id}.webp`} alt={`${craft.name}, ${craft.region}`} width="1000" height="1333" loading="lazy"/></span><span className={styles.cardCaption}><span><small>POSTCARD {String(index + 1).padStart(2, "0")} · {craft.region}</small><strong>{craft.name}</strong></span><span className={styles.openIcon} aria-hidden="true">↗</span></span></button>
      </motion.div>)}</div>
    </section>

    <section className={styles.heritage} aria-labelledby="heritage-heading"><div className={styles.heritageCopy}><p className={styles.eyebrow}>The thread that connects us</p><h2 id="heritage-heading" lang="hi">कला: आत्मा की अभिव्यक्ति</h2><p>Art is an expression of the soul. HandArt is a place to discover the work, meet its maker, and carry a little of that story into your own home.</p><Link className={styles.button} href="/products">Discover the collection ↗</Link></div><img src="/story/heritage.webp" alt="Hindi reflection on art and heritage, alongside flowing bands of carved architecture and historic artwork" width="1300" height="1857" loading="lazy"/></section>
    <footer className={styles.footer}><Link href="/">The HandArt</Link><p>Made by hands. Remembered by heart.</p><a href="#story-heading">Back to the beginning ↑</a></footer>
    {selected && <Postcard craft={selected} close={() => setSelected(null)} />}
  </article>;
}
