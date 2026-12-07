"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { AlertShown, Paging } from "@/lib/benchmark";
import { ArrowUpRight } from "./icons";
import { Reveal, SectionLabel } from "./reveal";

const ease = [0.16, 1, 0.3, 1] as const;

// 1,000 traces, one dot each.
const COLS = 40;
const ROWS = 25;
const N = COLS * ROWS;

type Mode = "queue" | "alerts";
type Dot = "real" | "noise" | "missed" | "idle";

// A fixed shuffle, so the same traces light up on every visit.
function shuffled(seed: number) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { order, delays: Array.from({ length: N }, () => rand()) };
}

// Trace k (by rank) is a failure when k < failures. The first real_per_1k
// failures and the first noise_per_1k successes are paged. The alert tier
// pages a subset of what the queue keeps, so its dots stay lit as the rest go
// dark.
function states(p: Paging, failures: number): Dot[] {
  const real = Math.min(Math.round(p.real_per_1k), failures);
  const noise = Math.round(p.noise_per_1k);
  return Array.from({ length: N }, (_, k) =>
    k < failures ? (k < real ? "real" : "missed") : k - failures < noise ? "noise" : "idle",
  );
}

const fill: Record<Dot, string> = {
  real: "fill-accent stroke-accent",
  noise: "fill-ink-soft/70 stroke-transparent",
  missed: "fill-transparent stroke-accent/60",
  idle: "fill-ink-faint/20 stroke-transparent",
};

function Count({ value, digits = 0, className }: { value: number; digits?: number; className?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => v.toFixed(digits));
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.9, ease });
    return () => c.stop();
  }, [mv, value]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Field({ dots, delays, order }: { dots: Dot[]; delays: number[]; order: number[] }) {
  return (
    <svg viewBox={`0 0 ${COLS * 10} ${ROWS * 10}`} className="w-full" role="img" aria-hidden>
      {order.map((cell, k) => (
        <circle
          key={cell}
          cx={(cell % COLS) * 10 + 5}
          cy={Math.floor(cell / COLS) * 10 + 5}
          r={3.1}
          strokeWidth={1.2}
          className={`transition-[fill,stroke] duration-700 ease-out-expo ${fill[dots[k]]}`}
          style={{ transitionDelay: `${delays[cell] * 0.6}s` }}
        />
      ))}
    </svg>
  );
}

export function Alerts({ shown, start = 0 }: { shown: AlertShown[]; start?: number }) {
  const [pick, setPick] = useState(Math.min(start, shown.length - 1));
  const [mode, setMode] = useState<Mode>("queue");
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-160px" });
  const touched = useRef(false);

  // Once in view, the queue narrows to the alerts by itself, unless the
  // reader got there first.
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => touched.current || setMode("alerts"), 1400);
    return () => clearTimeout(t);
  }, [inView]);

  const s = shown[pick];
  const failures = Math.round(N * s.keep.failure_rate);
  const { order, delays } = useMemo(() => shuffled(7), []);
  const p = mode === "queue" ? s.keep : s.tier;
  const dots = useMemo(() => states(p, failures), [p, failures]);

  const choose = (m: Mode) => {
    touched.current = true;
    setMode(m);
  };

  const cut = s.keep.noise_per_real! / s.tier.noise_per_real!;
  const pages = (q: Paging) => Math.round(q.alerts_per_1k);

  return (
    <section id="alerts" className="relative mx-auto max-w-6xl px-6 py-24 md:py-36">
      <SectionLabel>New in v0.3 · Alerts</SectionLabel>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-12 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-16">
        <div>
          <Reveal>
            <h2 className="font-display text-4xl leading-[1.02] font-semibold tracking-[-0.03em] text-ink md:text-[3.4rem]">
              Page your team on failures, not noise.
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-soft">
              Engineers mute a channel when most pages are false. Tailwise now splits its output in two. The review
              queue holds every trace worth a look. Alerts go out only when two checks agree with high confidence, or
              when a rule you wrote fires.
            </p>

            <dl className="mt-10 grid max-w-md grid-cols-2 gap-x-8 gap-y-6 border-t border-line pt-6">
              <div>
                <dt className="text-[0.68rem] tracking-[0.14em] text-ink-faint uppercase">False alarms per real failure</dt>
                <dd className="mt-2 flex items-baseline gap-2 font-display font-semibold tracking-[-0.03em] tabular-nums">
                  <span className="text-2xl text-ink-faint line-through decoration-1">
                    {s.keep.noise_per_real!.toFixed(1)}
                  </span>
                  <span className="text-[2.6rem] leading-none text-accent">{s.tier.noise_per_real!.toFixed(1)}</span>
                </dd>
              </div>
              <div>
                <dt className="text-[0.68rem] tracking-[0.14em] text-ink-faint uppercase">Fewer false alarms</dt>
                <dd className="mt-2 font-display text-[2.6rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">
                  {cut.toFixed(cut < 10 ? 1 : 0)}×
                </dd>
              </div>
            </dl>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-ink-soft">
              Alerts trade reach for trust. They catch {Math.round(s.tier.recall * 100)}% of failures on {s.label}
              , against {Math.round(s.keep.recall * 100)}% for the queue. The queue still holds the rest for review,
              so nothing leaves your team&apos;s sight.
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.1} y={32}>
          <div ref={ref} className="rounded-3xl border border-line bg-paper-2/90 p-6 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.3)] md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex rounded-full border border-line p-1 text-xs" role="radiogroup" aria-label="What pages an engineer">
                {(
                  [
                    ["queue", "Page on every kept trace"],
                    ["alerts", "Page on alerts"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => choose(m)}
                    className={`relative rounded-full px-3.5 py-1.5 transition-colors ${mode === m ? "text-accent-ink" : "text-ink-soft hover:text-ink"}`}
                  >
                    {mode === m && (
                      <motion.span layoutId="alerts-mode" transition={{ duration: 0.5, ease }} className="absolute inset-0 rounded-full bg-accent" />
                    )}
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
              <div className="text-xs text-ink-faint">1,000 traces · {Math.round(s.keep.failure_rate * 100)}% failing</div>
            </div>

            <div className="mt-6">
              <Field dots={dots} delays={delays} order={order} />
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5 tabular-nums">
              {(
                [
                  ["Pages", pages(p), "text-ink", 0],
                  ["Real failures", p.real_per_1k, "text-accent", p.real_per_1k < 10 ? 1 : 0],
                  ["False alarms", p.noise_per_1k, "text-ink-soft", p.noise_per_1k < 10 ? 1 : 0],
                ] as const
              ).map(([k, v, c, d]) => (
                <div key={k}>
                  <div className="text-[0.62rem] tracking-[0.14em] text-ink-faint uppercase">{k}</div>
                  <Count value={v} digits={d} className={`mt-1 block font-display text-3xl font-semibold tracking-[-0.03em] ${c}`} />
                </div>
              ))}
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-soft">
              <li className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-accent" /> Real failure, paged
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-ink-soft/70" /> False alarm
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2 rounded-full border border-accent/60" /> Failure, not paged
              </li>
            </ul>

            <div className="mt-6 border-t border-line pt-5">
              <div className="text-[0.8rem] text-ink-soft">Agents like</div>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Benchmark to show">
                {shown.map((x, i) => (
                  <button
                    key={x.key}
                    type="button"
                    role="radio"
                    aria-checked={pick === i}
                    onClick={() => setPick(i)}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                      pick === i ? "border-accent bg-accent-wash text-accent" : "border-line text-ink-soft hover:border-line-strong"
                    }`}
                  >
                    {x.label}
                    {x.rough && "†"}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-ink-faint">
                Means over 100 benchmark resamples, with whole tasks drawn at random. Alert precision{" "}
                {Math.round(s.tier.precision * 100)}%, 95% interval {Math.round(s.tier.precision_ci95[0] * 100)}–
                {Math.round(s.tier.precision_ci95[1] * 100)}%.
                {s.rough && " † Rough: few alerts per resample, so the interval is wide."} Default settings, no tuning
                to your agents.{" "}
                <Link href="/benchmark#alerts" className="inline-flex items-center gap-0.5 text-ink-soft hover:text-accent">
                  Every dataset <ArrowUpRight className="size-3" />
                </Link>
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
