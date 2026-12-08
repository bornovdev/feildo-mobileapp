import { useWindowDimensions } from 'react-native';

export interface ResponsiveMetrics {
  width: number;
  height: number;
  isTablet: boolean;
  isLandscape: boolean;
  columns: 1 | 2 | 3;
  kpiColumns: 2 | 4;
  horizontalPadding: number;
  maxContentWidth: number;
}

export function useResponsive(): ResponsiveMetrics {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const isLandscape = width > height;
  const columns: 1 | 2 | 3 = width >= 1024 ? 3 : width >= 680 ? 2 : 1;
  const kpiColumns: 2 | 4 = width >= 768 ? 4 : 2;

  return {
    width,
    height,
    isTablet,
    isLandscape,
    columns,
    kpiColumns,
    horizontalPadding: isTablet ? 24 : 16,
    maxContentWidth: isTablet ? 1040 : width,
  };
}
