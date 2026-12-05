// The overlay the module draws over its canvas: top bar, story feed, build panel and follow caption.
export const BODY = `
<div id="hud">
  <span class="chip">🏝️ Avatar Village</span>
  <label class="chip">I am <select id="me"></select></label>
  <button class="chip dark" id="buildBtn">🛠 Build my world</button>
  <button class="chip dark" id="myview">👁 My view</button>
  <button class="chip" id="freecam" hidden>Free cam</button>
  <span class="chip" id="next"><span id="nextText">✨ Waiting for neighbors…</span><span class="bar"><i id="nextBar"></i></span></span>
  <span class="chip" id="clock">Day 1 · 08:00</span>
</div>
<div id="pov"><span class="sw"></span><span id="povText"></span></div>
<div id="feed"><h2>Village story</h2><div id="items"></div></div>
<div id="build">
  <h2 id="buildTitle">Build your world</h2>
  <div id="palette"></div>
  <div id="buildHint"><span>Pick something, then tap your island to place it.</span><button id="reset">reset worlds</button></div>
</div>
`;
