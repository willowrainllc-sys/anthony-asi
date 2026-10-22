import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// The inline launch splash (index.html) hands off to the React splash in
// App once the shell has mounted — no blank flash at any point.
requestAnimationFrame(() => {
  document.getElementById('boot-splash')?.remove();
});
