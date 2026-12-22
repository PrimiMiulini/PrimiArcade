export const navLinks = [
  { to: '/', label: 'Arcade', icon: 'arcade' },
  { to: '/leaderboard', label: 'Leaderboard', icon: 'leaderboard' },
  { to: '/profile', label: 'Profile', icon: 'profile' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
] as const

export type NavIcon = (typeof navLinks)[number]['icon']
