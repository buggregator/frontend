import { ref } from 'vue'

const enabled = ref(false)
let asked = false

// Whether the server runs the Xdebug proxy: asked once per page load, for the
// sidebar item. An older server without the module answers 404 → hidden.
// Lazy: every look asks, but the requests of the debugger are for its page, so
// they stay out of the first load.
export const useXdebugEnabled = () => {
  if (!asked) {
    asked = true
    import('./use-xdebug-requests')
      .then(({ useXdebugRequests }) => useXdebugRequests().getConfig())
      .then((config) => { enabled.value = !!config?.enabled })
      .catch(() => { enabled.value = false })
  }
  return enabled
}
