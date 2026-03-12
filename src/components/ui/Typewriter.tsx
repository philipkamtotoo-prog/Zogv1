/**
 * Typewriter Component
 * Displays text with typewriter effect
 * @module components/ui
 */
import { useState, useEffect, useRef } from 'react';

interface TypewriterProps {
  text: string;
  speed: number;
  onComplete?: () => void;
  enabled?: boolean;
}

/**
 * Typewriter effect component
 * @param text - Text to display
 * @param speed - Milliseconds per character
 * @param onComplete - Callback when typing completes
 * @param enabled - Whether typewriter effect is active (default: true)
 */
export function Typewriter({
  text,
  speed,
  onComplete,
  enabled = true,
}: TypewriterProps) {
  const [displayed, setDisplayed] = useState('');
  const indexRef = useRef(0);
  const hasCompletedRef = useRef(false);

  // Reset when text changes
  useEffect(() => {
    if (!enabled) {
      setDisplayed(text);
      return;
    }

    setDisplayed('');
    indexRef.current = 0;
    hasCompletedRef.current = false;
  }, [text, enabled]);

  useEffect(() => {
    if (!enabled || hasCompletedRef.current || indexRef.current >= text.length) {
      if (!hasCompletedRef.current && text.length > 0) {
        hasCompletedRef.current = true;
        onComplete?.();
      }
      return;
    }

    const interval = setInterval(() => {
      if (indexRef.current < text.length) {
        const nextIndex = indexRef.current + 1;
        setDisplayed(text.slice(0, nextIndex));
        indexRef.current = nextIndex;

        if (nextIndex >= text.length) {
          clearInterval(interval);
          hasCompletedRef.current = true;
          onComplete?.();
        }
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, enabled, onComplete]);

  // If disabled, just show full text
  if (!enabled) {
    return <>{text}</>;
  }

  return <>{displayed}</>;
}
