import Link from "next/link";

export default function NotFoundPage() {
  return <main className="p-10"><h1>This page is unavailable</h1><Link href="/">Open your workspace</Link></main>;
}
