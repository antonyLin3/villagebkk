import { useEffect, useRef, useState } from 'react';
import { createCity } from './createCity.js';
import './city.css';

export default function CityView({ status }) {
  const mount = useRef(null);
  const city = useRef(null);
  const [clock, setClock] = useState('08:00');
  const [night, setNight] = useState(() => new URLSearchParams(location.search).get('night') === '1');
  const [tour, setTour] = useState(true);

  useEffect(() => {
    city.current = createCity(mount.current, { night, onClock: setClock });
    window.__city = city.current; // handy for debugging and browser tests
    return () => { city.current.dispose(); city.current = null; delete window.__city; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { city.current?.setNight(night); }, [night]);
  useEffect(() => { city.current?.setTour(tour); }, [tour]);

  return (
    <div className="city">
      <div className="city-canvas" ref={mount} />
      <div className="city-hud">
        <div className="pill">🏙️ Village BKK · {clock}{status ? ` · server ${status}` : ''}</div>
        <div>
          <button className="pill" onClick={() => setTour((t) => !t)}>🎥 Tour: {tour ? 'on' : 'off'}</button>{' '}
          <button className="pill" onClick={() => setNight((n) => !n)}>{night ? '☀️ Day' : '🌙 Night'}</button>
        </div>
      </div>
      <div className="pill city-hint">Drag to rotate · scroll or pinch to zoom</div>
    </div>
  );
}
