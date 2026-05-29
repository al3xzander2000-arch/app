import { StyleSheet } from 'react-native';

export const Colors = {
  bg0: '#090c14',       // deepest background
  bg1: '#0f1117',       // page background
  bg2: '#181c26',       // card / bottom bar
  bg3: '#1e2435',       // elevated card
  bg4: '#252a3a',       // hover state

  border: '#2a2f3e',
  borderLight: '#343a4d',

  text1: '#e8eaf0',     // primary text
  text2: '#9aa0b4',     // secondary text
  text3: '#5a6078',     // placeholder / disabled

  blue:    '#4a9eff',
  blueDeep:'#1a5cff',
  blueAlpha:'rgba(74,158,255,0.15)',

  green:   '#4caf50',
  greenAlpha:'rgba(76,175,80,0.15)',

  orange:  '#ff9f4a',
  red:     '#ff5a5a',
  yellow:  '#f6c90e',
  purple:  '#a78bfa',

  white:   '#ffffff',
  black:   '#000000',
};

export const Fonts = {
  regular: '400' as const,
  medium:  '500' as const,
  semibold:'600' as const,
  bold:    '700' as const,
};

export const Radius = {
  sm:  6,
  md:  10,
  lg:  14,
  xl:  20,
  pill:100,
};

export const Spacing = {
  xs:  4,
  sm:  8,
  md:  12,
  lg:  16,
  xl:  24,
  xxl: 32,
};

export const Shadow = StyleSheet.create({
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
});
