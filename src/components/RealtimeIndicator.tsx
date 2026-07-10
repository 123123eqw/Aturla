import { Wifi, WifiOff, Radio } from 'lucide-react';
import { useState, useEffect } from 'react';

interface RealtimeIndicatorProps {
  isConnected: boolean;
  channelName?: string;
}

export function RealtimeIndicator({ isConnected, channelName }: RealtimeIndicatorProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (isConnected) {
      setPulse(true);
      const timer = setTimeout(() => setPulse(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [isConnected]);

  return (
    <div className="relative">
      <button
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium transition-all ${
          isConnected
            ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400'
            : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
        }`}
      >
        {isConnected ? (
          <>
            <Radio className={`w-3 h-3 ${pulse ? 'animate-pulse' : ''}`} />
            <span>Live</span>
          </>
        ) : (
          <>
            <WifiOff className="w-3 h-3" />
            <span>Offline</span>
          </>
        )}
      </button>

      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-foreground text-background text-xs rounded-lg whitespace-nowrap">
          {isConnected 
            ? `Realtime aktif${channelName ? ` (${channelName})` : ''}` 
            : 'Realtime tidak terhubung'}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-foreground" />
        </div>
      )}
    </div>
  );
}
