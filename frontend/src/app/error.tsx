"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="p-10" role="alert">
    <h1>Could not open this view</h1>
    <p>Your saved journals and knowledge remain available. Try opening the view again.</p>
    <button type="button" onClick={reset}>Try again</button>
  </main>;
}
