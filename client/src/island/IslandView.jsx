import { useEffect, useRef, useState } from 'react'
import { mountIsland } from './buildIsland.js'

// Shows one island in 3D. Before it is claimed the camera circles it; once claimed, the owner's
// flag goes up and the camera follows their character, who walks wherever the ground is tapped.
export default function IslandView({ recipe, look, owner, claimed }) {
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

  if (failed) return <div className="island-stage island-none">This device can't show 3D, but your island is saved.</div>
  return <div className="island-stage" ref={box} role="img" aria-label={`${recipe.name}, a ${recipe.biome} island`} />
}
