import { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import Sidebar from './components/Layout/Sidebar';
import Dashboard from './components/Dashboard/Dashboard';
import Scanner from './components/Scanner/Scanner';
import ScanHistory from './components/History/ScanHistory';
import BugTracker from './components/Bugs/BugTracker';
import SubscriptionManager from './components/Subscription/SubscriptionManager';
import CVESearch from './components/CVE/CVESearch';
import AIChat from './components/AIAssistant/AIChat';
import Reports from './components/Reports/Reports';
import Profile from './components/Profile/Profile';
import ScannerProfile from './components/ScannerProfile/ScannerProfile';

function AppContent() {
  const { user, loading } = useAuth();
  const [showLogin, setShowLogin] = useState(true);
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [showAI, setShowAI] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-cyan-500" />
      </div>
    );
  }

  if (!user) {
    return showLogin ? (
      <Login onToggle={() => setShowLogin(false)} />
    ) : (
      <Register onToggle={() => setShowLogin(true)} />
    );
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'scanner':
        return <Scanner />;
      case 'cve':
        return <CVESearch />;
      case 'history':
        return <ScanHistory />;
      case 'bugs':
        return <BugTracker />;
      case 'reports':
        return <Reports />;
      case 'profile':
        return <Profile />;
      case 'scanner-profile':
        return <ScannerProfile />;
      case 'subscription':
        return <SubscriptionManager />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex">
      <Sidebar
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        onToggleAI={() => setShowAI(!showAI)}
      />
      <div className={`flex-1 transition-all duration-300 ${showAI ? 'mr-96' : ''} lg:ml-64`}>
        {renderPage()}
      </div>
      {showAI && <AIChat onClose={() => setShowAI(false)} />}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
