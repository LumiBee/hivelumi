import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'

import 'highlight.js/styles/atom-one-dark.css'
import './assets/styles/main.scss'
import '@fortawesome/fontawesome-free/css/all.min.css'
import toastPlugin from '@/plugins/toast'

const app = createApp(App)

app.use(store)
app.use(router)
app.use(toastPlugin)

app.mount('#app')
