import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './mobile/App.vue'
import { router } from './router'
import './mobile/style.css'
createApp(App).use(createPinia()).use(router).mount('#app')
