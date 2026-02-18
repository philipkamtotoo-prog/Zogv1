/**
 * Main App component with routing
 * @module App
 */
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { CRTOverlay } from './components/common/CRTOverlay';
import { SplashScreen } from './pages/SplashScreen';
import { HubView } from './pages/HubView';
import { ArenaView } from './pages/ArenaView';
import { ROUTES } from './core/constants';

function App() {
  return (
    <BrowserRouter>
      <CRTOverlay>
        <Routes>
          <Route path={ROUTES.SPLASH} element={<SplashScreen />} />
          <Route path={ROUTES.HUB} element={<HubView />} />
          <Route path={ROUTES.ARENA} element={<ArenaView />} />
        </Routes>
      </CRTOverlay>
    </BrowserRouter>
  );
}

export default App;
