/**
 * CRT Overlay - Scanline effect component
 * @module components/common
 */
import { motion } from 'framer-motion';

interface CRTOverlayProps {
  children: React.ReactNode;
  enableScanline?: boolean;
  enableVignette?: boolean;
}

export function CRTOverlay({
  children,
  enableScanline = true,
  enableVignette = true,
}: CRTOverlayProps) {
  return (
    <div className="relative min-h-screen bg-[#0b0e14]">
      {/* Main Content */}
      <div className="relative z-10">{children}</div>

      {/* Scanline Effect */}
      {enableScanline && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div
            className="absolute inset-0 bg-gradient-to-b from-transparent via-[rgba(18,16,16,0.3)] to-transparent bg-[length:100%_4px]"
            style={{
              backgroundImage: `repeating-linear-gradient(
                0deg,
                transparent,
                transparent 2px,
                rgba(0, 0, 0, 0.2) 2px,
                rgba(0, 0, 0, 0.2) 4px
              )`,
            }}
          />
        </motion.div>
      )}

      {/* Vignette Effect */}
      {enableVignette && (
        <div
          className="pointer-events-none fixed inset-0 z-40"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 0%, transparent 60%, rgba(0,0,0,0.6) 100%)',
          }}
        />
      )}

      {/* Subtle Flicker (Optional) */}
      <motion.div
        className="pointer-events-none fixed inset-0 z-30 opacity-[0.02] bg-white"
        animate={{
          opacity: [0.02, 0.03, 0.02],
        }}
        transition={{
          duration: 0.1,
          repeat: Infinity,
          repeatType: 'reverse',
        }}
      />
    </div>
  );
}
