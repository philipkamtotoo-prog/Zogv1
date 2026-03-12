/**
 * Main App component with routing
 * @module App
 */
import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { CRTOverlay } from './components/common/CRTOverlay';
import { SplashScreen } from './pages/SplashScreen';
import { HubView } from './pages/HubView';
import { ArenaView } from './pages/ArenaView';
import { ShopView } from './pages/ShopView';
import { InventoryView } from './pages/InventoryView';
import { ModelConfigModal } from './features/settings/components/ModelConfigModal';
import { AgentDashboard } from './features/meta/components/AgentDashboard';
import { useModelConfigStore } from './features/settings/modelConfigSlice';
import { ROUTES } from './core/constants';

function App() {
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const config = useModelConfigStore((state) => state.config);

  // Check on mount if API key is configured
  useEffect(() => {
    // Check if there's a valid API key in config
    const hasApiKey = config.apiKey && config.apiKey.trim().length > 0;

    if (!hasApiKey) {
      // No valid API key - force show config modal
      setShowConfigModal(true);
    }
    setIsInitialized(true);
  }, []);

  // Don't render until we've checked
  if (!isInitialized) {
    return null;
  }

  const handleConfigComplete = () => {
    setShowConfigModal(false);
  };

  return (
    <BrowserRouter>
      <CRTOverlay>
        {/* BYOK Configuration Modal - Fullscreen on first launch */}
        <ModelConfigModal
          isOpen={showConfigModal}
          onClose={() => {}} // Prevent close in fullscreen mode
          onComplete={handleConfigComplete}
          isFullscreen={true}
        />
        <Routes>
          <Route path={ROUTES.SPLASH} element={<SplashScreen />} />
          <Route path={ROUTES.HUB} element={<HubView />} />
          <Route path={ROUTES.ARENA} element={<ArenaView />} />
          <Route path={ROUTES.AGENT} element={<AgentDashboard />} />
          <Route path={ROUTES.SHOP} element={<ShopView />} />
          <Route path={ROUTES.INVENTORY} element={<InventoryView />} />
          {/* Redirect to splash by default */}
          <Route path="*" element={<Navigate to={ROUTES.SPLASH} replace />} />
        </Routes>
      </CRTOverlay>
    </BrowserRouter>
  );
}

export default App;
