import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerPwaServiceWorker } from './services/pwa/registerPwa';

registerPwaServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
