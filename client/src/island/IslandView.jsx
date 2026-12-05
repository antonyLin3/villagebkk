import { useEffect, useMemo, useRef, useState } from 'react'
import { mountIsland } from './buildIsland.js'
import './island.css'

// Shows one island in 3D. Before it is claimed the camera circles it; once claimed, the owner's
// flag goes up and the camera follows their character, who walks wherever the ground is tapped.
// `visitors` ({ id, name, look }[]) walk around it too; with no `look`, they are the only people there.
export default function IslandView({ recipe: recipeIn, look: lookIn = null, owner, claimed, visitors = [], className = '', embedded = false }) {
  // The live stream sends fresh objects on every update; only rebuild when the content changes.
  const recipeKey = JSON.stringify(recipeIn), lookKey = JSON.stringify(lookIn)
  const recipe = useMemo(() => JSON.parse(recipeKey), [recipeKey])
  const look = useMemo(() => JSON.parse(lookKey), [lookKey])
  const visitorsKey = JSON.stringify(visitors.map((v) => ({ id: v.id, name: v.name, look: v.look })))
  const box = useRef()
  const island = useRef()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    try {
      island.current = mountIsland(box.current, recipe, look, { embedded })
    } catch (e) {
      console.warn('3D island unavailable:', e)
      setFailed(true)
      return undefined
    }
    window.__island = island.current // for debugging and browser tests
    return () => {
      island.current.dispose()
      island.current = null
      delete window.__island
    }
  }, [recipe, look]) // `embedded` never changes for a view

  useEffect(() => {
    if (!island.current) return
    if (claimed) island.current.plantFlag(owner)
    island.current.follow(claimed)
  }, [claimed, owner, recipe, look])

  // People come and go over the live stream; add and remove them without rebuilding the island.
  useEffect(() => {
    island.current?.setVisitors(JSON.parse(visitorsKey))
  }, [visitorsKey, recipe, look])

  if (failed)
    return (
      <div className={`island-stage island-none ${className}`}>
        {claimed ? "This device can't show 3D, but your island is saved." : look ? "This device can't show 3D. You can still claim the island below." : "This device can't show 3D."}
      </div>
    )
  return <div className={`island-stage ${className}`} ref={box} role="img" aria-label={`${recipe.name}, a ${recipe.biome} island`} />
}
