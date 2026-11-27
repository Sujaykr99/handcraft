"use client";
export default function ErrorPage({ reset }) {
  return <section style={{padding:"8rem 2rem"}}><h1>This page could not load.</h1>
    <button onClick={reset}>Try again</button></section>;
}
