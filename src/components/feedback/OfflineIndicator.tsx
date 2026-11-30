import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-hairline bg-mist px-5 py-2.5 text-center text-xs text-ink"
    >
      <span className="inline-flex items-center gap-2">
        <WifiOff className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.5} aria-hidden="true" />
        <span>
          Đang ở chế độ ngoại tuyến · Hộp lo lắng, Cảm xúc, Thực tập và Bình yên vẫn hoạt động bình thường.
        </span>
      </span>
    </div>
  );
};
