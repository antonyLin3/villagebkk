import { useEffect, useState } from 'react'
import IslandView from './IslandView.jsx'
import { BIOME_LABEL, LANDMARK_LABEL } from './recipe.js'
import { randomLook } from '../look.js'
import './island.css'

// Example answers, so the generator can be tried before the new registration form is wired up.
const EXAMPLES = [
  { name: 'Nok', personality: 'Quiet, kind, a good listener', hobbies: 'hiking, birdwatching, tea', world: 'A mossy forest with a treehouse and a waterfall' },
  { name: 'Kenji', personality: 'Loud, competitive, never gives up', hobbies: 'spicy food, the gym, drums', world: 'A volcano island where everything is on fire' },
  { name: 'Ploy', personality: 'Creative, a bit chaotic, a night owl', hobbies: 'gaming, drawing, cats', world: 'A retro pixel arcade world under the stars' },
]

async function call(method, body) {
  const res = await fetch('/api/island', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error), { status: res.status })
  return data
}

// The island step: answers in, a generated island out, then "Claim island".
// The registration form can render <IslandClaim answers={...} look={...} /> after the avatar is created.
export function IslandClaim({ answers, look, onClaimed }) {
  const [recipe, setRecipe] = useState(null)
  const [reroll, setReroll] = useState(0)
  const [claimed, setClaimed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function generate(n) {
    setBusy(true)
    setError('')
    setClaimed(false)
    try {
      setRecipe(await call('POST', { ...answers, reroll: n % 50 })) // the server cycles through 50 takes
      setReroll(n)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function claim() {
    setBusy(true)
    setError('')
    try {
      await call('PUT', recipe)
      setClaimed(true)
      onClaimed?.(recipe)
    } catch (e) {
      setError(e.status === 401 ? 'Log in with your avatar first, then claim your island.' : e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!recipe)
    return (
      <div className="island-card">
        <button className="go" disabled={busy} onClick={() => generate(0)}>
          {busy ? 'Building your island…' : 'Generate my island'}
        </button>
        <p className="error" role="alert">{error}</p>
      </div>
    )

  return (
    <div className="island-claim">
      <IslandView recipe={recipe} look={look} owner={answers.name} claimed={claimed} />
      <div className="island-card">
        <span className="island-biome">{BIOME_LABEL[recipe.biome]} island · {recipe.timeOfDay}</span>
        <h2 className="island-name">{recipe.name}</h2>
        <p className="dim">{recipe.tagline}</p>
        <ul className="island-landmarks">
          {recipe.landmarks.map((l) => <li key={l}>{LANDMARK_LABEL[l]}</li>)}
        </ul>
        {claimed ? (
          <p className="island-owned" role="status">You own {recipe.name}! Tap the ground to walk, drag to look around.</p>
        ) : (
          <>
            <button className="go" disabled={busy} onClick={claim}>Claim island</button>
            <button className="plain" disabled={busy} onClick={() => generate(reroll + 1)}>
              {busy ? 'Building…' : 'Try another island'}
            </button>
          </>
        )}
        <p className="error" role="alert">{error}</p>
      </div>
    </div>
  )
}

// /island: try the generator. Logged-in avatars see their own island and can claim a new one.
export default function IslandPage({ village }) {
  const me = village?.me
  const [answers, setAnswers] = useState(null)
  const [look] = useState(() => me?.look ?? randomLook())
  // Counts live updates this page has taken in, so browser tests can wait for one.
  useEffect(() => { window.__islandPageUpdates = (window.__islandPageUpdates ?? 0) + 1 }, [village])

  if (me?.island && !answers)
    return (
      <main className="wide">
        <p><a href="/">← Menu</a></p>
        <h1>{me.name}'s island</h1>
        <div className="island-claim">
          <IslandView recipe={me.island} look={me.look} owner={me.name} claimed />
          <div className="island-card">
            <h2 className="island-name">{me.island.name}</h2>
            <p className="dim">{me.island.tagline}</p>
            <p className="dim">Tap the ground to walk. Drag to look around, pinch or scroll to zoom.</p>
            <button className="plain" onClick={() => setAnswers({ name: me.name, personality: '', hobbies: '', world: '' })}>Make a new island</button>
          </div>
        </div>
      </main>
    )

  return (
    <main className="wide">
      <p><a href="/">← Menu</a></p>
      <h1>Your island</h1>
      <p className="dim">
        Describe your world and an island is made just for you. {me ? `You're logged in as ${me.name}, so you can claim it.` : <>To claim one, <a href="/login">log in</a> first.</>}
      </p>
      {!answers || !answers.world ? (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault()
            setAnswers(Object.fromEntries(new FormData(e.target)))
          }}
        >
          <p className="dim" style={{ margin: 0 }}>Try an example, or write your own.</p>
          <div className="chips island-examples">
            {EXAMPLES.map((ex) => (
              <button type="button" key={ex.name} className="plain" onClick={() => setAnswers({ ...ex, name: me?.name ?? ex.name })}>
                {ex.name}: {ex.world.split(' ').slice(0, 4).join(' ')}…
              </button>
            ))}
          </div>
          <label htmlFor="i-name">Name</label>
          <input id="i-name" name="name" type="text" maxLength="30" required defaultValue={me?.name ?? ''} />
          <label htmlFor="i-personality">Personality</label>
          <input id="i-personality" name="personality" type="text" maxLength="500" />
          <label htmlFor="i-hobbies">Hobbies</label>
          <input id="i-hobbies" name="hobbies" type="text" maxLength="200" />
          <label htmlFor="i-world">What is your world?</label>
          <textarea id="i-world" name="world" maxLength="300" required placeholder="A forest, a lava island, a pixel arcade, a candy beach…" />
          <button className="go">Continue</button>
        </form>
      ) : (
        <>
          <IslandClaim key={JSON.stringify(answers)} answers={answers} look={look} />
          <button className="plain" onClick={() => setAnswers(null)}>Start over</button>
        </>
      )}
    </main>
  )
}
