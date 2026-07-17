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
	const resumeProgressRef = React.useRef<number>(0)

	const speed = props.speed ?? DEFAULT_SPEED
	const pauseOnHover = props.pauseOnHover ?? DEFAULT_PAUSE_ON_HOVER
	const play = props.play ?? DEFAULT_PLAY
	const loop = props.loop ?? DEFAULT_LOOP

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
		const singleSet = singleSetRef.current;
		if (!wrapper || !singleSet) {
			return;
		}

		const wrapperWidth = wrapper.offsetWidth;
		const singleWidth = singleSet.offsetWidth;
		if (singleWidth === 0) {
			return;
		}

		const needed = Math.ceil(wrapperWidth / singleWidth) + 1;
		setCopyCount(Math.max(needed, 2));
		setWidth(singleWidth);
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

		if (resumeProgressRef.current > 0) {
			animation.currentTime = resumeProgressRef.current * durationMs;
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
			resumeProgressRef.current = iteration + progress;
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
