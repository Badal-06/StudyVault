import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useGoogleLogin, GoogleOAuthProvider } from '@react-oauth/google'
import { signInSucceeded } from '../stores/authSlice.js'
import { useEffect } from 'react'
import AuthService from '../services/authService.js'

const GoogleLogin = () => {
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const [loggedIn, setLoggedIn] = useState(false);

  const [error, setError] = useState('')
  useEffect(() => {
    if(user){
      setLoggedIn(true)
    }
  
    return () => {
      
    }
  }, [user])
  

  const login = useGoogleLogin({
    flow: 'auth-code',
    scope: 'openid email profile https://www.googleapis.com/auth/drive.file',
    onSuccess: async ({ code }) => {
      setError('')

      try {
        const result = await AuthService.login(code)
        dispatch(signInSucceeded(result))
      } catch (signInError) {
        setError(signInError instanceof Error ? signInError.message : 'Google sign-in failed')
      }
    },
    onError: () => setError('Google sign-in failed'),
  })

  return (
    <>
      <button className='border-black-2' onClick={() => login()}>{
        loggedIn?"logged":"signIn"}</button>
      {user && <p>Signed in as {user.email}</p>}
      {error && <p role="alert">{error}</p>}
    </>
  )
}

const GoogleLoginPage = () => {
  const [clientId, setClientId] = useState('')
  const [configError, setConfigError] = useState('')

  useEffect(() => {
    let active = true

    AuthService.getGoogleClientId()
      .then((configuredClientId) => {
        if (typeof configuredClientId !== 'string' || !configuredClientId.trim()) {
          throw new Error('The backend did not return a Google OAuth client ID.')
        }
        if (active) setClientId(configuredClientId)
      })
      .catch((error) => {
        if (active) {
          setConfigError(error.response?.data?.message || error.message || 'Unable to load Google sign-in configuration.')
        }
      })

    return () => {
      active = false
    }
  }, [])

  if (!clientId) {
    return configError
      ? <p role="alert">{configError}</p>
      : <p role="status">Loading Google sign-in...</p>
  }

  return <GoogleOAuthProvider clientId={clientId}><GoogleLogin /></GoogleOAuthProvider>
}

export default GoogleLoginPage