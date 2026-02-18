/**
 * Splash screen - Initial loading page
 * @module pages
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../core/constants';

export function SplashScreen() {
  const navigate = useNavigate();
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate(ROUTES.HUB);
    }, 2000);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#0b0e14] flex flex-col items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-[#e2e8f0] mb-4 tracking-wider">
          ALIEN TV
        </h1>
        <p className="text-[#94a3b8] font-mono text-sm">
          Connecting to Doda Planet{dots}
        </p>
      </div>

      <div className="mt-8 flex items-center gap-2">
        <div className="w-2 h-2 bg-[#4cc9f0] rounded-full animate-pulse" />
        <div className="w-2 h-2 bg-[#4cc9f0] rounded-full animate-pulse delay-75" />
        <div className="w-2 h-2 bg-[#4cc9f0] rounded-full animate-pulse delay-150" />
      </div>
    </div>
  );
}
