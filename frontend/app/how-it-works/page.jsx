"use client";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import styles from "./page.module.css";

export default function HowItWorks() {
  const { user, darkMode } = useApp();
  return <article className={styles.page} data-dark={darkMode}>
    <header><p className={styles.kicker}>A home for handmade</p><h1>Make. Share. Connect.</h1><p>HandArt is welcoming its first artisans. Student creators, independent makers and handmade businesses can join and list their own available products.</p>
      <Link className={styles.button} href={user?.role === "artisan" ? "/studio" : user ? "/my-account" : "/signup?role=artisan"}>{user?.role === "artisan" ? "Open your studio" : user ? "Open your account" : "Join as an artisan"}</Link>
    </header>
    <section><h2>Start your artisan studio</h2><ol>
      <li><strong>Create an artisan account.</strong> Use an email you check regularly and verify it from your profile.</li>
      <li><strong>Complete your profile.</strong> Add your craft story, location and current contact details. Keep your account email reachable for buyer enquiries and order notices.</li>
      <li><strong>Add your own products.</strong> Upload photos of what you actually make, describe materials and dimensions, and set an accurate price and available stock. Only list items you can fulfil.</li>
      <li><strong>Agree delivery with the buyer.</strong> Confirm timing, charges and return arrangements before dispatch. Update the order in your studio as you process and ship it.</li>
      <li><strong>Confirm collection accurately.</strong> Mark payment collected only after receiving the money and completing delivery or handover.</li>
    </ol></section>
    <section><h2>Payments and commission</h2><p>Buyers pay the artisan directly by cash on delivery or at handover. HandArt charges 0% commission. Online payment through HandArt is not available. The product total does not include delivery charges agreed separately with the artisan.</p></section>
    <section id="delivery"><h2>Delivery, cancellation and returns</h2><p>The artisan arranges shipping or local handover. Confirm the delivery area, expected arrival, any delivery charge, and the return or damaged-item arrangement directly with them before dispatch. There is no single delivery time or return window for all artisans.</p><p>To request cancellation or report a problem, use <strong>Contact artisan</strong> on your order. The artisan can cancel an eligible order before shipping. New unpaid COD orders that remain unprocessed expire after 48 hours; processing or shipped orders do not automatically expire. Status updates can be delayed if the service is temporarily unavailable.</p><p>Buyers verify their email before ordering. After delivery and payment, they can leave a product review.</p></section>
    <section id="contact"><h2>Contact HandArt</h2><p>For account access, listing problems, or help reaching an artisan, email <a href="mailto:sujaykrsingh999@gmail.com">sujaykrsingh999@gmail.com</a>. Include the relevant order or listing reference. Do not send passwords, OTPs or payment secrets.</p><p>Order delivery and return arrangements are handled directly with the artisan. HandArt support can help with using the website.</p></section>
    <section><h2>For visitors</h2><p>Only listings in the collection are offered for purchase. Images in Our Story and the craft categories illustrate craft traditions; they are not offers for sale. If the collection is empty, there are no products available to order yet.</p><Link href="/products">Explore the collection →</Link></section>
  </article>;
}
