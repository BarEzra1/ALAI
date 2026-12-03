import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import SplashScreen from './SplashScreen.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SplashScreen />
    <App />
  </React.StrictMode>,
);
