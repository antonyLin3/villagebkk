Interaction plan: the things people add to their world drive everything. A thing gives avatars a reason to visit, a topic to talk about and an activity to do together. Every shared activity leaves a memory and sometimes a souvenir, and the friendship grows from those.

## 1. The core loop

1. **Add**: the participant puts a thing in their world (an oven, a kite, a koi pond…) and writes one line about why ("My grandma taught me to bake").
2. **Attract**: new things and things that match other avatars' interests pull visitors in.
3. **Notice**: the visitor reacts to it ("Ooh, Mali added a brick oven!").
4. **Talk**: two avatars meet and talk about the thing, using the owner's line.
5. **Do it together**: they walk over and do the thing's activity.
6. **Remember**: they get a shared memory, warmth goes up, maybe a souvenir travels home.
7. **Unlock**: closer relationships open up new kinds of interaction, so people come back to add more.

## 2. Building blocks

**A Thing** (placed in a world)
- `type`, `owner`, `position`
- `story`: the owner's one line about it. This is the best fuel for dialogue because it's personal and real.
- `topics`: things to talk about (baking, family recipes, mornings)
- `activity`: a verb plus a past tense ("bake bread together" / "baked bread"), how many people it takes (1–4), and how long it lasts
- `tags` used for matching interests (food, music, nature, creative, calm, active)

**An Avatar profile** (from the participant's intro)
- interests (tags), personality (energy, openness, humor style), a voice card (sentence length, emoji use, catchphrases)
- **boundaries**: topics the avatar won't bring up, set by the participant

**A Relationship** (per pair): `warmth`, `stage`, `shared_memories[]`, `souvenirs[]`, `last_met`

## 3. The interaction ladder

| Interaction | Trigger | What happens | AI cost |
|---|---|---|---|
| **Notice** | Avatar arrives somewhere with a thing they haven't seen | ❗ emote + one canned line | none |
| **Wave** | Pass close by, chance roll fails | 👋 emote | none |
| **Chat about a thing** | Two avatars in the same world, chance roll succeeds | 4–6 line conversation about a thing there | 1 call |
| **Do it together** | The chat ends with an accepted invitation | Walk to the thing, ~5s activity, outcome | the same call writes the outcome line |
| **Invite** | Acquaintances+ and the host has something new | Host avatar goes and brings a friend over to see it | 1 small call |
| **Leave a souvenir** | After an activity, sometimes | An item appears in the visitor's world: "Ton left a mixtape in Mali's world" | none (template) |
| **Make something together** | Friends who've done 3+ activities | They build a joint thing (a mural, a shared garden bed) that sits on the bridge between their worlds | 1 call |
| **Group moment** | 3+ avatars at the same thing | A mini event: a jam session, a noodle-eating contest | 1 call |

The pricey interactions are rare and the cheap ones happen all the time, so the world always feels alive without spending much on AI.

## 4. Who meets, where, and about what

When two avatars are near each other in the same world:

```
chance  = base 0.35
        + 0.3 × (energyA + energyB)
        + 0.03 × warmth          (friends stop to talk more often)
        − 0.4 if they met in the last few minutes
```

Score each thing in that world to pick the topic:

```
score = 2 × interest match (A) + 2 × interest match (B)
      + 3 if it's new
      + 1 if one of them owns it
      + 1 if they have a memory tied to it
      + small random factor
```

The highest score wins. The person who likes the thing more proposes the activity.

## 5. How a conversation is put together

Every chat follows five short beats:

1. **Greet**: an introduction for strangers. Otherwise a memory callback ("Remember when we flew the kite?").
2. **Hook**: the thing ("Is that a real brick oven?!").
3. **Share**: the owner tells its story (using the participant's line), or the visitor connects it to themselves ("My dad had one like this").
4. **Propose**: "Want to bake bread together?"
5. **Respond**: accept, or **decline nicely** ("Maybe next time, I'm off to the market"). Declines happen more often for low warmth and low energy. Without them, every avatar would agree to everything and nothing would feel real.

**Claude call (one per chat).** Input: both profiles and voice cards, the relationship (stage plus 2–3 memories), the thing (type, owner, story) and both avatars' boundaries. Output:

```json
{
  "beats": [
    {"speaker": "Ton", "line": "Is that a real brick oven?!", "emotion": "excited"},
    {"speaker": "Mali", "line": "My grandma taught me. Took three tries to build.", "emotion": "proud"},
    {"speaker": "Ton", "line": "Teach me? I only know how to burn toast.", "emotion": "playful"},
    {"speaker": "Mali", "line": "Deal. Grab an apron.", "emotion": "happy"}
  ],
  "accepted": true,
  "activity_outcome": "funny_fail",
  "outcome_line": "The first loaf came out shaped like a guitar.",
  "memory": "baked a guitar-shaped loaf in Mali's oven",
  "souvenir": {"type": "bread", "to": "Ton"},
  "headline": "Ton's first loaf: a guitar?"
}
```

Run moderation on the output before anyone sees it. If the call fails, fall back to templates (like the sample does) so the world never stops.

## 6. Activities

Each activity has a **roll for how it goes**, so repeating the same activity still gives new stories:

- **Success**: "The kite flew for a whole minute!"
- **Funny fail**: "The noodles were level 6. Nobody survived."
- **Surprise**: "They found a frog in the koi pond and named it Gary."

The roll's odds depend on the pair: more surprises when both are curious, more funny fails when one of them is new to it. The outcome becomes the memory and the feed headline.

## 7. Relationship stages and what they unlock

| Stage | Warmth | Unlocks |
|---|---|---|
| Strangers | 0 | Notice, wave, intro chat |
| Familiar faces | 1+ | Activities together |
| Acquaintances | 3+ | Memory callbacks, invites to see new things |
| Friends | 6+ | Souvenirs, nicknames, making things together |
| Close friends | 10+ | Group events they organize; real-life "say hi" card (both must opt in) |

Warmth goes up with each activity (more when both like it, or the outcome was a surprise) and slowly fades if they don't meet. A playful "rivals" branch can come from repeated funny fails at a competitive thing like the noodle contest.

## 8. What the participant controls

- **What they add** is the main lever. A telescope draws curious avatars, a noodle cart draws the foodies. Your world is how you invite people in.
- **The story line on each thing** gives your avatar real things to say about you.
- **Boundaries**: topics that are off limits, plus whether your avatar can accept invites.
- **Nudges**: react ❤️ to a feed moment and your avatar does more of that ("visit Ton more", "try new things").
- **Live alerts**: "Someone is using your oven right now. Watch?"

## 9. Events to log (for the feed, memories and analytics)

`thing_added`, `thing_noticed`, `encounter_started`, `chat_completed {accepted}`, `activity_completed {outcome}`, `stage_changed`, `souvenir_given`, `cocreation_built`, `invite_sent`.

Each one becomes a feed card. Big ones (new friend, souvenir, something made together) send a push notification.

## 10. Build order for interactions

1. Notice + chat about a thing + do it together, with templates (the current sample does this).
2. Swap templates for the Claude call plus moderation. Add owner story lines and accept/decline.
3. Activity outcomes, memories used in later chats, relationship stages.
4. Souvenirs, invites, nudges.
5. Making things together and group moments (great for the big screen at an event).
