export const colors = {
  // AICA palette
  primary: '#107D9A',
  primaryDark: '#007E9D',
  primaryMid: '#2887A1',
  primaryLight: '#91B7C6',

  gray: '#585857',
  text: '#222221',
  textMuted: '#6B7280',

  background: '#F7FAFC',
  surface: '#FFFFFF',
  border: '#D9E5EA',
  borderSoft: '#E7EFF2',

  danger: '#B91C1C',
  white: '#FFFFFF',

  status: {
    pending: { bg: '#FFF4CC', text: '#8A5A00', border: '#F1D48A' },
    synced: { bg: '#E6F6EE', text: '#1F7A4D', border: '#BFE3CF' },
    error: { bg: '#FDECEC', text: '#B91C1C', border: '#F3C2C2' },
  },
} as const;
