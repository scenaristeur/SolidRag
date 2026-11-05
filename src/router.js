import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import PodView from './views/PodView.vue'
import ChatView from './views/ChatView.vue'
import NeedsView from './views/NeedsView.vue'
import RedirectView from './views/RedirectView.vue'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: HomeView
  },
  {
    path: '/redirect',
    name: 'Redirect',
    component: RedirectView
  },
  {
    path: '/pod',
    name: 'Pod',
    component: PodView
  },
  {
    path: '/chat',
    name: 'Chat',
    component: ChatView
  },
  {
    path: '/needs',
    name: 'Needs',
    component: NeedsView
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
