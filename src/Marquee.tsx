import React from "react"

const DEFAULT_SPEED = 60;
const BASE_SPEED = 60;
const DEFAULT_PAUSE_ON_HOVER = true;
const DEFAULT_PLAY = true;
const DEFAULT_LOOP = Infinity;
const BACKWARD_RUNWAY_MS = 24 * 60 * 60 * 1000;

const wrapperStyle: React.CSSProperties = {
	overflow: "hidden",
	width: "100%",
};

const trackStyle: React.CSSProperties = {
	display: "flex",
	width: "max-content",
};

const setStyle: React.CSSProperties = {
	display: "flex",
	alignItems: "center",
};

export interface MarqueeProps {
	children: React.ReactNode
	play?: boolean
	speed?: number
	loop?: number
	pauseOnHover?: boolean
	className?: string
	loopClassName?: string
	rootClassName?: string
	onComplete?: () => void
}

export default function Marquee(props: MarqueeProps) {
	const [copyCount, setCopyCount] = React.useState<number>(2)
	const [width, setWidth] = React.useState<number>(0)
	const [isHovered, setIsHovered] = React.useState<boolean>(false)
	const [reducedMotion, setReducedMotion] = React.useState<boolean>(false)

	const wrapperRef = React.useRef<HTMLDivElement>(null)
	const singleSetRef = React.useRef<HTMLDivElement>(null)
	const trackRef = React.useRef<HTMLDivElement>(null)
	const animationRef = React.useRef<Animation | null>(null)
	const resumeRef = React.useRef<{ iteration: number; progress: number; offsetPx: number } | null>(null)

	const speed = props.speed ?? DEFAULT_SPEED
	const pauseOnHover = props.pauseOnHover ?? DEFAULT_PAUSE_ON_HOVER
	const play = props.play ?? DEFAULT_PLAY
	const loop = props.loop ?? DEFAULT_LOOP

	// Read when (re)creating the animation, without making speed a dependency of that effect.
	const rateRef = React.useRef(speed / BASE_SPEED)
	rateRef.current = speed / BASE_SPEED

	const onCompleteRef = React.useRef(props.onComplete)
	React.useEffect(() => {
		onCompleteRef.current = props.onComplete;
	}, [props.onComplete])

	React.useEffect(() => {
		const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReducedMotion(mq.matches);
		const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
		mq.addEventListener("change", handler);
		return () => mq.removeEventListener("change", handler);
	}, [])

	const recompute = React.useCallback(() => {
		const wrapper = wrapperRef.current;
		const track = trackRef.current;
		const singleSet = singleSetRef.current;
		if (!wrapper || !track || !singleSet) {
			return;
		}

		// The loop period is the distance from one copy's start to the next one's: the set's
		// border box plus its horizontal margins plus the track's gap. Computed styles give
		// fractional layout values (offsetWidth is rounded to an integer) and are unaffected
		// by transforms, so the animated distance matches the real period exactly.
		const setCss = getComputedStyle(singleSet);
		const px = (value: string) => parseFloat(value) || 0;
		let borderBoxWidth = px(setCss.width);
		if (setCss.boxSizing !== "border-box") {
			borderBoxWidth += px(setCss.paddingLeft) + px(setCss.paddingRight) + px(setCss.borderLeftWidth) + px(setCss.borderRightWidth);
		}

		const period = borderBoxWidth + px(setCss.marginLeft) + px(setCss.marginRight) + px(getComputedStyle(track).columnGap);
		if (period <= 0) {
			return;
		}

		const needed = Math.ceil(wrapper.clientWidth / period) + 1;
		setCopyCount(Math.max(needed, 2));
		setWidth((prev) => Math.abs(prev - period) < 0.001 ? prev : period);
	}, [])

	React.useEffect(() => {
		recompute();
		const resizeObserver = new ResizeObserver(recompute);
		if (wrapperRef.current) {
			resizeObserver.observe(wrapperRef.current);
		}

		if (singleSetRef.current) {
			resizeObserver.observe(singleSetRef.current);
		}

		return () => resizeObserver.disconnect();
	}, [recompute])

	// Margin or gap changes from new class names don't resize the observed boxes.
	React.useEffect(() => {
		recompute();
	}, [recompute, props.className, props.loopClassName])

	const durationMs = React.useMemo(() => {
		return (width / BASE_SPEED) * 1000;
	}, [width])

	React.useEffect(() => {
		const track = trackRef.current;
		if (!track || width === 0) {
			return;
		}

		const keyframes = [
			{ transform: 'translate3d(0px, 0px, 0px)' },
			{ transform: `translate3d(${-width}px, 0px, 0px)` }
		];

		const animation = track.animate(keyframes, {
			duration: durationMs,
			iterations: loop === Infinity ? Infinity : loop,
			fill: "forwards",
			easing: "linear",
		});

		// Resume at the same pixel offset rather than the same fraction of the loop: when the
		// width changes, a fraction would land on a different position and the content would jump.
		// Setting startTime (instead of currentTime) with the final rate already applied also
		// skips the pending-play phase, which would otherwise hold the content for a frame.
		const resume = resumeRef.current;
		if (resume) {
			const offsetPx = resume.progress >= 1 ? width : resume.offsetPx % width;
			const resumeTime = ((resume.iteration * width + offsetPx) / BASE_SPEED) * 1000;
			const timelineTime = document.timeline.currentTime;
			const rate = rateRef.current;
			if (typeof timelineTime === "number" && rate !== 0) {
				animation.playbackRate = rate;
				animation.startTime = timelineTime - resumeTime / rate;
			}
			else {
				animation.currentTime = resumeTime;
			}
		}

		animation.onfinish = () => {
			if (animation.playbackRate > 0) {
				onCompleteRef.current?.();
			}
		};

		animationRef.current = animation;

		return () => {
			const timing = animation.effect?.getComputedTiming();
			const progress = timing?.progress ?? 0;
			const iteration = timing?.currentIteration ?? 0;
			resumeRef.current = { iteration, progress, offsetPx: progress * width };
			animation.cancel();
		};
	}, [width, durationMs, loop]);

	React.useEffect(() => {
		const animation = animationRef.current;
		if (!animation) {
			return;
		}

		const isRunning = play && !isHovered && !reducedMotion;
		if (isRunning) {
			if (animation.playState === "paused") {
				animation.play();
			}
		}
		else {
			if (animation.playState === "running") {
				animation.pause();
			}
		}

		const rate = speed / BASE_SPEED;
		if (rate < 0 && loop === Infinity && typeof animation.currentTime === "number") {
			if (animation.currentTime < BACKWARD_RUNWAY_MS) {
				animation.currentTime = (animation.currentTime % durationMs) + Math.ceil(BACKWARD_RUNWAY_MS / durationMs) * durationMs;
			}
		}

		animation.updatePlaybackRate(rate);
	}, [speed, play, isHovered, reducedMotion, width, durationMs, loop]);

	const handleMouseEnter = React.useCallback(() => {
		if (pauseOnHover) {
			setIsHovered(true);
		}
	}, [pauseOnHover])

	const handleMouseLeave = React.useCallback(() => {
		setIsHovered(false);
	}, [])

	return (
		<div ref={wrapperRef} style={wrapperStyle} className={props.rootClassName} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
			<div
				ref={trackRef}
				style={trackStyle}
				className={props.loopClassName}
				aria-hidden="false">
				<div ref={singleSetRef} style={setStyle} className={props.className}>
					{props.children}
				</div>

				{Array.from({ length: copyCount - 1 }).map((_, i) => (
					<div key={i} style={setStyle} className={props.className} aria-hidden="true">
						{props.children}
					</div>
				))}
			</div>
		</div>
	)
}
