import { CLOUD_ON } from './config'
import { setDeviceOnly } from './gate'

/** An invite link is ?invite=CODE. The code is remembered for this visit and taken out of the address bar. */
const KEY = 'kl-invite'
if (CLOUD_ON) {
  const url = new URL(location.href), code = url.searchParams.get('invite')
  if (code) {
    sessionStorage.setItem(KEY, code.slice(0, 20))
    setDeviceOnly(false)
    url.searchParams.delete('invite')
    history.replaceState(history.state, '', url)
  }
}
export const pendingInvite = () => sessionStorage.getItem(KEY) ?? ''
export const forgetInvite = () => sessionStorage.removeItem(KEY)
