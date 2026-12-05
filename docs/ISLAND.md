# Personal islands

Every participant gets a small floating island made from how they describe their world.
The island is built in 3D on the phone, its owner claims it, and their character can walk on it.

## How it works

1. **Answers → recipe.** `POST /api/island` takes `{ name, personality, hobbies, world, reroll? }`
   (`world` is the "What is your world?" answer, up to 300 characters) and returns a recipe:

   ```json
   { "biome": "lava", "timeOfDay": "day", "name": "Kenji's Lava Island",
     "tagline": "A volcano island where everything is on fire",
     "landmarks": ["volcano", "foodStall", "drumStage", "gym"], "seed": 3881355794 }
   ```

   With `ANTHROPIC_API_KEY` set, Claude picks the biome, landmarks, name and tagline
   (`inventIsland` in `src/providers/llm.provider.js`, at most 3 calls at a time and 40 per 10 minutes). Without a key, when the
   model is busy or when it fails, a word-matching planner answers instantly (`planIsland` in
   `client/src/island/recipe.js`). Both only pick from fixed lists, and the server checks every recipe with
   `cleanIsland`. Previews are not saved. `reroll: 1, 2, …` gives a different take.
2. **Recipe → 3D.** `mountIsland(container, recipe, look)` in `client/src/island/buildIsland.js` builds the
   island from simple shapes: the biome's ground, cliffs, waterfall (or lava, chocolate, ice), decorations and
   particles, plus 3–4 landmarks placed around a ring. The same recipe always gives the same island.
3. **Claim.** `PUT /api/island` with the recipe saves it as the logged-in avatar's island
   (`avatar.island`, also sent in the live stream as `me.island` and on each world as `island`).
   It answers 401 without an avatar.
4. **Walk.** After claiming, the owner's flag goes up and the camera follows their character. Tap the ground
   to walk there; drag to look around; pinch or scroll to zoom. Left alone, the character wanders between
   its landmarks.

Biomes: forest, lava, pixel, beach, snow, candy. Landmarks: treehouse, tea hut, campfire, garden, koi pond,
volcano, food stall, outdoor gym, drum stage, arcade, painting spot, cat corner, music stage, little library,
stargazing spot, café, surf shack, bakery.

## Hooking it into the registration form

The form owns its fields. To add the island step:

1. Add a field named `world` ("What is your world?", up to 300 characters).
2. Once the avatar has been created and the phone is signed in, show the claim step:

   ```jsx
   import { IslandClaim } from './island/IslandPage.jsx'
   <IslandClaim answers={{ name, personality, hobbies, world }} look={look} onClaimed={(recipe) => …} />
   ```

   It generates the island, shows it in 3D with "Claim island" and "Try another island", and claims it with
   `PUT /api/island`.

Until then, `/island` is a preview page with three example answers (Nok, Kenji, Ploy) and a small form.
Log in as a demo avatar (for example `Mali`) to claim one. Demo avatars start with an island made from their hobbies.

## Tests

- `npm test` includes `src/island.test.js` (biome and landmark choice, night owls, valid recipes, rejecting made-up values).
- Browser test: start the API with `DATA_DIR=$(mktemp -d) ANTHROPIC_API_KEY= npm run demo` and the page with
  `npm run dev` in `client/`, then `cd client && BASE_URL=http://localhost:5173 node tests/island.e2e.mjs`. It runs the
  three examples, claims an island as Mali, reloads, checks a tap makes the character walk there, and checks a live
  update does not rebuild the island.
