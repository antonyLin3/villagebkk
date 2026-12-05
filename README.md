# villagebkk

AI avatar village.

## Run locally

```bash
npm install && npm run dev                 # API on :4000
cd client && npm install && npm run dev    # web app on :5173
```

The web app opens on a 3D city (Three.js): restaurant, café, bakery, cinema, night market, an amusement park with a Ferris wheel, carousel and drop tower, and streets where cars, taxis, tuk-tuks and buses drive on the left and stop at traffic lights. Drag to rotate, pinch or scroll to zoom, and use the Night and Tour buttons. Add `?night=1` to start at night.

- City code: `client/src/city/createCity.js` (scene) and `CityView.jsx` (React wrapper)
- Design mockups: `docs/design/`
- Browser tests: with the dev server running, `cd client && npm run test:e2e` (first time: `npx playwright install chromium`)
