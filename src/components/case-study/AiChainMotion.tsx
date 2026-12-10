import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { useInView } from "@/hooks/use-in-view";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { Connector, StepCard } from "./ChainDiagram";
import { CHAIN_SIZES, GATE_PILL } from "./chain-sizes";
import type { AiChainContent, AiChainFix, ChainDiagramContent } from "./types";

// "How I used AI": the AI's first draft of the build chain, corrected one mistake at a time.
// Ported from reference/ai-chain-motion-reference.html (its renderVals() is stageAt() below): the same
// ticks, texts and colours, with positions recomputed from the static chain's sizes (CHAIN_SIZES), so the
// corrected state lines up with ChainDiagram's row: Clear-out, Wall, Paint, the gate, Racking, Signage.
//
// Timeline, one tick per beat: 0-1 the draft; for fix k (1-4) a strike tick (2k: the mistake outlined,
// callout shows the draft) and a fixed tick (2k + 1: the change, callout shows the fix); 10-14 corrected.
// After 14 the stage fades out, jumps back to the draft with transitions off, and fades in again.
// It runs only while on screen. Below md, or with reduced motion, it doesn't animate: the corrected chain
// stands still and the four corrections are listed under it.
//
// Stage coordinates are px from the stage's top-left; everything moving is placed with inline styles
// (left, top, width, height, opacity) so CSS transitions can animate between ticks.

const BEAT_MS = 1100;
const FIX_COUNT = 4;
const LAST_TICK = 14;
// The corrected state that holds still (reduced motion, small screens)
const STATIC_TICK = 13;
// Fade out before the reset, and the pause with transitions off before fading back in (reference timings)
const FADE_MS = 420;
const RESET_MS = 60;

// Transitions from the reference: 600ms, cubic-bezier(.2,.7,.2,1) on every animated property; the stage
// fades over 400ms. Not on the Tailwind scale, so arbitrary transition properties (arbitrary duration
// and ease classes would clash with tailwindcss-animate's utilities of the same name).
const MOTION = "[transition:all_600ms_cubic-bezier(0.2,0.7,0.2,1)]";

// The error outline on a wrong draft element: 2px dashed, 4px out, transparent when not shown.
const outline = (on: boolean) => cn("outline-2 outline-dashed outline-offset-4", on ? "outline-error" : "outline-transparent");

// --- Geometry ---------------------------------------------------------------------------------------

const { card: CARD, cardHeight: CARD_H, connector: CONN, gate: GATE } = CHAIN_SIZES;
// A connector's line stops 8px short of each card (inset-x-2 in Connector)
const LINE_INSET = 8;

const ROW_Y = 150; // the chain row's top
const CENTRE_Y = ROW_Y + CARD_H / 2;
const RACK_DRAFT_Y = 10; // Racking's card above the chain in the draft
// The risk flag (24px tall) overlaps the card's top edge and ends 2px above its title (8px padding)
const FLAG_Y = ROW_Y - 16;

const X_WALL = CARD + CONN;
const X_PAINT = 2 * (CARD + CONN);
const PAINT_END = X_PAINT + CARD;
// Draft: the drying card where the gate will be; Racking sits above it, Signage after it
const X_DRY = PAINT_END + CONN;
const X_SIGN_DRAFT = X_DRY + CARD + CONN;
// Corrected: Paint, the gate, Racking, a connector, Signage (as in ChainDiagram)
const X_GATE = PAINT_END;
const X_RACK = X_GATE + GATE;
const X_SIGN = X_RACK + CARD + CONN;
const STAGE_W = X_SIGN + CARD; // 968

// The gate's pill, as ChainDiagram draws it: 120 wide (px-5 around "+24h dry time"), 30 tall (py-2,
// 12px line, 1px border), centred in the gate, 20px under the centre line (mt-5).
const PILL_W = 120;
const PILL_H = 30;
const PILL_X = X_GATE + (GATE - PILL_W) / 2;
const PILL_Y = CENTRE_Y + 20;

// Callouts: 380 wide, 40px under the cards, kept inside the stage; a 1px ink leader from 4px under the
// element they describe.
const CALLOUT_W = 380;
const CALLOUT_Y = ROW_Y + CARD_H + 40;
const LEADER_GAP = 4;
// What each fix points at: Paint, the gate, Racking's corrected spot, Paint
const ANCHORS = [X_PAINT + CARD / 2, X_GATE + GATE / 2, X_RACK + CARD / 2, X_PAINT + CARD / 2];

// The tallest callout (two lines of draft, two of fix: 122px) ends at 392
const STAGE_H = 400;
// Still state: the chip moves down next to the chain (14px above the flag, which sits 16px above the
// cards) and the stage is cut to the chain, since the callouts and Racking's draft spot are empty.
const STILL_CHIP_Y = FLAG_Y - 14 - 30;
const STILL_H = PILL_Y + PILL_H + 10 - STILL_CHIP_Y;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// The reference's renderVals(): what every element shows at a tick.
const stageAt = (t: number) => {
  const strike = (k: number) => t === 2 * k;
  const fixed = (k: number) => t >= 2 * k + 1;
  const k = Math.floor(t / 2);
  const n = clamp(k, 1, FIX_COUNT); // the fix the callout is about
  const dry = fixed(2);
  const linked = fixed(3);
  const flagged = fixed(4);
  const leaderTop = n === 2 && t === 5 ? PILL_Y + PILL_H + LEADER_GAP : ROW_Y + CARD_H + LEADER_GAP;
  return {
    done: t >= 2 * FIX_COUNT + 2,
    fixing: t >= 2 && t <= 2 * FIX_COUNT + 1 ? k : 0,
    callout: {
      n,
      visible: t >= 2 && t <= 2 * FIX_COUNT + 1,
      fixedNow: t === 2 * n + 1,
      left: clamp(ANCHORS[n - 1] - CALLOUT_W / 2, 0, STAGE_W - CALLOUT_W),
      leaderX: ANCHORS[n - 1],
      leaderTop,
      leaderH: CALLOUT_Y - leaderTop,
    },
    paintErr: strike(1),
    paintOldStruck: strike(1) || fixed(1),
    paintFixed: fixed(1),
    dryErr: strike(2),
    dry,
    linked,
    branchErr: strike(3),
    rackErr: strike(3),
    ghost: t === 7,
    flagged,
    flagErr: strike(4),
  };
};

// --- Parts --------------------------------------------------------------------------------------------

type Labels = { draft: string; fixed: string };

// A correction: AI DRAFT (ink-muted, struck once fixed) over FIXED (ink, semibold), in the DecisionNote
// layout (label column 64px, dash column 28px). Bordered box, 16px padding.
const FixCallout = ({
  fix,
  labels,
  struck = true,
  showFixed = true,
  className,
  style,
}: {
  fix: AiChainFix;
  labels: Labels;
  struck?: boolean;
  showFixed?: boolean;
  className?: string;
  style?: CSSProperties;
}) => (
  <dl className={cn("flex flex-col gap-2 rounded border border-ink bg-surface p-4", className)} style={style}>
    <div className="flex items-start">
      <dt className="w-16 shrink-0 text-label uppercase text-ink-muted">{labels.draft}</dt>
      <dd className="flex items-start">
        <span aria-hidden="true" className="w-7 shrink-0 text-center text-label text-ink-muted">
          —
        </span>
        <span className={cn("text-annotation text-ink-muted", struck && "line-through")}>{fix.draft}</span>
      </dd>
    </div>
    <div className={cn("flex items-start", MOTION)} style={{ opacity: showFixed ? 1 : 0 }}>
      <dt className="w-16 shrink-0 text-label uppercase text-ink">{labels.fixed}</dt>
      <dd className="flex items-start">
        <span aria-hidden="true" className="w-7 shrink-0 text-center text-label text-ink">
          —
        </span>
        <span className="text-annotation font-semibold text-ink">{fix.fixed}</span>
      </dd>
    </div>
  </dl>
);

// The four corrections as a list: visible under the still chain, sr-only beside the animated one.
const FixList = ({ fixes, labels, className }: { fixes: AiChainFix[]; labels: Labels; className?: string }) => (
  <ol className={cn("grid gap-4 md:grid-cols-2", className)}>
    {fixes.map((fix) => (
      <li key={fix.draft}>
        <FixCallout fix={fix} labels={labels} className="h-full" />
      </li>
    ))}
  </ol>
);

// The stage at one tick. aria-hidden: the FixList carries the content.
const Stage = ({
  tick,
  still,
  content,
  chain,
}: {
  tick: number;
  still: boolean;
  content: AiChainContent;
  chain: ChainDiagramContent;
}) => {
  const s = stageAt(tick);
  // In the still state everything sits higher, so the stage starts at the chip
  const y = (value: number) => value - (still ? STILL_CHIP_Y : 0);
  const [clearOut, wall, paint] = chain.steps;
  const racking = chain.liftedStep;
  const signage = chain.laterSteps[0];
  const fix = content.fixes[s.callout.n - 1];
  const status = s.done
    ? content.status.done
    : s.fixing
      ? content.status.fixing.replace("{n}", String(s.fixing)).replace("{total}", String(FIX_COUNT))
      : content.status.draft;
  const signX = s.linked ? X_SIGN : X_SIGN_DRAFT;
  const flagX = (s.flagged ? X_PAINT : signX) + 8;

  return (
    <div aria-hidden="true" className="relative" style={{ width: STAGE_W, height: still ? STILL_H : STAGE_H }}>
      {/* Status chip */}
      <p
        className={cn(
          "absolute left-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-diagram font-medium",
          MOTION,
          s.done ? "border-ink bg-ink text-surface" : "border-surface-muted bg-surface text-ink-muted",
        )}
        style={{ top: still ? 0 : 16 }}
      >
        {status}
      </p>

      {/* Connectors that never move: Clear-out to Wall, Wall to Paint */}
      <div className="absolute" style={{ left: CARD, top: y(ROW_Y) }}>
        <Connector />
      </div>
      <div className="absolute" style={{ left: X_WALL + CARD, top: y(ROW_Y) }}>
        <Connector />
      </div>
      {/* Paint to the drying card; gives way to the gate's dashed line at fix 2 */}
      <div
        className={cn("absolute h-px bg-ink-muted", MOTION)}
        style={{ left: PAINT_END + LINE_INSET, top: y(CENTRE_Y), width: CONN - 2 * LINE_INSET, opacity: s.dry ? 0 : 1 }}
      />
      <div
        className={cn("absolute border-t border-dashed border-ink-muted", MOTION)}
        style={{ left: X_GATE + 4, top: y(CENTRE_Y), width: GATE - 8, opacity: s.dry ? 1 : 0 }}
      />
      {/* The connector into Signage: after the drying card, then from the gate, then after Racking */}
      <div
        className={cn("absolute h-px bg-ink-muted", MOTION)}
        style={{
          top: y(CENTRE_Y),
          ...(s.linked
            ? { left: X_RACK + CARD + LINE_INSET, width: CONN - 2 * LINE_INSET }
            : s.dry
              ? { left: X_GATE + GATE, width: X_SIGN_DRAFT - LINE_INSET - (X_GATE + GATE) }
              : { left: X_DRY + CARD + LINE_INSET, width: CONN - 2 * LINE_INSET }),
        }}
      />
      {/* Racking's draft branch off Paint: up from Paint's centre, across to Racking. 2px. */}
      {!still && (
        <>
          <div
            className={cn("absolute w-0 border-l-2", s.branchErr ? "border-dashed border-error" : "border-ink-muted", MOTION)}
            style={{
              left: X_PAINT + CARD / 2 - 1,
              top: RACK_DRAFT_Y + CARD_H / 2 - 1,
              height: ROW_Y - (RACK_DRAFT_Y + CARD_H / 2 - 1),
              opacity: s.linked ? 0 : 1,
            }}
          />
          <div
            className={cn("absolute h-0 border-t-2", s.branchErr ? "border-dashed border-error" : "border-ink-muted", MOTION)}
            style={{
              left: X_PAINT + CARD / 2 - 1,
              top: RACK_DRAFT_Y + CARD_H / 2 - 1,
              width: X_DRY - (X_PAINT + CARD / 2 - 1),
              opacity: s.linked ? 0 : 1,
            }}
          />
        </>
      )}

      <StepCard step={clearOut} className="absolute h-20 w-36 snap-start" style={{ left: 0, top: y(ROW_Y) }} />
      <StepCard step={wall} className="absolute h-20 w-36 snap-start" style={{ left: X_WALL, top: y(ROW_Y) }} />
      {/* Paint: its owner changes at fix 1; the at-risk ring arrives at fix 4 */}
      <StepCard
        step={paint}
        className={cn("absolute h-20 w-36 snap-start ring", s.flagged ? "ring-risk" : "ring-transparent", outline(s.paintErr), MOTION)}
        style={{ left: X_PAINT, top: y(ROW_Y) }}
        owner={
          <div className="relative h-6">
            <p
              className={cn("absolute left-0 text-surface-muted", s.paintOldStruck && "line-through", MOTION)}
              style={{ top: s.paintFixed ? -10 : 0, opacity: s.paintFixed ? 0 : 1 }}
            >
              {content.draftPaintOwner}
            </p>
            <p
              className={cn("absolute -left-0.5 rounded-full bg-surface px-2 py-0.5 font-semibold text-project-accent", MOTION)}
              style={{ top: s.paintFixed ? -2 : 10, opacity: s.paintFixed ? 1 : 0 }}
            >
              {paint.owner}
            </p>
          </div>
        }
      />

      {/* Racking's empty draft spot, shown for one beat after it moves into the chain */}
      {!still && (
        <div
          className={cn("absolute rounded border-2 border-dashed border-ink-muted", MOTION)}
          style={{ left: X_DRY, top: RACK_DRAFT_Y, width: CARD, height: CARD_H, opacity: s.ghost ? 1 : 0 }}
        />
      )}

      {/* The drying card, which collapses into the gate's pill at fix 2 */}
      <div
        className={cn(
          "absolute rounded border",
          s.dry ? GATE_PILL : "border-project-accent bg-project-accent",
          outline(s.dryErr),
          MOTION,
        )}
        style={
          s.dry
            ? { left: PILL_X, top: y(PILL_Y), width: PILL_W, height: PILL_H }
            : { left: X_DRY, top: y(ROW_Y), width: CARD, height: CARD_H }
        }
      >
        <div
          className={cn("absolute left-2 top-2 flex flex-col gap-1 whitespace-nowrap text-diagram", s.dryErr && "line-through", MOTION)}
          style={{ opacity: s.dry ? 0 : 1 }}
        >
          <p className="font-bold text-surface">{content.dryingStep.title}</p>
          <p className="text-surface-muted">{content.dryingStep.owner}</p>
        </div>
        <p
          className={cn("absolute inset-0 flex items-center justify-center whitespace-nowrap font-mono text-diagram-mono text-ink-muted", MOTION)}
          style={{ opacity: s.dry ? 1 : 0 }}
        >
          {chain.gate}
        </p>
      </div>

      {/* Racking: above the chain on a branch from Paint, then into its place after the gate at fix 3 */}
      <StepCard
        step={racking}
        className={cn("absolute h-20 w-36 snap-start", outline(s.rackErr), MOTION)}
        style={{ left: s.linked ? X_RACK : X_DRY, top: y(s.linked ? ROW_Y : RACK_DRAFT_Y) }}
      />
      <StepCard
        step={signage}
        className={cn("absolute h-20 w-36 snap-start ring", s.flagged ? "ring-transparent" : "ring-risk", MOTION)}
        style={{ left: signX, top: y(ROW_Y) }}
      />

      {/* The risk flag: on Signage in the draft, struck at fix 4, then on Paint */}
      <p
        className={cn(
          "absolute whitespace-nowrap rounded-full px-2.5 py-1 text-diagram font-medium text-surface",
          // 3px out, as in the reference (the scale has 2 and 4)
          "outline-2 outline-dashed outline-offset-[3px]",
          s.flagErr ? "bg-ink-muted line-through outline-error" : "bg-risk outline-transparent",
          MOTION,
        )}
        style={{ left: flagX, top: y(FLAG_Y) }}
      >
        {s.flagged ? content.flag.fixed : content.flag.draft}
      </p>

      {/* Callout and its leader */}
      {!still && (
        <>
          <div
            className={cn("absolute w-px bg-ink", MOTION)}
            style={{
              left: s.callout.leaderX,
              top: s.callout.leaderTop,
              height: s.callout.leaderH,
              opacity: s.callout.visible ? 1 : 0,
            }}
          />
          <FixCallout
            fix={fix}
            labels={{ draft: content.draftLabel, fixed: content.fixedLabel }}
            struck={s.callout.fixedNow}
            showFixed={s.callout.fixedNow}
            className={cn("absolute", MOTION)}
            style={{ left: s.callout.left, top: CALLOUT_Y, width: CALLOUT_W, opacity: s.callout.visible ? 1 : 0 }}
          />
        </>
      )}
    </div>
  );
};

// --- Timeline -----------------------------------------------------------------------------------------

// Ticks once per beat while `running`; pausing keeps the current tick.
const useTimeline = (running: boolean) => {
  const [tick, setTick] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [instant, setInstant] = useState(false);
  const tickRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    setInstant(false);
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    let resetting = false;

    const interval = window.setInterval(() => {
      if (resetting) return;
      const next = tickRef.current + 1;
      if (next <= LAST_TICK) {
        tickRef.current = next;
        setTick(next);
        return;
      }
      // Fade out, jump to the draft with transitions off, fade back in: nothing animates backwards
      resetting = true;
      setHidden(true);
      later(FADE_MS, () => {
        tickRef.current = 0;
        setInstant(true);
        setTick(0);
        later(RESET_MS, () => {
          setInstant(false);
          setHidden(false);
          resetting = false;
        });
      });
    }, BEAT_MS);

    return () => {
      window.clearInterval(interval);
      timers.forEach((id) => window.clearTimeout(id));
      // Paused halfway through a reset: finish it at once, so the stage isn't left faded out
      if (resetting) {
        tickRef.current = 0;
        setInstant(true);
        setTick(0);
        setHidden(false);
      }
    };
  }, [running]);

  return { tick, hidden, instant };
};

// True while the viewport matches `query`; follows changes.
const useMedia = (query: string) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

// --- Component ----------------------------------------------------------------------------------------

const AiChainMotion = ({
  content,
  chain,
  className,
}: {
  content: AiChainContent;
  chain: ChainDiagramContent;
  className?: string;
}) => {
  const fromMd = useMedia("(min-width: 768px)");
  const reducedMotion = usePrefersReducedMotion();
  const animated = fromMd && !reducedMotion;
  const still = !animated;

  const { ref: viewRef, inView } = useInView<HTMLDivElement>();
  const { tick, hidden, instant } = useTimeline(animated && inView);

  // 1:1 where the stage fits; from md, scaled down to the column where it doesn't
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const scale = fromMd ? Math.min(1, width / STAGE_W) : 1;
  const stageH = still ? STILL_H : STAGE_H;
  const labels = { draft: content.draftLabel, fixed: content.fixedLabel };

  const stage = (
    <Stage tick={still ? STATIC_TICK : tick} still={still} content={content} chain={chain} />
  );

  return (
    <figure ref={viewRef} className={cn("flex flex-col", className)}>
      <div ref={boxRef}>
        {fromMd ? (
          <div
            className={cn("[transition:opacity_400ms_ease]", instant && "[&_*]:!transition-none")}
            style={{ height: stageH * scale, opacity: hidden ? 0 : 1, visibility: width ? "visible" : "hidden" }}
          >
            <div className="origin-top-left" style={{ transform: `scale(${scale})`, width: STAGE_W }}>
              {stage}
            </div>
          </div>
        ) : (
          // Small screens: the still chain at full size, scrolling sideways in its own box like ChainDiagram
          <div
            role="region"
            aria-label={content.chainLabel}
            tabIndex={0}
            className="-mx-4 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pt-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:-mx-6 sm:scroll-px-6 sm:px-6"
          >
            <div className="w-max">{stage}</div>
          </div>
        )}
      </div>
      <FixList fixes={content.fixes} labels={labels} className={animated ? "sr-only" : "mt-8"} />
      <figcaption className="mt-3 text-annotation text-ink-muted">{content.caption}</figcaption>
    </figure>
  );
};

export default AiChainMotion;
