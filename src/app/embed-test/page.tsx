import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";

export const metadata: Metadata = {
  title: "Interactive Demo — Saarthi",
  description: "Talk to a realistic page and see Saarthi understand and guide its visible interface.",
};

const filters = ["Design", "Engineering", "Marketing", "Operations"];

export default function EmbedTestPage() {
  return (
    <main className="min-h-screen bg-[#eef2f6] text-[#162132]">
      <header className="border-b border-[#162132]/8 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link className="text-sm font-black" href="/">← Back to Saarthi</Link>
          <span className="rounded-full bg-[#e8f7ee] px-3 py-1.5 text-[11px] font-black text-[#28764a]">Live embed</span>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[310px_1fr]">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <span className="text-[11px] font-black uppercase tracking-[.16em] text-[#e8633f]">Try it yourself</span>
          <h1 className="mt-4 text-4xl font-black leading-[1.02] tracking-[-.05em]">This is an ordinary page.</h1>
          <p className="mt-5 text-sm leading-7 text-[#667181]">
            Press the Saarthi mic in the corner and ask what this page does,
            where the search field is, or to click a team filter.
          </p>
          <div className="mt-7 rounded-2xl border border-[#162132]/8 bg-white p-4 shadow-sm">
            <strong className="text-xs">Good things to ask</strong>
            <ul className="mt-3 grid gap-2 text-xs leading-5 text-[#667181]">
              <li>“What can I do on this page?”</li>
              <li>“Where do I search for people?”</li>
              <li>“Show me the engineering filter.”</li>
              <li>“Click the marketing filter.”</li>
            </ul>
          </div>
          <p className="mt-4 text-[10px] leading-5 text-[#8b94a1]">
            Clicking or filling waits for your confirmation inside the widget.
          </p>
        </aside>

        <section className="overflow-hidden rounded-[24px] border border-[#162132]/8 bg-white shadow-[0_30px_80px_rgba(22,33,50,.12)]">
          <nav className="flex items-center justify-between border-b border-[#162132]/8 px-6 py-5">
            <div>
              <span className="text-[10px] font-black tracking-[.18em] text-[#5a46c7]">NORTHSTAR</span>
              <h2 className="mt-1 text-xl font-black">People directory</h2>
            </div>
            <button className="rounded-xl bg-[#162132] px-4 py-2.5 text-xs font-black text-white" type="button">Invite teammate</button>
          </nav>

          <div className="p-6">
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <label>
                <span className="sr-only">Search people</span>
                <input
                  className="h-12 w-full rounded-xl border border-[#162132]/12 bg-[#f8fafc] px-4 text-sm outline-none transition focus:border-[#5a46c7]"
                  placeholder="Search by name, role, or location"
                  type="search"
                />
              </label>
              <button className="h-12 rounded-xl border border-[#162132]/10 px-4 text-xs font-black" type="button">Sort: Recently active</button>
            </div>

            <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter by team">
              {filters.map((filter) => (
                <button className="rounded-full border border-[#162132]/10 bg-[#f8fafc] px-4 py-2 text-xs font-bold transition hover:border-[#5a46c7] hover:bg-[#f0edff]" key={filter} type="button">
                  {filter}
                </button>
              ))}
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {[
                ["AM", "Aisha Mehta", "Product designer", "Bengaluru"],
                ["RK", "Rohan Kapoor", "Frontend engineer", "Mumbai"],
                ["SK", "Sara Khan", "Growth lead", "Delhi"],
                ["VN", "Vikram Nair", "Operations manager", "Pune"],
              ].map(([initials, name, role, city], index) => (
                <article className="rounded-2xl border border-[#162132]/8 p-4" key={name}>
                  <div className="flex items-center gap-3">
                    <span className={`grid h-11 w-11 place-items-center rounded-xl text-xs font-black ${index % 2 ? "bg-[#e8f7ee] text-[#28764a]" : "bg-[#f0edff] text-[#5a46c7]"}`}>{initials}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-black">{name}</h3>
                      <p className="mt-1 text-xs text-[#6c7685]">{role}</p>
                    </div>
                    <button aria-label={`Open profile for ${name}`} className="rounded-lg border border-[#162132]/10 px-3 py-2 text-xs font-black" type="button">View</button>
                  </div>
                  <div className="mt-4 flex justify-between border-t border-[#162132]/7 pt-3 text-[10px] font-bold text-[#8b94a1]">
                    <span>{city}</span><span>Active today</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>

      <Script src="/widget.js" data-site-id="northstar-demo" strategy="afterInteractive" />
    </main>
  );
}
