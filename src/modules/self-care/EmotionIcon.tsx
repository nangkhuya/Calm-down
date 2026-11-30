import React from 'react';
import {
  BatteryLow,
  CircleDashed,
  CloudRain,
  Compass,
  Feather,
  Flame,
  Heart,
  Moon,
  Smile,
  Sun,
  Sunrise,
  Waves,
  Wind,
} from 'lucide-react';
import type { EmotionOption } from '../../types/selfCare.ts';

const ICON_MAP: Record<EmotionOption['iconName'], React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  Sun,
  Smile,
  Heart,
  Sunrise,
  Feather,
  CloudRain,
  Wind,
  Droplets: CloudRain,
  Moon,
  Flame,
  BatteryLow,
  CircleDashed,
  Compass,
  Waves,
};

export const EmotionIcon: React.FC<{
  name: EmotionOption['iconName'];
  className?: string;
}> = ({ name, className = 'h-4 w-4' }) => {
  const Icon = ICON_MAP[name] ?? CircleDashed;
  return <Icon className={className} strokeWidth={1.7} aria-hidden="true" />;
};
