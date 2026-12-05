Interaction, dialogue and character-display ideas for the avatar village. My first-version pick: chibi sprites built from parts on the map, emoji bubbles when avatars are idle, short scripted encounters that Claude writes only when two avatars meet, and a story feed with replayable comic-strip moments on the phone.

## 1. Interactions: what avatars do together

**When an encounter fires.** Avatars wander using simple rules. When two of them end up in the same place, roll for an encounter, with the odds weighted by their overlapping hobbies, personality fit, how well they already know each other and what the place offers. A quiet person in a loud world rarely starts a conversation, but the outgoing one might.

**Places offer verbs.** Each participant's world exposes a few activities taken from its owner's hobbies: a bakery world offers "bake together", "taste test" and "argue about sourdough", and a music world offers "jam" and "swap playlists". That gives every encounter a setting and a reason to happen, and it makes visiting someone's world feel like being their guest.

**Types of encounter, from small to big:**
- *Pass-by*: a wave or a nod. No AI call, just an emote.
- *Small talk*: a 3–4 line exchange.
- *Shared activity*: they do one of the world's verbs together and come away with a shared memory.
- *Visit / invite*: one avatar takes another to its home world.
- *Gift / trade*: an avatar brings back an item from another world, so items travel through the village.
- *Friction*: a light disagreement over taste, like pineapple pizza or cats versus dogs. Never personal, but it gives the story some texture.
- *Group moments*: 3+ avatars at a festival, market or sunset spot. These work best on a shared screen at a live event.

**How relationships grow:** stranger → familiar face → acquaintance → friend → close friend, plus "rival" as a playful side branch. Each pair stores familiarity, warmth and a short list of shared memories. Moving up a stage is itself a story beat ("Mali and Ton are friends now 🎉").

**From avatars to real people (opt-in).** When two avatars become friends, offer both participants a "say hi in real life" card. It shows only if both accept. This connects to Rodrigo AGENT's point that the avatar stands in for the person.

## 2. Dialogue: how encounters sound

**One AI call per encounter, not per tick.** Send Claude both personality cards, the place and its verb, their relationship stage and their last 2–3 shared memories. Ask for structured JSON back:

```json
{
  "beats": [
    {"speaker": "A", "line": "You again! Did you ever fix that kite?", "emotion": "playful"},
    {"speaker": "B", "line": "It flew for six whole seconds.", "emotion": "proud"}
  ],
  "outcome": {"warmth": 2, "familiarity": 1},
  "memory": "Laughed about B's kite finally flying",
  "headline": "Kite redemption at the river market"
}
```

**Make each avatar sound like its person:**
- Give each avatar a voice from its traits: sentence length, emoji use, humor style and pet topics. Derive this once when the avatar is created and save it.
- Call back to memories. Bringing up last time is what makes it feel like a relationship rather than random chat.
- Let the host world set the topic. A conversation in a garden world drifts toward plants.
- Optional local flavor: a light Thai/English code-switch ("na", "555") if the event is in Bangkok.

**Guardrails, because "the avatar is me":** no romance, politics, religion or anything personal the participant didn't share. Each person sets a "what my avatar can talk about" list when they create it. Keep lines short and kind, and teasing gentle. Run every line through a moderation pass before it reaches a feed.

**Ways to show a conversation on the phone:**
- *Chat bubbles* in a mini thread. The most familiar option and the easiest to read.
- *Comic strip*: 2–4 panels using the sprites plus speech bubbles. Very shareable.
- *Overheard snippet*: one line and a location ("…heard at the Night Noodle Stall"). Builds curiosity.
- *Speech bubbles over sprites* live on the map, for whoever is watching right now.
- *Diary entry*: at the end of the day the avatar writes a first-person recap ("Met someone who also hates mornings").

## 3. Showing the characters

**Visual options, cheapest first:**
- **A. Portrait cards + emoji status.** Text-first, works from day one, no art pipeline. Good for P1.
- **B. Chibi sprites from parts (recommended).** Body, skin, hair, outfit and accessory layers on a top-down tile map. Hobbies become props (camera, guitar, skateboard), and creating an avatar becomes picking parts with the AI suggesting a starting combination. Cheap to animate (walk, idle, talk, emote).
- **C. Isometric diorama.** Each world is a little floating island and avatars hop between islands. The most charming, but more art work. Fits a shared screen well.
- **D. AI-generated portrait** with 4–6 expression variants (happy, curious, laughing, sleepy), used in dialogue and feed cards alongside the B sprites. Generate it once per avatar and cache it.

**Showing personality without text:**
- *Aura or accent color* from the dominant trait, used on the name tag, trail and card border.
- *How they move*: bouncy walk for extraverts, slow amble for calm types, and a night owl who visibly yawns in the morning.
- *Idle habits*: the reader sits down with a book, the foodie hovers by stalls.
- *Emote bubbles* for state (💭 ☕ 🎸 😴 ❤️ ❗), so the map reads at a glance without any AI calls.

**Showing relationships:**
- A *friendship web*: your avatar in the middle, lines to others whose thickness shows warmth, colored by stage.
- *Badges*: matching friendship bracelets or a shared item that appears on both sprites.
- *Footprints*: a heat trail showing which worlds your avatar visits most.

## 4. Screens in the phone web app

1. **Follow cam**: a live map centered on your avatar, with speech bubbles as they happen.
2. **Story feed**: headlines and comic strips of encounters, newest first, with reactions (👍 😂 ❤️) that can nudge your avatar ("more of this").
3. **Avatar profile**: portrait, mood, today's diary, inventory of collected items.
4. **Friends**: the relationship web, and each friendship's shared-memory timeline.
5. **Replay**: tap any feed item to watch the encounter replay on the map with the dialogue.
6. **Shared big screen** (live event): the whole village with the highlight encounter of the moment shown large.

## 5. Suggested build order

- **P1:** portrait cards + emoji status + chat-bubble encounters in the feed.
- **P2:** chibi sprites on the map, emotes, live speech bubbles, friendship stages.
- **P3:** comic-strip replays, diary entries, gifts traveling between worlds, the real-life "say hi" card.
- **P4:** isometric island view and group events for the big screen.
