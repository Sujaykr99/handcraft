import { Suspense } from "react";
import ProductsClient from "./ProductsClient";

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: "4rem", textAlign: "center", fontFamily: "'Plus Jakarta Sans', sans-serif", color: "#6b6560" }}>
          Loading...
        </div>
      }
    >
      <ProductsClient />
    </Suspense>
  );
}
