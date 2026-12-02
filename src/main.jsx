import React from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './styles.css';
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
