import Tile from './Tile'
import { useInView, usePageVisible } from './useInView'
import { Heatmap, fmtPrice as fmt, useOrderBook } from './orderbook'

export default function OrderBookTile({ className = '' }: { className?: string }) {
  const { ref, inView } = useInView<HTMLElement>('0px')
  const pageVisible = usePageVisible()
  const active = inView && pageVisible
  const feed = useOrderBook(active)
  const { status, last, ladder } = feed
  const maxQ = Math.max(1e-9, ...ladder.asks.map((l) => l[1]), ...ladder.bids.map((l) => l[1]))

  return (
      <Tile
        rootRef={ref}
        id="tickforge"
        name="tickforge"
        what="Bitcoin's order book on Coinbase, right now"
        status={status}
        metric={{ value: '~110 ns', label: 'median match in the C++ engine' }}
        demo="https://tickforge-exchange.vercel.app/live"
        className={className}
      >
        <div className="grid h-full grid-cols-[1fr_auto]">
          <div className="relative">
            <Heatmap feed={feed} active={active} className="absolute inset-0 h-full w-full" />
            <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/55 px-2.5 py-1.5 text-[12px] leading-tight backdrop-blur">
              <span className="text-screen-dim">BTC-USD </span>
              <span className={`tnum font-semibold ${last ? (last.up ? 'text-up' : 'text-down') : ''}`}>
                {last ? fmt(last.price) : '…'}
              </span>
              <p className="mt-0.5 text-[11px] text-screen-dim">brighter = more size resting there</p>
            </div>
          </div>
          <div className="tnum hidden w-[150px] flex-col justify-center gap-px border-l border-screen-line px-2 py-2 text-[11.5px] sm:flex">
            {ladder.asks.map(([p, q]) => (
              <Level key={`a${p}`} price={fmt(p)} q={q} frac={q / maxQ} side="ask" />
            ))}
            <div className="my-1 border-t border-screen-line" />
            {ladder.bids.map(([p, q]) => (
              <Level key={`b${p}`} price={fmt(p)} q={q} frac={q / maxQ} side="bid" />
            ))}
          </div>
        </div>
      </Tile>
  )
}

function Level({ price, q, frac, side }: { price: string; q: number; frac: number; side: 'ask' | 'bid' }) {
  return (
    <div className="relative flex justify-between gap-2 px-1 py-[1px]">
      <span
        className={`absolute inset-y-0 right-0 ${side === 'ask' ? 'bg-down/20' : 'bg-up/20'}`}
        style={{ width: `${Math.max(2, frac * 100)}%` }}
        aria-hidden
      />
      <span className={`relative ${side === 'ask' ? 'text-down' : 'text-up'}`}>{price}</span>
      <span className="relative text-screen-dim">{q < 0.0001 ? '<0.0001' : q.toFixed(4)}</span>
    </div>
  )
}
