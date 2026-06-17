import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Image as ImageIcon, 
  Circle,
  MoreVertical,
  Phone,
  Video,
  Smile,
  CheckCheck
} from 'lucide-react';

export default function Messages({ currentUser, onlineUsers, socket }) {
  const [users, setUsers] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  
  // Media messaging state
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState('');
  
  // Typing indicators state
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState({}); // { [userId]: boolean }
  
  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // 1. Fetch chat partner list
  useEffect(() => {
    fetch('/api/users')
      .then(res => res.json())
      .then(data => {
        const partners = data.filter(u => u.id !== currentUser.id);
        setUsers(partners);
        if (partners.length > 0) {
          setActivePartner(partners[0]);
        }
      })
      .catch(err => console.error('Failed to load users:', err));
  }, [currentUser]);

  // 2. Fetch conversation history when partner changes
  useEffect(() => {
    if (!activePartner) return;
    
    // Clear typing states
    setPartnerTyping(prev => ({ ...prev, [activePartner.id]: false }));
    
    fetch(`/api/messages?userA=${currentUser.id}&userB=${activePartner.id}`)
      .then(res => res.json())
      .then(data => {
        setMessages(data);
        scrollToBottom();
      })
      .catch(err => console.error('Failed to load chat history:', err));
  }, [activePartner, currentUser]);

  // 3. Setup WebSocket message event listeners
  useEffect(() => {
    if (!socket) return;

    // Listen for incoming message delivery
    const handleIncomingMessage = (message) => {
      if (activePartner && (message.senderId === activePartner.id || message.senderId === currentUser.id)) {
        setMessages(prev => {
          // Avoid duplicates
          if (prev.some(m => m.id === message.id)) return prev;
          return [...prev, message];
        });
        scrollToBottom();
      }
    };

    // Listen for message confirmation/receipt
    const handleSentAck = (message) => {
      if (activePartner && (message.receiverId === activePartner.id || message.senderId === currentUser.id)) {
        setMessages(prev => {
          if (prev.some(m => m.id === message.id)) return prev;
          return [...prev, message];
        });
        scrollToBottom();
      }
    };

    // Listen for typing indicator
    const handleTypingStatus = (data) => {
      setPartnerTyping(prev => ({
        ...prev,
        [data.senderId]: data.isTyping
      }));
    };

    socket.on('message_received', handleIncomingMessage);
    socket.on('message_sent_ack', handleSentAck);
    socket.on('typing_status_received', handleTypingStatus);

    return () => {
      socket.off('message_received', handleIncomingMessage);
      socket.off('message_sent_ack', handleSentAck);
      socket.off('typing_status_received', handleTypingStatus);
    };
  }, [socket, activePartner, currentUser]);

  // Automatically scroll message window to bottom
  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  // Typing event handler
  const handleInputChange = (e) => {
    setText(e.target.value);
    
    if (!socket || !activePartner) return;

    if (!isTyping) {
      setIsTyping(true);
      socket.emit('typing_status', {
        senderId: currentUser.id,
        receiverId: activePartner.id,
        isTyping: true
      });
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    // Stop typing after 2 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      socket.emit('typing_status', {
        senderId: currentUser.id,
        receiverId: activePartner.id,
        isTyping: false
      });
    }, 2000);
  };

  // Media pick handler
  const handleMediaPick = (e) => {
    const file = e.target.files[0];
    if (file) {
      setMediaFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setMediaPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Send message submit
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() && !mediaFile) return;

    let mediaUrl = '';

    // If media selected, upload first
    if (mediaFile) {
      try {
        const formData = new FormData();
        formData.append('media', mediaFile);

        const uploadRes = await fetch('/api/messages/media', {
          method: 'POST',
          body: formData
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          mediaUrl = uploadData.mediaUrl;
        }
      } catch (err) {
        console.error('Failed to upload message image:', err);
      }
    }

    if (socket && activePartner) {
      socket.emit('send_message', {
        senderId: currentUser.id,
        receiverId: activePartner.id,
        content: text,
        mediaUrl
      });

      // Clear fields
      setText('');
      setMediaFile(null);
      setMediaPreview('');
      
      // Cancel typing indicator
      setIsTyping(false);
      socket.emit('typing_status', {
        senderId: currentUser.id,
        receiverId: activePartner.id,
        isTyping: false
      });
      
      scrollToBottom();
    }
  };

  const formatTime = (dateString) => {
    const d = new Date(dateString);
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="glass-panel" style={{ 
      display: 'grid', 
      gridTemplateColumns: '320px 1fr', 
      height: 'calc(100vh - 150px)', 
      borderRadius: 'var(--border-radius-md)', 
      overflow: 'hidden' 
    }}>
      
      {/* ==========================================
          CHANNELS / USER LIST PANEL
          ========================================== */}
      <div style={{ 
        borderRight: '1px solid var(--border-color)', 
        background: 'hsla(223, 20%, 10%, 0.4)',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* Panel Header */}
        <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '800' }}>Direct Chats</h2>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Real-time Messaging channels</span>
        </div>

        {/* Partners list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
          {users.map(user => {
            const isOnline = onlineUsers.includes(user.id);
            const isActive = activePartner && activePartner.id === user.id;
            const isTypingNow = partnerTyping[user.id];

            return (
              <button
                key={user.id}
                onClick={() => setActivePartner(user)}
                style={{
                  width: '100%',
                  background: isActive ? 'hsla(225, 15%, 25%, 0.45)' : 'transparent',
                  border: 'none',
                  padding: '12px 14px',
                  borderRadius: 'var(--border-radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  cursor: 'pointer',
                  transition: 'background 0.2s ease',
                  textAlign: 'left',
                  marginBottom: '6px'
                }}
                onMouseEnter={(e) => !isActive && (e.currentTarget.style.background = 'hsla(225, 15%, 25%, 0.2)')}
                onMouseLeave={(e) => !isActive && (e.currentTarget.style.background = 'transparent')}
              >
                {/* Avatar with active indicator */}
                <div style={{ position: 'relative' }}>
                  <img 
                    src={user.avatar} 
                    alt={user.name} 
                    style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  {isOnline ? (
                    <span className="pulse-indicator" style={{
                      position: 'absolute', bottom: '0', right: '0', border: '1.5px solid var(--bg-secondary)', width: '7px', height: '7px'
                    }}></span>
                  ) : (
                    <span style={{
                      position: 'absolute', bottom: '0', right: '0', border: '1.5px solid var(--bg-secondary)', 
                      width: '7px', height: '7px', borderRadius: '50%', background: 'var(--text-dark)'
                    }}></span>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <span style={{ fontSize: '13.5px', fontWeight: '600', color: isActive ? '#fff' : 'var(--text-primary)' }}>
                    {user.name}
                  </span>
                  
                  {isTypingNow ? (
                    <span style={{ fontSize: '11px', color: 'var(--accent-teal)', fontWeight: '500' }}>typing...</span>
                  ) : (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>@{user.username}</span>
                  )}
                </div>

                {isOnline && (
                  <span style={{ fontSize: '9px', fontWeight: '600', color: 'var(--accent-teal)', textTransform: 'uppercase' }}>
                    online
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==========================================
          ACTIVE CONVERSATION CHAT WINDOW
          ========================================== */}
      {activePartner ? (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'transparent' }}>
          
          {/* Chat Window Header */}
          <div style={{ 
            padding: '16px 20px', 
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'hsla(223, 20%, 12%, 0.3)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img 
                src={activePartner.avatar} 
                alt={activePartner.name} 
                style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '14.5px', fontWeight: '700', color: '#fff' }}>{activePartner.name}</span>
                {partnerTyping[activePartner.id] ? (
                  <span style={{ fontSize: '11px', color: 'var(--accent-teal)', fontWeight: '600' }}>typing...</span>
                ) : (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {onlineUsers.includes(activePartner.id) ? 'Online and active' : 'Offline'}
                  </span>
                )}
              </div>
            </div>

            {/* Mock Header Controls */}
            <div style={{ display: 'flex', gap: '14px', color: 'var(--text-muted)' }}>
              <Phone size={18} style={{ cursor: 'pointer' }} />
              <Video size={18} style={{ cursor: 'pointer' }} />
              <MoreVertical size={18} style={{ cursor: 'pointer' }} />
            </div>
          </div>

          {/* Chat Message Window Area */}
          <div style={{ 
            flex: 1, 
            overflowY: 'auto', 
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}>
            {messages.length === 0 ? (
              <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '8px' }}>
                <div style={{ padding: '14px', borderRadius: '50%', background: 'hsla(225, 15%, 25%, 0.3)', color: 'var(--accent-purple)' }}>
                  <Smile size={32} />
                </div>
                <p style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No messages yet. Say hello to {activePartner.name}!</p>
              </div>
            ) : (
              messages.map(msg => {
                const isSentByMe = msg.senderId === currentUser.id;
                
                return (
                  <div 
                    key={msg.id}
                    className="pop-in"
                    style={{ 
                      alignSelf: isSentByMe ? 'flex-end' : 'flex-start',
                      maxWidth: '65%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: isSentByMe ? 'flex-end' : 'flex-start',
                      gap: '4px'
                    }}
                  >
                    {/* Message Bubble */}
                    <div style={{
                      background: isSentByMe ? 'var(--gradient-primary)' : 'hsla(223, 20%, 15%, 0.8)',
                      borderRadius: isSentByMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      padding: '10px 16px',
                      color: '#fff',
                      boxShadow: isSentByMe ? '0 4px 12px hsla(245, 85%, 65%, 0.15)' : 'var(--shadow-sm)',
                      border: isSentByMe ? 'none' : '1px solid var(--border-color)',
                      wordBreak: 'break-word'
                    }}>
                      {/* Media inside message */}
                      {msg.mediaUrl && (
                        <div style={{ borderRadius: '8px', overflow: 'hidden', marginBottom: msg.content ? '8px' : '0', maxW: '240px' }}>
                          <img src={msg.mediaUrl} alt="Shared Attachment" style={{ width: '100%', display: 'block' }} />
                        </div>
                      )}
                      
                      {msg.content && <p style={{ fontSize: '13.5px', lineHeight: 1.4 }}>{msg.content}</p>}
                    </div>

                    {/* Metadata: timestamp & status ticks */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '10px', color: 'var(--text-dark)' }}>{formatTime(msg.createdAt)}</span>
                      {isSentByMe && <CheckCheck size={11} color="var(--accent-teal)" />}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Media Attachments Preview bar */}
          {mediaPreview && (
            <div style={{ 
              padding: '8px 20px', 
              background: 'hsla(223, 20%, 10%, 0.8)', 
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img src={mediaPreview} alt="upload preview" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }} />
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Image ready to send...</span>
              </div>
              <button 
                onClick={() => { setMediaFile(null); setMediaPreview(''); }}
                style={{ background: 'transparent', border: 'none', color: 'var(--accent-pink)', cursor: 'pointer' }}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Chat Form Action Input */}
          <form 
            onSubmit={handleSendMessage}
            style={{ 
              padding: '16px 20px', 
              borderTop: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: 'hsla(223, 20%, 8%, 0.5)'
            }}
          >
            {/* Upload image button */}
            <label style={{ cursor: 'pointer', color: 'var(--text-muted)' }}>
              <ImageIcon size={20} className="hover-purple" style={{ transition: 'color 0.2s' }} />
              <input
                type="file"
                accept="image/*"
                onChange={handleMediaPick}
                style={{ display: 'none' }}
              />
            </label>

            {/* Input field */}
            <input
              type="text"
              value={text}
              onChange={handleInputChange}
              placeholder={`Message ${activePartner.name.split(' ')[0]}...`}
              className="input-field"
              style={{
                borderRadius: 'var(--border-radius-lg)',
                padding: '10px 18px',
                fontSize: '13.5px'
              }}
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={!text.trim() && !mediaFile}
              className="btn-primary"
              style={{ 
                padding: '10px 20px', 
                borderRadius: '9999px',
                flexShrink: 0
              }}
            >
              Send <Send size={13} />
            </button>
          </form>

        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '8px' }}>
          <MessageSquare size={48} color="var(--text-muted)" />
          <p style={{ color: 'var(--text-muted)' }}>Select a channel member to start messaging.</p>
        </div>
      )}

    </div>
  );
}
