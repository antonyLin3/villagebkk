import { useEffect, useState } from 'react';
import CityView from './city/CityView.jsx';

export default function App() {
  const [health, setHealth] = useState('checking…');

  useEffect(() => {
    fetch('/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => setHealth(data.status))
      .catch(() => setHealth('offline'));
  }, []);

  return <CityView status={health} />;
}
