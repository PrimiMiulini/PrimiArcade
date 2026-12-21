export const navLinks = [
  { to: '/', label: 'Arcade', icon: 'arcade' },
  { to: '/shop', label: 'Shop', icon: 'shop' },
  { to: '/codex', label: 'Codex', icon: 'codex' },
  { to: '/profile', label: 'Profile', icon: 'profile' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
] as const

export type NavIcon = (typeof navLinks)[number]['icon']
