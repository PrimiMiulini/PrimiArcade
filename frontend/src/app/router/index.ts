import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: 'Arcade' } },
    {
      path: '/play/woodcutter',
      name: 'woodcutter',
      component: () => import('@/views/WoodcutterView.vue'),
      meta: { title: 'Woodcutter', fullscreen: true },
    },
    {
      path: '/play/tower-up',
      name: 'tower-up',
      component: () => import('@/views/TowerUpView.vue'),
      meta: { title: 'Tower Up', fullscreen: true },
    },
    // Shop and Codex belong to Woodcutter; the short paths keep old links working.
    { path: '/woodcutter/shop', name: 'shop', component: () => import('@/views/ShopView.vue'), meta: { title: 'Woodcutter Shop' } },
    { path: '/woodcutter/codex', name: 'codex', component: () => import('@/views/CodexView.vue'), meta: { title: 'Woodcutter Codex' } },
    { path: '/shop', redirect: '/woodcutter/shop' },
    { path: '/codex', redirect: '/woodcutter/codex' },
    { path: '/leaderboard', name: 'leaderboard', component: () => import('@/views/LeaderboardView.vue'), meta: { title: 'Leaderboard' } },
    { path: '/profile', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: { title: 'Profile' } },
    { path: '/settings', name: 'settings', component: () => import('@/views/SettingsView.vue'), meta: { title: 'Settings' } },
    { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Not found' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const title = to.meta.title as string | undefined
  document.title = title && to.name !== 'home' ? `${title} · PRIMI ARCADE` : 'PRIMI ARCADE'
})
