import { useEffect, useMemo, useRef, useState } from 'react'
import { mountIsland } from './buildIsland.js'

// Shows one island in 3D. Before it is claimed the camera circles it; once claimed, the owner's
// flag goes up and the camera follows their character, who walks wherever the ground is tapped.
export default function IslandView({ recipe: recipeIn, look: lookIn, owner, claimed }) {
  // The live stream sends fresh objects on every update; only rebuild when the content changes.
  const recipeKey = JSON.stringify(recipeIn), lookKey = JSON.stringify(lookIn)
  const recipe = useMemo(() => JSON.parse(recipeKey), [recipeKey])
  const look = useMemo(() => JSON.parse(lookKey), [lookKey])
  const box = useRef()
  const island = useRef()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    try {
      island.current = mountIsland(box.current, recipe, look)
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
  }, [recipe, look])

  useEffect(() => {
    if (!island.current) return
    if (claimed) island.current.plantFlag(owner)
    island.current.follow(claimed)
  }, [claimed, owner, recipe, look])

  if (failed)
    return (
      <div className="island-stage island-none">
        {claimed ? "This device can't show 3D, but your island is saved." : "This device can't show 3D. You can still claim the island below."}
      </div>
    )
  return <div className="island-stage" ref={box} role="img" aria-label={`${recipe.name}, a ${recipe.biome} island`} />
}
