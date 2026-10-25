import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// No load screen: index.html paints the themed page background and the
// app mounts straight onto the welcome door / shell (white-system
// build, Oct 25 2026 — the old boot-splash handoff is gone).
