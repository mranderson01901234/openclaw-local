import React, { CSSProperties, useEffect, useRef } from 'react';
import type { RuntimeBounds } from '../types/electron-bridge';

export type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

export interface MainPaneProps {
  viewMode: ViewMode;
  drawerOpen: boolean;
  children: React.ReactNode;
}

/**
 * MainPane component - container for the main content area.
 * Measures and reports its bounds to the main process for BrowserView positioning.
 *
 * Bounds reporting:
 * - Only sends when viewMode === 'embed'
 * - Debounced on window resize (16ms)
 * - Triggers on drawerOpen or viewMode changes via requestAnimationFrame
 * - Deduplicates unchanged bounds via lastBoundsRef
 */
export function MainPane({ viewMode, drawerOpen, children }: MainPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastBoundsRef = useRef<RuntimeBounds | null>(null);

  /**
   * Measure container bounds and send to main process if changed.
   * Only operates when viewMode is 'embed'.
   */
  const sendBounds = () => {
    // Only send bounds in embed mode
    if (viewMode !== 'embed') {
      return;
    }

    // Guard: check if container ref exists
    if (!containerRef.current) {
      return;
    }

    // Guard: check if bridge method exists
    if (!window.openclaw?.setRuntimeBounds) {
      return;
    }

    try {
      const domRect = containerRef.current.getBoundingClientRect();

      // Map DOMRect to RuntimeBounds with rounded values
      const bounds: RuntimeBounds = {
        x: Math.round(domRect.left),
        y: Math.round(domRect.top),
        width: Math.round(domRect.width),
        height: Math.round(domRect.height),
      };

      // Skip if bounds unchanged (deduplication)
      const last = lastBoundsRef.current;
      if (
        last &&
        last.x === bounds.x &&
        last.y === bounds.y &&
        last.width === bounds.width &&
        last.height === bounds.height
      ) {
        return;
      }

      // Update last bounds and send
      lastBoundsRef.current = bounds;
      window.openclaw.setRuntimeBounds(bounds);
    } catch {
      // Swallow errors - bounds reporting is non-critical
    }
  };

  // Effect: debounced resize handler
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const handleResize = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      timeoutId = setTimeout(() => {
        sendBounds();
        timeoutId = null;
      }, 16); // 16ms debounce (~1 frame at 60fps)
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };
  }, [viewMode]); // Re-attach when viewMode changes to ensure sendBounds has correct closure

  // Effect: send bounds on drawerOpen or viewMode change
  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      sendBounds();
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [drawerOpen, viewMode]);

  const containerStyle: CSSProperties = {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'var(--bg-primary)',
  };

  return (
    <div ref={containerRef} style={containerStyle}>
      {children}
    </div>
  );
}
