import { createRouter, createWebHistory } from 'vue-router'
import { useUsersStore } from '../stores/Users'
import LandingView from '../views/landing.view.vue'
import LoginView from '../views/login.view.vue'
import OverviewView from '../views/overview.vue'
import QuizView from '../views/quiz.view.vue'
import AdminView from '../views/admin.view.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: LandingView, meta: { guest: true } },
    { path: '/entrar', component: LoginView, meta: { guest: true } },
    { path: '/cadastrar', component: LoginView, meta: { guest: true } },
    { path: '/inicio', component: OverviewView, meta: { auth: true } },
    { path: '/quiz', component: QuizView, meta: { auth: true } },
    { path: '/admin', component: AdminView, meta: { auth: true, admin: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  const users = useUsersStore()
  await users.restore()
  if (to.meta.auth && !users.user) return '/entrar'
  if (to.meta.admin && users.user?.role !== 'admin') return '/inicio'
  if (to.meta.guest && users.user) return '/inicio'
})

export default router
