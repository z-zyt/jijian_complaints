import { createRouter, createWebHistory } from 'vue-router'
import LoginPage from './views/LoginPage.vue'
import LayoutPage from './views/LayoutPage.vue'
import DashboardPage from './views/DashboardPage.vue'
import ComplaintsPage from './views/ComplaintsPage.vue'
import ComplaintDetailPage from './views/ComplaintDetailPage.vue'
import AccountsPage from './views/AccountsPage.vue'

const routes = [
  { path: '/login', name: 'Login', component: LoginPage, meta: { noAuth: true } },
  {
    path: '/',
    component: LayoutPage,
    children: [
      { path: '', name: 'Dashboard', component: DashboardPage },
      { path: 'complaints', name: 'Complaints', component: ComplaintsPage },
      { path: 'complaints/:id', name: 'ComplaintDetail', component: ComplaintDetailPage },
      { path: 'accounts', name: 'Accounts', component: AccountsPage }
    ]
  }
]

const router = createRouter({
  history: createWebHistory('/admin/'),
  routes
})

router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('admin_token')
  if (!to.meta.noAuth && !token) {
    next('/login')
  } else if (to.path === '/login' && token) {
    next('/')
  } else {
    next()
  }
})

export default router
