import React from 'react';
import { 
  Heart, 
  MessageSquare, 
  UserPlus, 
  Mail,
  BellOff
} from 'lucide-react';

export default function Notifications({ notifications }) {
  const getIcon = (type) => {
    switch (type) {
      case 'like':
        return <div style={{ padding: '6px', borderRadius: '50%', background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-pink)' }}><Heart size={16} fill="var(--accent-pink)" /></div>;
      case 'comment':
        return <div style={{ padding: '6px', borderRadius: '50%', background: 'rgba(139, 92, 246, 0.15)', color: 'var(--accent-purple)' }}><MessageSquare size={16} /></div>;
      case 'follow':
        return <div style={{ padding: '6px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-teal)' }}><UserPlus size={16} /></div>;
      case 'message':
        return <div style={{ padding: '6px', borderRadius: '50%', background: 'rgba(249, 115, 22, 0.15)', color: 'var(--accent-orange)' }}><Mail size={16} /></div>;
      default:
        return null;
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div style={{ maxWidth: '650px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '800' }}>Inbox</h2>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Live and cached Redis pub/sub activity alerts</span>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="glass-panel" style={{ 
          padding: '48px 24px', 
          textAlign: 'center', 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          gap: '12px',
          borderRadius: 'var(--border-radius-md)'
        }}>
          <div style={{ color: 'var(--text-dark)' }}><BellOff size={40} /></div>
          <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>No notifications yet. Activity alerts will appear here in real-time!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {notifications.map(notif => (
            <div 
              key={notif.id}
              className="glass-panel pop-in"
              style={{
                padding: '12px 18px',
                borderRadius: 'var(--border-radius-md)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                // Unread notification highlights
                background: notif.isRead ? 'var(--bg-card)' : 'hsla(245, 85%, 65%, 0.05)',
                borderLeft: notif.isRead ? '1px solid var(--border-color)' : '4px solid var(--accent-purple)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                
                {/* User avatar who sent notification */}
                <img 
                  src={notif.senderAvatar} 
                  alt={notif.senderName} 
                  style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }}
                />
                
                {/* Text and type */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <p style={{ fontSize: '13.5px', color: 'var(--text-primary)', lineHeight: 1.3 }}>
                    <span style={{ fontWeight: '700', color: '#fff' }}>{notif.senderName} </span>
                    {notif.text}
                  </p>
                  <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{formatDate(notif.createdAt)}</span>
                </div>

              </div>

              {/* Action type icon */}
              <div>
                {getIcon(notif.type)}
              </div>

            </div>
          ))}
        </div>
      )}

    </div>
  );
}
