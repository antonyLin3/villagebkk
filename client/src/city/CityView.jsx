import { useEffect, useRef, useState } from 'react';
import { createCity } from './createCity.js';
import './city.css';

export default function CityView({ status, avatars }) {
  const mount = useRef(null);
  const city = useRef(null);
  const [clock, setClock] = useState('08:00');
  const [night, setNight] = useState(() => new URLSearchParams(location.search).get('night') === '1');
  const [tour, setTour] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      city.current = createCity(mount.current, { night, onClock: setClock });
    } catch (err) {
      // No WebGL (disabled, old device, blocked GPU): keep the page usable.
      console.warn('3D city unavailable:', err);
      mount.current.replaceChildren();
      setFailed(true);
      return undefined;
    }
    window.__city = city.current; // handy for debugging and browser tests
    return () => { city.current.dispose(); city.current = null; delete window.__city; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { city.current?.setNight(night); }, [night]);
  useEffect(() => { city.current?.setTour(tour); }, [tour]);
  useEffect(() => { city.current?.setAvatars(avatars ?? []); }, [avatars]);

  return (
    <div className="city">
      <div className="city-canvas" ref={mount} />
      {failed && (
        <div className="city-fallback" role="status">
          <div className="city-fallback-card">
            <div className="city-fallback-icon">🏙️</div>
            <h1>The 3D city can't run on this device</h1>
            <p>Your browser has WebGL turned off or unavailable. Try another browser, or turn on hardware acceleration.</p>
          </div>
        </div>
      )}
      <div className="city-hud">
        <div>
          <a className="pill" href="/">← Menu</a>{' '}
          <span className="pill">🏙️ Village BKK · {clock}{status ? ` · server ${status}` : ''}</span>
        </div>
        {!failed && <div>
          <button className="pill" onClick={() => setTour((t) => !t)}>🎥 Tour: {tour ? 'on' : 'off'}</button>{' '}
          <button className="pill" onClick={() => setNight((n) => !n)}>{night ? '☀️ Day' : '🌙 Night'}</button>
        </div>}
      </div>
      {!failed && <div className="pill city-hint">Drag to rotate · scroll or pinch to zoom</div>}
    </div>
  );
}
