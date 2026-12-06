import { lazy, Suspense } from 'react'
import PosterTile from './PosterTile'
import { useInView } from './useInView'

// Each live tile is its own chunk (d3-geo, the recommender, the order book...),
// fetched only when someone scrolls near it.
const OrderBookTile = lazy(() => import('./OrderBookTile'))
const CandlesTile = lazy(() => import('./CandlesTile'))
const NycMapTile = lazy(() => import('./NycMapTile'))
const ProteinTile = lazy(() => import('./ProteinTile'))
const RecommenderTile = lazy(() => import('./RecommenderTile'))
const FraudTile = lazy(() => import('./FraudTile'))

/** The running version of each project, for the home wall and the top of its case study. */
export default function LiveTile({ id, className = '' }: { id: string; className?: string }) {
  const { ref, seen } = useInView<HTMLDivElement>('900px')
  const blank = <div className={`rounded-xl bg-screen ring-1 ring-line ${className}`} aria-hidden />
  if (!seen) return <div ref={ref} className={`rounded-xl bg-screen ring-1 ring-line ${className}`} aria-hidden />
  return <Suspense fallback={blank}>{tile(id, className)}</Suspense>
}

function tile(id: string, className: string) {
  switch (id) {
    case 'tickforge':
      return <OrderBookTile className={className} />
    case 'tradepulse':
      return <CandlesTile className={className} />
    case 'urbanflow':
      return <NycMapTile className={className} />
    case 'proteinbind':
      return <ProteinTile className={className} />
    case 'newsrec':
      return <RecommenderTile className={className} />
    case 'fraudguard':
      return <FraudTile className={className} />
    case 'splatforge':
      return (
        <PosterTile
          id="splatforge"
          name="splatforge"
          what="Photos turned into a 3D scene you can walk through"
          poster="/demos/posters/splatforge.webp"
          motion="/demos/posters/splatforge-fly.webp"
          posterAlt="A truck on a street corner, rendered from 1.87 million Gaussian splats"
          src="https://splatforge3d.vercel.app/viewer.html#truck"
          demo="https://splatforge3d.vercel.app"
          runLabel="Walk around the truck"
          note="Loads a 35 MB scene. Needs WebGPU (current Chrome, Edge or Safari)."
          metric={{ value: '4 of 4', label: 'scenes beat the paper’s quality' }}
          className={className}
        />
      )
    case 'scholarlens':
      return (
        <PosterTile
          id="scholarlens"
          name="ScholarLens"
          what="Papers in, contradictions between them out"
          poster="/demos/posters/scholarlens.webp"
          posterAlt="A field of 1,298 claims from research papers, with contradictions drawn as red lines"
          src="https://scholarlens-research.vercel.app/"
          demo="https://scholarlens-research.vercel.app"
          runLabel="Enter the field"
          note="1,298 claims, 2,674 links. Scroll inside it."
          metric={{ value: '0.788', label: 'macro-F1 judging contradictions' }}
          className={className}
        />
      )
    case 'pokersim':
      return (
        <PosterTile
          id="pokersim"
          name="PokerSim"
          what="Poker bots with personalities, playing each other"
          poster="/demos/posters/pokersim.webp"
          posterAlt="A poker table mid-hand: The Shark raises with ace-seven while the log narrates"
          src="https://pokersim-ai.vercel.app/"
          demo="https://pokersim-ai.vercel.app"
          runLabel="Deal a table"
          note="The Python engine runs in your browser. Press Start table."
          metric={{ value: '108', label: 'tests, 91% coverage' }}
          className={className}
        />
      )
    default:
      return null
  }
}
