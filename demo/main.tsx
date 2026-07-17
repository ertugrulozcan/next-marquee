import React from "react"
import { createRoot } from "react-dom/client"
import Marquee from "../src/Marquee"

const NEWS = [
	"Compositor-driven: zero main-thread work per frame",
	"Seamless runtime speed changes via updatePlaybackRate()",
	"Reverse scrolling with negative speed",
	"Phase-preserving resize — never snaps back to start",
	"Respects prefers-reduced-motion",
]

function Chip(props: { children: React.ReactNode }) {
	return <span className="chip">{props.children}</span>
}

function HeroTicker() {
	return (
		<Marquee speed={90} pauseOnHover={false} className="hero-set">
			{["NEXT-MARQUEE", "60 FPS", "WAAPI", "ZERO JANK", "SSR-SAFE"].map((t) => (
				<span key={t} className="hero-item">{t}<i className="dot" /></span>
			))}
		</Marquee>
	)
}

function BasicDemo() {
	return (
		<Marquee speed={70} className="news-set">
			{NEWS.map((t) => <Chip key={t}>{t}</Chip>)}
		</Marquee>
	)
}

function ScrubDemo() {
	const [dir, setDir] = React.useState<0 | 1 | -1>(0)
	const speed = dir === -1 ? -800 : dir === 1 ? 800 : 60

	const hold = (d: 1 | -1) => ({
		onPointerDown: () => setDir(d),
		onPointerUp: () => setDir(0),
		onPointerLeave: () => setDir(0),
	})

	return (
		<div>
			<Marquee speed={speed} pauseOnHover={false} className="news-set">
				{NEWS.map((t, i) => <Chip key={t}>{String(i + 1).padStart(2, "0")} · {t}</Chip>)}
			</Marquee>
			<div className="controls">
				<button className="btn" {...hold(-1)}>◀◀ hold to rewind</button>
				<span className="speed-readout">{speed} px/s</span>
				<button className="btn" {...hold(1)}>hold to fast-forward ▶▶</button>
			</div>
			<p className="hint text-center">
				Press and hold. Notice the marquee resumes exactly where it was — no position jump, because speed is applied with <code>updatePlaybackRate()</code> on a fixed timeline.
			</p>
		</div>
	)
}

function HoverDemo() {
	return (
		<div>
			<Marquee speed={200} pauseOnHover className="news-set">
				{["Hover me to pause", "Move away to resume", "Position is preserved"].map((t) => (
					<Chip key={t}>{t}</Chip>
				))}
			</Marquee>
			<p className="hint text-center">
				<code>pauseOnHover</code> defaults to <code>true</code>. Pausing preserves the exact position.
			</p>
		</div>
	)
}

function LoopDemo() {
	const [runId, setRunId] = React.useState(0)
	const [done, setDone] = React.useState(false)

	return (
		<div>
			<Marquee key={runId} speed={220} loop={3} pauseOnHover={false} onComplete={() => setDone(true)} className="news-set">
				<Chip>This marquee stops after 3 passes</Chip>
			</Marquee>
			<div className="controls">
				<span className={`status ${done ? "status-done" : ""}`}>{done ? "onComplete fired ✓" : "running…"}</span>
				<button className="btn" onClick={() => { setDone(false); setRunId((n) => n + 1); }}>restart</button>
			</div>
			<p className="hint text-center">
				Finite <code>loop</code> stops at the end position and fires <code>onComplete</code> once.
			</p>
		</div>
	)
}

function GradientDemo() {
	return (
		<div className="gradient-container">
			<Marquee speed={70} pauseOnHover={false} className="news-set">
				{NEWS.map((t) => <Chip key={t}>{t}</Chip>)}
			</Marquee>

			<div className="left-gradient"></div>
			<div className="right-gradient"></div>
		</div>
	)
}

function App() {
	return (
		<React.Fragment>
			<header className="hero">
				<div className="hero-board"><HeroTicker /></div>
				<h1>next-marquee</h1>
				<p className="tagline">A React marquee that lives on the compositor thread.<br />Change speed, scrub backwards, resize the window — it never skips a beat.</p>
				<div className="install"><code>npm install next-marquee</code></div>
				<nav className="links">
					<a href="https://www.npmjs.com/package/next-marquee">npm</a>
					<a href="https://github.com/ertugrulozcan/next-marquee">GitHub</a>
				</nav>
			</header>

			<main>
				<section>
					<h2>01 — Basic ticker</h2>
					<BasicDemo />
				</section>

				<section>
					<h2>02 — Press-and-hold scrubbing</h2>
					<ScrubDemo />
				</section>

				<section>
					<h2>03 — Pause on hover</h2>
					<HoverDemo />
				</section>

				<section>
					<h2>04 — Finite loop &amp; onComplete</h2>
					<LoopDemo />
				</section>

				<section>
					<h2>05 — Gradient</h2>
					<GradientDemo />
				</section>
			</main>

			<footer>
				<p>
					MIT licensed. If your OS has "reduce motion" enabled, every marquee on this page is intentionally still.
				</p>
				<a href={"https://github.com/ertugrulozcan/next-marquee"} target="_blank">
					Ertuğrul Özcan
				</a>
			</footer>
		</React.Fragment>
	)
}

const rootElement = document.getElementById("root");
if (rootElement) {
	createRoot(rootElement).render(<App />);
}
