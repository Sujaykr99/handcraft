import { cache } from "react";
import { notFound } from "next/navigation";
import ProductDetail from "./ProductDetail";

const getProduct = cache(async id => {
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const base = process.env.API_ORIGIN || process.env.NEXT_PUBLIC_API_URL ||
    (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "https://handart-backend.onrender.com");
  const response = await fetch(`${base.replace(/\/$/, "")}/api/products/${id}`,
    { cache: "no-store", signal: AbortSignal.timeout(12000) });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error("Could not load product");
  return response.json();
});

export async function generateMetadata({ params }) {
  const product = await getProduct((await params).id);
  return { title: `${product.title} | HandArt`, description: product.description.slice(0, 155) };
}

export default async function ProductPage({ params }) {
  return <ProductDetail product={await getProduct((await params).id)} />;
}
