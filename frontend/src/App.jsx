import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { 
  Rss, 
  MessageSquare, 
  BarChart3, 
  Bell, 
  User, 
  Users,
  Compass,
  ChevronDown
} from 'lucide-react';

import Feed from './components/Feed';
import Messages from './components/Messages';
import Profile from './components/Profile';
import Analytics from './components/Analytics';
import Notifications from './components/Notifications';

export default function App() {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('feed');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  
  // Custom Toast alert state
  const [toast, setToast] = useState({ show: false, title: '', text: '' });
  
  const socketRef = useRef(null);

  // 1. Fetch all users on startup
  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        setUsers(data);
        if (data.length > 0) {
          // Default to first user (Dhanush Kumar)
          setCurrentUser(data[0]);
        }
      })
      .catch(err => console.error('Failed to load users:', err));
  }, []);

  // 2. Manage Socket.IO connection when currentUser changes
  useEffect(() => {
    if (!currentUser) return;

    // Connect to WebSocket server (proxied through vite.config.js)
    const socket = io();
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to WebSocket server');
      // Register current user session
      socket.emit('register_user', currentUser.id);
    });

    // Receive live list of online users
    socket.on('online_users', (onlineIds) => {
      setOnlineUsers(onlineIds);
    });

    // Receive real-time notification
    socket.on('notification_received', (notification) => {
      // Prepend to notifications
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);

      // Trigger custom toast
      setToast({
        show: true,
        title: `${notification.senderName}`,
        text: `${notification.text}`
      });

      // Clear toast after 4 seconds
      setTimeout(() => {
        setToast(t => ({ ...t, show: false }));
      }, 4000);
    });

    // Fetch notifications list from API
    fetch(`/api/notifications/${currentUser.id}`)
      .then(res => res.json())
      .then(data => {
        setNotifications(data);
        setUnreadCount(data.filter(n => !n.isRead).length);
      })
      .catch(err => console.error('Failed to load notifications:', err));

    return () => {
      socket.disconnect();
    };
  }, [currentUser]);

  // Handle switching active profile
  const handleUserChange = (user) => {
    setCurrentUser(user);
    setShowUserDropdown(false);
    // Go to feed tab on switch
    setActiveTab('feed');
  };

  const markAllNotificationsRead = async () => {
    try {
      const promises = notifications
        .filter(n => !n.isRead)
        .map(n => fetch(`/api/notifications/${n.id}/read`, { method: 'PUT' }));
      
      await Promise.all(promises);
      
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Error marking notifications read:', err);
    }
  };

  if (!currentUser) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div className="pulse-indicator" style={{ width: '20px', height: '20px' }}></div>
        <p style={{ marginLeft: '12px', color: 'var(--text-muted)' }}>Initializing Pulse Dashboard...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      
      {/* ==========================================
          HEADER SECTION
          ========================================== */}
      <header className="glass-panel" style={{
        margin: '16px 24px',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 'var(--border-radius-md)',
        zIndex: 100
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            background: 'var(--gradient-primary)',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-glow)'
          }}>
            <Compass size={18} color="#fff" />
          </div>
          <span style={{ 
            fontFamily: 'var(--font-display)', 
            fontSize: '22px', 
            fontWeight: '800', 
            letterSpacing: '-0.5px' 
          }}>
            PULSE<span style={{ color: 'var(--accent-pink)' }}>.</span>
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', gap: '8px' }}>
          {[
            { id: 'feed', label: 'Feed', icon: <Rss size={18} /> },
            { id: 'messages', label: 'Messages', icon: <MessageSquare size={18} /> },
            { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={18} /> },
            { id: 'notifications', label: 'Notifications', icon: <Bell size={18} />, badge: unreadCount },
            { id: 'profile', label: 'My Profile', icon: <User size={18} /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'notifications') {
                  markAllNotificationsRead();
                }
              }}
              className="btn-secondary"
              style={{
                background: activeTab === tab.id ? 'var(--gradient-primary)' : 'transparent',
                borderColor: activeTab === tab.id ? 'transparent' : 'var(--border-color)',
                color: '#fff',
                position: 'relative',
                padding: '8px 20px',
                fontSize: '14px'
              }}
            >
              {tab.icon}
              <span style={{ display: 'inline' }}>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="pop-in" style={{
                  position: 'absolute',
                  top: '-4px',
                  right: '-4px',
                  background: 'var(--accent-pink)',
                  color: '#fff',
                  fontSize: '10px',
                  fontWeight: 'bold',
                  borderRadius: '50%',
                  width: '18px',
                  height: '18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid var(--bg-secondary)',
                  boxShadow: 'var(--shadow-md)'
                }}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Profile Switcher */}
        <div style={{ position: 'relative' }}>
          <button 
            onClick={() => setShowUserDropdown(!showUserDropdown)}
            className="btn-secondary"
            style={{ 
              padding: '6px 16px 6px 8px', 
              borderRadius: 'var(--border-radius-lg)', 
              display: 'flex', 
              alignItems: 'center', 
              gap: '10px'
            }}
          >
            <div style={{ position: 'relative' }}>
              <img 
                src={currentUser.avatar} 
                alt={currentUser.name} 
                style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <span className="pulse-indicator" style={{
                position: 'absolute',
                bottom: '0',
                right: '0',
                border: '2px solid var(--bg-secondary)'
              }}></span>
            </div>
            <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '13px', fontWeight: '600', lineHeight: 1.2 }}>{currentUser.name}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1 }}>@{currentUser.username}</span>
            </div>
            <ChevronDown size={14} color="var(--text-muted)" />
          </button>

          {showUserDropdown && (
            <div className="glass-panel pop-in" style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: '0',
              width: '240px',
              borderRadius: 'var(--border-radius-md)',
              padding: '8px',
              zIndex: 200,
              background: 'hsla(223, 20%, 12%, 0.95)'
            }}>
              <div style={{ 
                padding: '6px 12px 10px', 
                fontSize: '11px', 
                fontWeight: '600', 
                color: 'var(--text-muted)', 
                borderBottom: '1px solid var(--border-color)',
                marginBottom: '6px'
              }}>
                SWITCH ACTIVE ACCOUNT
              </div>
              
              {users.filter(u => u.id !== currentUser.id).map(user => (
                <button
                  key={user.id}
                  onClick={() => handleUserChange(user)}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    padding: '8px 12px',
                    borderRadius: 'var(--border-radius-sm)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    cursor: 'pointer',
                    transition: 'background 0.2s ease',
                    textAlign: 'left'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'hsla(225, 15%, 25%, 0.4)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                  <img 
                    src={user.avatar} 
                    alt={user.name} 
                    style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '12px', fontWeight: '500', color: '#fff' }}>{user.name}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>@{user.username}</span>
                  </div>
                  {onlineUsers.includes(user.id) && (
                    <span style={{ 
                      width: '6px', 
                      height: '6px', 
                      borderRadius: '50%', 
                      background: 'var(--accent-teal)', 
                      marginLeft: 'auto' 
                    }}></span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* ==========================================
          MAIN APP CONTENT PORT
          ========================================== */}
      <main style={{ flex: 1, padding: '0 24px 32px', display: 'flex', flexDirection: 'column' }}>
        {activeTab === 'feed' && (
          <Feed currentUser={currentUser} onlineUsers={onlineUsers} socket={socketRef.current} />
        )}
        {activeTab === 'messages' && (
          <Messages currentUser={currentUser} onlineUsers={onlineUsers} socket={socketRef.current} />
        )}
        {activeTab === 'analytics' && (
          <Analytics />
        )}
        {activeTab === 'notifications' && (
          <Notifications notifications={notifications} />
        )}
        {activeTab === 'profile' && (
          <Profile 
            currentUser={currentUser} 
            activeProfile={currentUser} 
            onProfileUpdate={(updatedUser) => {
              setCurrentUser(updatedUser);
              setUsers(prev => prev.map(u => u.id === updatedUser.id ? updatedUser : u));
            }}
          />
        )}
      </main>

      {/* ==========================================
          REAL-TIME TOAST ALERT
          ========================================== */}
      {toast.show && (
        <div className="toast-alert glass-panel">
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'var(--accent-purple)',
            boxShadow: 'var(--shadow-glow)'
          }}></div>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#fff' }}>{toast.title}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{toast.text}</div>
          </div>
        </div>
      )}

    </div>
  );
}
