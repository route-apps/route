import React from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import '@fontsource-variable/geist';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './styles.css';
import './integrations/oauth.js'; // handles sign-in redirects before the first render
import App from './App.jsx';
import { cityForHost } from './data.js';
import { write } from './store.js';

// A city's own address (route-sg, route-van) always opens in that city;
// the header switcher still works after load.
const hostCity = cityForHost(location.hostname);
if (hostCity) write('city', hostCity);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
