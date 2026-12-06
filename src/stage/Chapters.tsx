import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import MatchingBook from './MatchingBook'

/** Three projects told properly: a few sentences, a figure you can use, the links. */
export default function Chapters() {
  return (
    <section id="work" className="scroll-mt-16 mx-auto max-w-[1240px] px-4 pt-24 sm:px-8 md:pt-32">
      <h2 className="max-w-[18ch] font-display text-[clamp(40px,6vw,84px)] font-extrabold leading-[0.92] tracking-[-0.04em]">
        Three I would pick to talk about
      </h2>
      <div className="mt-16 space-y-28 md:mt-20 md:space-y-36">
        <Chapter
          id="tickforge"
          title="tickforge"
          kicker="An exchange, from the matching engine up"
          live="https://tickforge-exchange.vercel.app/live"
          liveLabel="Open the live terminal"
          figure={<MatchingBook />}
        >
          <p>
            Every exchange has a matching engine: the program that pairs each buyer with a seller. I wrote one in C++20
            that matches an order in about <Num>110 nanoseconds</Num>, <Num>12 to 14 million</Num> orders a second on one
            core.
          </p>
          <p>
            To check it, I replayed a full Nasdaq trading day, <Num>368 million</Num> messages in 132 seconds, and
            rebuilt every stock&rsquo;s book without losing an order. Then I pointed it at today&rsquo;s market: the
            backdrop at the top of this page is the same live Coinbase feed tickforge records, drawn the way its
            terminal draws it.
          </p>
          <p>Try the rule it follows on the right: best price first, and at the same price, whoever got there first.</p>
        </Chapter>

        <Chapter
          id="splatforge"
          title="splatforge"
          kicker="Photos in, a 3D world out"
          live="https://splatforge3d.vercel.app"
          liveLabel="Fly through the scenes"
          flip
          figure={<SplatFigure />}
        >
          <p>
            Gaussian splatting turns a few hundred photos into millions of soft, coloured blobs that render as a scene
            you can walk through. I wrote it from scratch: the CUDA kernels by hand, each checked against a PyTorch
            reference, and a WebGPU viewer that streams <Num>1.9 million</Num> splats into a browser tab.
          </p>
          <p>
            On all four benchmark scenes it beats the original paper&rsquo;s image quality, trained on a laptop GPU with
            a twelfth of the memory.
          </p>
          <PsnrPlot />
        </Chapter>

        <Chapter
          id="scholarlens"
          title="ScholarLens"
          kicker="Finding where research papers disagree"
          live="https://scholarlens-research.vercel.app"
          liveLabel="Enter the field"
          figure={<ScholarFigure />}
        >
          <p>
            Give it a set of papers and it breaks them into claims, then finds the claims that contradict each other.
            Asking an LLM about every pair would cost a fortune, so a keyword and embedding pre-filter throws out the
            obvious non-matches first and saves <Num>over 90%</Num> of the LLM calls.
          </p>
          <p>
            An LLM judge rules on what is left, scoring <Num>0.788 macro-F1</Num> against contradictions I labelled by
            hand. Searching the claims ranks the right one near the top: <Num>0.98 nDCG@5</Num>.
          </p>
        </Chapter>
      </div>
    </section>
  )
}

function Num({ children }: { children: ReactNode }) {
  return <strong className="tnum font-semibold text-text">{children}</strong>
}

function Chapter({
  id,
  title,
  kicker,
  live,
  liveLabel,
  flip,
  figure,
  children,
}: {
  id: string
  title: string
  kicker: string
  live: string
  liveLabel: string
  flip?: boolean
  figure: ReactNode
  children: ReactNode
}) {
  return (
    <article
      className={`grid gap-10 lg:items-center lg:gap-14 ${flip ? 'lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'}`}
    >
      <div className={flip ? 'lg:order-2' : ''}>
        <h3 className="font-display text-[clamp(44px,5.4vw,76px)] font-extrabold leading-none tracking-[-0.04em]">{title}</h3>
        <p className="mt-2 text-[20px] font-semibold leading-snug text-dim">{kicker}</p>
        <div className="mt-6 space-y-4 text-[17.5px] leading-relaxed text-dim">{children}</div>
        <p className="mt-7 flex flex-wrap gap-3">
          <a href={live} target="_blank" rel="noreferrer" className="rounded-full bg-text px-5 py-2.5 text-[15px] font-semibold text-page hover:opacity-90">
            {liveLabel} ↗
          </a>
          <Link to={`/work/${id}`} className="rounded-full border border-line-strong px-5 py-2.5 text-[15px] font-semibold hover:border-text">
            How it works
          </Link>
        </p>
      </div>
      <div className={flip ? 'lg:order-1' : ''}>{figure}</div>
    </article>
  )
}

/** The real viewer, behind one click: it pulls a 35 MB scene and needs WebGPU. */
function SplatFigure() {
  const [running, setRunning] = useState(false)
  return (
    <figure className="overflow-hidden rounded-2xl bg-screen">
      <div className="relative aspect-[16/10]">
        {running ? (
          <iframe
            src="https://splatforge3d.vercel.app/viewer.html#truck"
            title="splatforge viewer, running live"
            className="absolute inset-0 h-full w-full border-0"
            allow="fullscreen; gpu; xr-spatial-tracking"
          />
        ) : (
          <button type="button" onClick={() => setRunning(true)} className="group absolute inset-0 block h-full w-full text-left">
            <img src="/demos/posters/splatforge.webp" alt="The truck scene rendered from 1.87 million splats" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" aria-hidden />
            <span className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[#07090c] transition-transform group-hover:-translate-y-0.5">
                Walk around the truck
              </span>
              <span className="text-[13px] text-white/80">Loads the real viewer here: 35 MB, needs WebGPU.</span>
            </span>
          </button>
        )}
      </div>
    </figure>
  )
}

// PSNR on each benchmark scene: mine against the paper's (splatforge README)
const PSNR = [
  { scene: 'Truck', mine: 25.46, paper: 25.19 },
  { scene: 'Train', mine: 21.99, paper: 21.1 },
  { scene: 'Playroom', mine: 30.25, paper: 30.04 },
  { scene: 'Dr Johnson', mine: 29.31, paper: 28.77 },
]

function PsnrPlot() {
  const lo = 20
  const hi = 31
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  return (
    <figure className="!mt-7 rounded-xl border border-line p-4">
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-dim">
        <span className="font-semibold text-text">Image quality (PSNR, dB, higher is better)</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-faint" /> paper
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" /> mine
        </span>
      </figcaption>
      <ul className="mt-3 space-y-2">
        {PSNR.map((r) => (
          <li key={r.scene} className="grid grid-cols-[84px_1fr_52px] items-center gap-3 text-[13px]">
            <span>{r.scene}</span>
            <span className="relative h-4">
              <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
              <span className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-accent/40" style={{ left: x(r.paper), width: `calc(${x(r.mine)} - ${x(r.paper)})` }} />
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-faint bg-page" style={{ left: x(r.paper) }} title={`paper ${r.paper}`} />
              <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: x(r.mine) }} title={`mine ${r.mine}`} />
            </span>
            <span className="tnum text-right font-semibold">+{(r.mine - r.paper).toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** How a contradiction gets found, then the real thing behind a click. */
function ScholarFigure() {
  const [running, setRunning] = useState(false)
  const steps = [
    { t: 'Papers', d: 'split into short, checkable claims' },
    { t: 'Pre-filter', d: 'keyword and embedding search keep only pairs about the same thing' },
    { t: 'LLM judge', d: 'reads each surviving pair and decides whether it really contradicts' },
    { t: 'The field', d: 'every claim a star, contradictions drawn in red' },
  ]
  return (
    <figure className="overflow-hidden rounded-2xl bg-screen text-screen-text">
      <ol className="grid grid-cols-2 gap-px bg-screen-line sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.t} className="bg-screen p-4">
            <p className="text-[12px] text-screen-dim">Step {i + 1}</p>
            <p className="mt-0.5 font-display text-[18px] font-bold">{s.t}</p>
            <p className="mt-1 text-[13px] leading-snug text-screen-dim">{s.d}</p>
          </li>
        ))}
      </ol>
      <div className="relative aspect-[16/10] border-t border-screen-line">
        {running ? (
          <iframe src="https://scholarlens-research.vercel.app/" title="ScholarLens, running live" className="absolute inset-0 h-full w-full border-0" />
        ) : (
          <button type="button" onClick={() => setRunning(true)} className="group absolute inset-0 block h-full w-full text-left">
            <img src="/demos/posters/scholarlens.webp" alt="1,298 claims from research papers, with contradictions drawn as red lines" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" aria-hidden />
            <span className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[#07090c] transition-transform group-hover:-translate-y-0.5">
                Enter the field
              </span>
              <span className="text-[13px] text-white/80">1,298 claims and 2,674 links. Scroll inside it.</span>
            </span>
          </button>
        )}
      </div>
    </figure>
  )
}
