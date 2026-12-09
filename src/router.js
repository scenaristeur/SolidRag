import { createRouter, createWebHistory } from 'vue-router'

/**
 * Les vues sont chargées à la demande (lazy loading) : le bundle initial
 * reste léger et chaque page n'est téléchargée qu'à sa première visite.
 */
const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('./views/HomeView.vue')
  },
  {
    path: '/redirect',
    name: 'Redirect',
    component: () => import('./views/RedirectView.vue')
  },
  {
    path: '/pod',
    name: 'Pod',
    component: () => import('./views/PodView.vue')
  },
  {
    path: '/chat',
    name: 'Chat',
    component: () => import('./views/ChatView.vue')
  },
  {
    path: '/needs',
    name: 'Needs',
    component: () => import('./views/NeedsView.vue')
  },
  {
    path: '/inbox',
    name: 'Inbox',
    component: () => import('./views/InboxView.vue')
  },
  {
    path: '/index',
    name: 'Index',
    component: () => import('./views/IndexView.vue')
  },
  {
    path: '/coherence',
    name: 'Coherence',
    component: () => import('./views/CoherenceView.vue')
  },
  {
    path: '/search',
    name: 'Search',
    component: () => import('./views/SearchView.vue')
  },
  {
    path: '/discover',
    name: 'Discover',
    component: () => import('./views/DiscoverView.vue')
  },
  {
    path: '/carnet',
    name: 'Carnet',
    component: () => import('./views/CarnetView.vue')
  },
  {
    path: '/auberges',
    name: 'Auberges',
    component: () => import('./views/AubergesView.vue')
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

export default router
