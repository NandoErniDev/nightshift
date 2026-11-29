import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

// NOTE: StrictMode is intentionally not used. It double-mounts every effect,
// which does not mix with imperative Rapier world setup (colliders and traffic
// bodies are created/removed against a WASM world handle).
createRoot(document.getElementById('root')!).render(<App />)
