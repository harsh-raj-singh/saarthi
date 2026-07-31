import Link from "next/link";
import { CopySnippetButton } from "@/components/CopySnippetButton";

const snippet = `<script
  src="https://your-saarthi.app/widget.js"
  data-site-id="your-site"
  async
></script>`;

const abilities = [
  {
    number: "01",
    title: "Understands the visible page",
    copy: "Saarthi reads titles, headings, helpful text, and the controls currently in view—without a site-specific flow.",
  },
  {
    number: "02",
    title: "Points to the right place",
    copy: "Ask “Where is account settings?” and the relevant control scrolls into view with a clear visual spotlight.",
  },
  {
    number: "03",
    title: "Acts only with permission",
    copy: "Focusing and highlighting are instant. Clicking or filling always pauses for a clear confirmation.",
  },
];

const steps = [
  ["Add one script", "Drop the embed before the closing body tag. No framework adapter is required."],
  ["Saarthi maps the view", "On a voice turn, it creates a compact, privacy-aware snapshot of the visible interface."],
  ["The user talks naturally", "Saarthi answers in English, Hindi, or Hinglish and can guide the page in real time."],
];

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
      <path d="M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}

export function SaarthiHome() {
  return (
    <main>
      <nav className="nav shell" aria-label="Main navigation">
        <Link className="brand" href="/" aria-label="Saarthi home">
          <span className="brand-mark">S</span>
          <span>Saarthi</span>
        </Link>
        <div className="nav-links">
          <a href="#capabilities">Capabilities</a>
          <a href="#install">Install</a>
          <Link className="nav-cta" href="/embed-test">Try the demo <ArrowIcon /></Link>
        </div>
      </nav>

      <section className="hero shell">
        <div className="hero-copy">
          <div className="eyebrow"><span /> One copilot. Any interface.</div>
          <h1>Let people <em>talk</em> to your website.</h1>
          <p>
            Saarthi understands what is visible, explains what the page does,
            and guides people to the right control—in natural conversation.
          </p>
          <div className="hero-actions">
            <Link className="button primary" href="/embed-test">Talk to a live page <ArrowIcon /></Link>
            <a className="button quiet" href="#install">See the embed <span>↓</span></a>
          </div>
          <div className="trust-line">
            <span><b>01</b> script tag</span>
            <span><b>0</b> site-specific flows</span>
            <span><b>3</b> languages</span>
          </div>
        </div>

        <div className="hero-stage" aria-label="Illustration of Saarthi guiding a website">
          <div className="stage-glow" />
          <div className="browser">
            <div className="browser-bar">
              <div className="traffic"><i /><i /><i /></div>
              <div className="address"><span>◇</span> atlas.travel/explore</div>
              <span className="browser-menu">•••</span>
            </div>
            <div className="browser-body">
              <div className="demo-nav"><strong>ATLAS</strong><span>Discover &nbsp; Trips &nbsp; Saved</span><i /></div>
              <div className="demo-copy">
                <span>YOUR NEXT JOURNEY</span>
                <h2>Find somewhere<br />worth remembering.</h2>
                <div className="fake-lines"><i /><i /></div>
              </div>
              <div className="search-row">
                <div><small>WHERE</small><strong>Kyoto, Japan</strong></div>
                <div><small>WHEN</small><strong>Oct 12—18</strong></div>
                <button>Explore stays</button>
              </div>
              <div className="spotlight"><span>Here it is</span></div>
            </div>
          </div>
          <div className="voice-card">
            <div className="voice-top">
              <span className="voice-mark">S</span>
              <div><strong>Saarthi</strong><small><i /> listening</small></div>
              <span className="wave"><i /><i /><i /><i /><i /></span>
            </div>
            <p>“The search button is at the bottom right of the form. I&apos;ve highlighted it for you.”</p>
            <button aria-label="Voice conversation active"><MicIcon /></button>
          </div>
          <div className="speech-chip">Where do I search?</div>
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div>EXPLAIN <i /> LOCATE <i /> HIGHLIGHT <i /> FOCUS <i /> CLICK WITH PERMISSION <i /> ENGLISH <i /> हिंदी <i /> HINGLISH <i /> EXPLAIN <i /> LOCATE <i /> HIGHLIGHT</div>
      </div>

      <section className="section shell" id="capabilities">
        <div className="section-heading">
          <div>
            <span className="kicker">Built for the whole web</span>
            <h2>Context without<br />the configuration.</h2>
          </div>
          <p>
            The first phase stays intentionally lean. Saarthi learns from the
            page in front of the user instead of requiring a hand-authored map.
          </p>
        </div>
        <div className="ability-grid">
          {abilities.map((ability) => (
            <article className="ability" key={ability.number}>
              <span>{ability.number}</span>
              <div className={`ability-visual visual-${ability.number}`}>
                {ability.number === "01" && <><i /><i /><i /><b>Recognized</b></>}
                {ability.number === "02" && <><i /><b>Account settings</b></>}
                {ability.number === "03" && <><b>Click “Continue”?</b><i>Allow</i><i>Cancel</i></>}
              </div>
              <h3>{ability.title}</h3>
              <p>{ability.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="install-section" id="install">
        <div className="shell install-grid">
          <div className="install-copy">
            <span className="kicker light">Deliberately small</span>
            <h2>One script.<br />That&apos;s the setup.</h2>
            <p>
              Host Saarthi once and use it across sites. The widget lives in an
              isolated Shadow DOM, so the host page keeps its own design.
            </p>
            <Link className="text-link" href="/embed-test">Open the interactive demo <ArrowIcon /></Link>
          </div>
          <div className="code-card">
            <div className="code-top"><span>HTML</span><CopySnippetButton text={snippet} /></div>
            <pre><code>{snippet}</code></pre>
            <div className="code-note"><span>✓</span> Framework-agnostic · responsive · keyboard accessible</div>
          </div>
        </div>
      </section>

      <section className="section shell process">
        <span className="kicker">How it works</span>
        <div className="process-grid">
          {steps.map(([title, copy], index) => (
            <article key={title}>
              <span>0{index + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="closing shell">
        <div>
          <span className="kicker light">A clearer web, by voice</span>
          <h2>Make every interface<br /><em>feel obvious.</em></h2>
        </div>
        <Link className="button gold" href="/embed-test">Try Saarthi now <ArrowIcon /></Link>
      </section>

      <footer className="shell">
        <Link className="brand" href="/"><span className="brand-mark">S</span><span>Saarthi</span></Link>
        <p>Website guidance that speaks human.</p>
        <span>© {new Date().getFullYear()} Saarthi</span>
      </footer>
    </main>
  );
}
