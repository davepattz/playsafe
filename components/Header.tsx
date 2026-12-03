import Image from "next/image";
import Link from "next/link";
import { monetisationEnabled } from "@/lib/monetisation";
import ThemeControl from "./ThemeControl";

export default function Header({ showMonetisation = monetisationEnabled() }: { showMonetisation?: boolean }) {
  return (
    <header className="w-full border-b border-ps-chrome-border bg-ps-canvas text-ps-muted [font-family:var(--font-lato),sans-serif]">
      <div className="mx-auto grid min-h-16 w-full max-w-[1222px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center px-3 py-2 sm:px-8">
        <Link href="/" aria-label="PlaySafe home" className="col-start-2 row-start-1 inline-flex min-h-11 items-center">
          <Image src="/logo.svg" width={174} height={28} alt="" className="theme-logo-light h-auto w-28 sm:w-[174px]" />
          <Image src="/logo-dark.svg" width={174} height={28} alt="" className="theme-logo-dark h-auto w-28 sm:w-[174px]" />
        </Link>
        <nav aria-label="Main" className="col-span-3 row-start-2 flex items-center justify-center gap-4 text-sm md:col-span-1 md:col-start-1 md:row-start-1 md:justify-start lg:gap-6">
          <Link href="/about" className="inline-flex min-h-11 items-center hover:underline">About</Link>
          <Link href="/blog" className="inline-flex min-h-11 items-center hover:underline">Blog</Link>
          <Link href="/compare" className="inline-flex min-h-11 items-center hover:underline">Compare</Link>
          <Link href="/faq" className="inline-flex min-h-11 items-center hover:underline">FAQ</Link>
        </nav>
        <div className="col-start-3 row-start-1 flex items-center justify-self-end">
          {showMonetisation && <a href="https://buymeacoffee.com/playsafegames" target="_blank" rel="noopener noreferrer"
            aria-label="Donate to PlaySafe (opens in a new tab)"
            className="group inline-flex size-11 shrink-0 items-center justify-center">
            <Image src="/heart.svg" width={24} height={24} alt=""
              className="size-6 translate-x-2 motion-safe:transition-transform motion-safe:group-hover:scale-125" />
          </a>}
          <ThemeControl />
        </div>
      </div>
    </header>
  );
}
