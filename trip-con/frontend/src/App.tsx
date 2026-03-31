import { AdminDashboard } from './components/AdminDashboard'
import { AuthPage } from './components/AuthPage'
import { ComparePage } from './components/ComparePage'
import { ChatPage } from './components/ChatPage'
import { PublicAppPage } from './components/public/PublicAppPage'

function App() {
  const pathname =
    typeof window === 'undefined'
      ? '/'
      : window.location.pathname.replace(/\/+$/, '') || '/'

  if (pathname === '/admin') {
    return <AdminDashboard />
  }

  if (pathname === '/auth') {
    return <AuthPage />
  }

  if (pathname === '/chat') {
    return <ChatPage />
  }

  if (pathname === '/compare') {
    return <ComparePage />
  }

  return <PublicAppPage />
}

export default App
