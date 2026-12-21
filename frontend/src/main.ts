import { createApp } from 'vue'
import App from './App.vue'
import { router } from './app/router'
import { applySettingsToDocument } from './app/services/settings'
// Fonts are bundled with the app (SIL Open Font License), so they work offline.
import '@fontsource/press-start-2p/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './styles/theme.css'

applySettingsToDocument()
createApp(App).use(router).mount('#app')
