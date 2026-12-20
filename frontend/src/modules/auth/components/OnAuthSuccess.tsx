import { useEffect } from 'react'

export const OAuthSuccess = () => {
  useEffect(() => {
    if (window.opener) {
      window.opener.postMessage('closePopup', window.location.origin)
    }
  }, [])

  return <div className='flex items-center justify-center h-screen'></div>
}
