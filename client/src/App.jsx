import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState('checking…');

  useEffect(() => {
    fetch('/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => setHealth(data.status))
      .catch((err) => setHealth(`unreachable (${err.message})`));
  }, []);

  return (
    <>
      <h1>Hello, world!</h1>
      <p>Server: {health}</p>
    </>
  );
}
