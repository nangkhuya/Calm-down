export const FLOATING_EDGE_STACK_GAP_PX = 12;

export interface RightDockSlotInput {
  sosActive: boolean;
  sosExpanded: boolean;
  sutraActive: boolean;
  sutraTucked: boolean;
  isKoiPondScreen: boolean;
  isDesktop: boolean;
}

export interface RightDockOffsets {
  baseBottomPx: number;
  sosBottomPx: number;
  sutraBottomPx: number;
}

export function getEdgeDockBaseBottomPx(options: {
  isKoiPondScreen: boolean;
  isDesktop: boolean;
}): number {
  if (options.isKoiPondScreen) {
    return options.isDesktop ? 80 : 96;
  }
  return options.isDesktop ? 24 : 76;
}

export function computeRightDockOffsets(input: RightDockSlotInput): RightDockOffsets {
  const baseBottomPx = getEdgeDockBaseBottomPx({
    isKoiPondScreen: input.isKoiPondScreen,
    isDesktop: input.isDesktop,
  });

  const sosBottomPx = baseBottomPx;

  if (!input.sosActive) {
    return {
      baseBottomPx,
      sosBottomPx,
      sutraBottomPx: baseBottomPx,
    };
  }

  // SOS edge handle is 44px high; expanded pill is ~50px high.
  const sosHeightPx = input.sosExpanded ? 52 : 44;
  const sutraBottomPx = sosBottomPx + sosHeightPx + FLOATING_EDGE_STACK_GAP_PX;

  return {
    baseBottomPx,
    sosBottomPx,
    sutraBottomPx,
  };
}

export function isHomePathname(pathname: string): boolean {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/') return true;
  const normalized = trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed;
  return normalized === '/';
}

export function shouldShowFloatingCorner(options: {
  pathname: string;
  isLocked: boolean;
  isWelcomeVisible: boolean;
  isWidgetScreen: boolean;
}): boolean {
  return (
    !options.isLocked &&
    !options.isWelcomeVisible &&
    !options.isWidgetScreen &&
    isHomePathname(options.pathname)
  );
}
