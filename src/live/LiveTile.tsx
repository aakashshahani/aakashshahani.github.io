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
const GuardTile = lazy(() => import('./GuardTile'))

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
    case 'jobhunt':
      return <GuardTile className={className} />
    case 'splatforge':
      return (
        <PosterTile
          id="splatforge"
          name="splatforge"
          what="3D scene reconstructed from photos"
          poster="/demos/posters/splatforge.webp"
          motion="/demos/posters/splatforge-fly.webp"
          posterAlt="A truck on a street corner, rendered from 1.87 million Gaussian splats"
          src="https://splatforge3d.vercel.app/viewer.html#truck"
          demo="https://splatforge3d.vercel.app"
          runLabel="Open the 3D viewer"
          note="Loads a 35 MB scene. Needs WebGPU (current Chrome, Edge or Safari)."
          metric={{ value: '4 of 4', label: 'scenes score higher than the paper' }}
          className={className}
        />
      )
    case 'highwater':
      return (
        <PosterTile
          id="highwater"
          name="highwater"
          what="Hurricane storm surge in Tampa Bay"
          poster="/demos/posters/highwater.webp"
          posterAlt="Tampa Bay at night before Hurricane Helene, with the modelled and measured water level at St. Petersburg"
          src="https://highwater-brown.vercel.app/?story"
          demo="https://highwater-brown.vercel.app"
          runLabel="Run the storm"
          note="Computes the storm on your GPU. Needs WebGPU (current Chrome, Edge or Safari)."
          metric={{ value: '0.09 m', label: 'peak error in Idalia, a storm it was not tuned on' }}
          className={className}
        />
      )
    case 'scholarlens':
      return (
        <PosterTile
          id="scholarlens"
          name="ScholarLens"
          what="Finds contradictions between research papers"
          poster="/demos/posters/scholarlens.webp"
          posterAlt="A field of 1,298 claims from research papers, with contradictions drawn as red lines"
          src="https://scholarlens-research.vercel.app/"
          demo="https://scholarlens-research.vercel.app"
          runLabel="Open ScholarLens"
          note="1,298 claims, 2,674 links. Scroll inside it."
          metric={{ value: '0.788', label: 'macro-F1 on the 30 pairs it was tuned on' }}
          className={className}
        />
      )
    case 'pokersim':
      return (
        <PosterTile
          id="pokersim"
          name="PokerSim"
          what="AI agents playing poker against each other"
          poster="/demos/posters/pokersim.webp"
          posterAlt="A poker table mid-hand: three players with their cards, odds and chips, and a list of each move and the reason for it"
          src="https://pokersim-ai.vercel.app/"
          demo="https://pokersim-ai.vercel.app"
          runLabel="Open the poker table"
          note="The Python engine runs in your browser. Press Watch a game."
          metric={{ value: '170', label: 'tests, 93% coverage' }}
          className={className}
        />
      )
    case 'hongkong':
      return (
        <PosterTile
          id="hongkong"
          name="Hong Kong"
          what="The harbour front in 3D"
          poster="/world/hongkong.webp"
          posterAlt="The harbour of Hong Kong at night in the 3D city"
          src="/hk"
          demo="/hk"
          runLabel="Open Hong Kong"
          note="3D city data: Lands Department, HKSAR Government, CSDI Portal"
          metric={{ value: '7 by 6 km', label: 'of the real city beyond the harbour front' }}
          className={className}
        />
      )
    case 'agent-review-skills': // nothing of it runs on a page
    default:
      return null
  }
}
