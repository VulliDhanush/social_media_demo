import React, { useState, useEffect } from 'react';
import { 
  Heart, 
  MessageCircle, 
  Send, 
  Image as ImageIcon, 
  Upload, 
  X,
  Smile
} from 'lucide-react';

export default function Feed({ currentUser, onlineUsers, socket }) {
  const [posts, setPosts] = useState([]);
  const [newPostContent, setNewPostContent] = useState('');
  const [selectedPresetImage, setSelectedPresetImage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  
  // Track comments view for specific post ID
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState(null);
  const [commentsMap, setCommentsMap] = useState({}); // { [postId]: commentsArray }
  const [newCommentText, setNewCommentText] = useState('');
  const [likedPostsAnim, setLikedPostsAnim] = useState({}); // { [postId]: boolean } to trigger CSS heart animation

  const presets = [
    { name: 'Gradient Art', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80' },
    { name: 'Workspace', url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&auto=format&fit=crop&q=80' },
    { name: 'Developer Desk', url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80' },
    { name: 'Neon Colors', url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=600&auto=format&fit=crop&q=80' }
  ];

  // 1. Fetch posts feed on mount
  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = () => {
    fetch('/api/posts')
      .then(res => res.json())
      .then(data => setPosts(data))
      .catch(err => console.error('Error fetching posts:', err));
  };

  // 2. Handle file picker selection
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setSelectedPresetImage(''); // clear preset if uploading file
      
      const reader = new FileReader();
      reader.onloadend = () => {
        setFilePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // 3. Create post submit
  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPostContent.trim() && !selectedFile && !selectedPresetImage) return;

    try {
      const formData = new FormData();
      formData.append('userId', currentUser.id);
      formData.append('content', newPostContent);

      if (selectedFile) {
        formData.append('media', selectedFile);
      } else if (selectedPresetImage) {
        formData.append('presetMediaUrl', selectedPresetImage);
      }

      const res = await fetch('/api/posts', {
        method: 'POST',
        body: formData // Content-Type is set automatically by browser for FormData
      });

      if (res.ok) {
        setNewPostContent('');
        setSelectedFile(null);
        setFilePreview('');
        setSelectedPresetImage('');
        fetchPosts(); // Reload posts
      }
    } catch (err) {
      console.error('Error creating post:', err);
    }
  };

  // 4. Like / Unlike Post
  const handleLikePost = async (postId) => {
    try {
      // Trigger local popup animation state
      setLikedPostsAnim(prev => ({ ...prev, [postId]: true }));
      setTimeout(() => {
        setLikedPostsAnim(prev => ({ ...prev, [postId]: false }));
      }, 400);

      const res = await fetch(`/api/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id })
      });

      if (res.ok) {
        const data = await res.json();
        // Update posts state locally
        setPosts(prev => prev.map(p => p.id === postId ? data.post : p));
      }
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  // 5. Expand comments section
  const handleToggleComments = async (postId) => {
    if (expandedCommentsPostId === postId) {
      setExpandedCommentsPostId(null);
      return;
    }

    setExpandedCommentsPostId(postId);
    
    // Fetch comments
    try {
      const res = await fetch(`/api/posts/${postId}/comments`);
      if (res.ok) {
        const commentsData = await res.json();
        setCommentsMap(prev => ({ ...prev, [postId]: commentsData }));
      }
    } catch (err) {
      console.error('Error fetching comments:', err);
    }
  };

  // 6. Post a Comment
  const handleSendComment = async (e, postId) => {
    e.preventDefault();
    if (!newCommentText.trim()) return;

    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          content: newCommentText
        })
      });

      if (res.ok) {
        const data = await res.json();
        // Append new comment to map
        setCommentsMap(prev => ({
          ...prev,
          [postId]: [...(prev[postId] || []), data.comment]
        }));
        
        // Update post comment counter locally
        setPosts(prev => prev.map(p => p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p));
        setNewCommentText('');
      }
    } catch (err) {
      console.error('Error adding comment:', err);
    }
  };

  const formatDate = (dateString) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '24px', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>
      
      {/* ==========================================
          POSTS FEED COLUMN
          ========================================== */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Post Creator Panel */}
        <div className="glass-panel" style={{ padding: '20px', borderRadius: 'var(--border-radius-md)' }}>
          <form onSubmit={handleCreatePost} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <img 
                src={currentUser.avatar} 
                alt={currentUser.name} 
                style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
              />
              <textarea
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                placeholder={`What's on your mind, ${currentUser.name.split(' ')[0]}?`}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  resize: 'none',
                  fontSize: '15px',
                  fontFamily: 'var(--font-body)',
                  outline: 'none',
                  minHeight: '80px'
                }}
              />
            </div>

            {/* Media Preview (Uploaded File or Selected Preset) */}
            {filePreview && (
              <div style={{ position: 'relative', borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', maxHeight: '300px' }}>
                <img src={filePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button 
                  type="button" 
                  onClick={() => { setSelectedFile(null); setFilePreview(''); }}
                  style={{
                    position: 'absolute', top: '10px', right: '10px', background: 'rgba(0,0,0,0.6)', border: 'none',
                    borderRadius: '50%', width: '30px', height: '30px', color: '#fff', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {selectedPresetImage && !filePreview && (
              <div style={{ position: 'relative', borderRadius: 'var(--border-radius-sm)', overflow: 'hidden', maxHeight: '300px' }}>
                <img src={selectedPresetImage} alt="Preset Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button 
                  type="button" 
                  onClick={() => setSelectedPresetImage('')}
                  style={{
                    position: 'absolute', top: '10px', right: '10px', background: 'rgba(0,0,0,0.6)', border: 'none',
                    borderRadius: '50%', width: '30px', height: '30px', color: '#fff', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* Presets Selection Drawers */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid var(--border-color)', paddingTop: '14px' }}>
              <div style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--text-muted)' }}>OR SELECT A PRESET GRAPHIC:</div>
              <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '6px' }}>
                {presets.map(preset => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setSelectedPresetImage(preset.url);
                      setSelectedFile(null);
                      setFilePreview('');
                    }}
                    style={{
                      border: selectedPresetImage === preset.url ? '2px solid var(--accent-purple)' : '1px solid var(--border-color)',
                      background: 'var(--bg-secondary)',
                      borderRadius: 'var(--border-radius-sm)',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      flexShrink: 0
                    }}
                  >
                    <div style={{ width: '20px', height: '20px', borderRadius: '4px', background: `url(${preset.url})`, backgroundSize: 'cover' }} />
                    <span style={{ fontSize: '11px', color: '#fff' }}>{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Actions Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <label style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)' }}>
                  <ImageIcon size={18} color="var(--accent-purple)" />
                  <span style={{ fontSize: '13px' }}>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={!newPostContent.trim() && !selectedFile && !selectedPresetImage}
                className="btn-primary"
                style={{ padding: '8px 20px', fontSize: '13px' }}
              >
                Publish Post <Send size={14} />
              </button>
            </div>
          </form>
        </div>

        {/* Posts Feed */}
        {posts.map(post => {
          const isLiked = post.likes.includes(currentUser.id);
          const isCommentsExpanded = expandedCommentsPostId === post.id;
          const postComments = commentsMap[post.id] || [];

          return (
            <div 
              key={post.id} 
              className="glass-panel pop-in" 
              style={{ 
                padding: '20px', 
                borderRadius: 'var(--border-radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <img 
                    src={post.userAvatar} 
                    alt={post.username} 
                    style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '14px', fontWeight: '600', color: '#fff' }}>@{post.username}</span>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{formatDate(post.createdAt)}</span>
                  </div>
                </div>
              </div>

              {/* Content text */}
              <p style={{ fontSize: '14px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                {post.content}
              </p>

              {/* Content media image if exists */}
              {post.mediaUrl && (
                <div style={{ 
                  borderRadius: 'var(--border-radius-sm)', 
                  overflow: 'hidden', 
                  maxHeight: '400px',
                  border: '1px solid var(--border-color)',
                  background: '#000'
                }}>
                  <img 
                    src={post.mediaUrl} 
                    alt="Post Media" 
                    style={{ width: '100%', maxHeight: '400px', objectFit: 'contain', display: 'block' }}
                  />
                </div>
              )}

              {/* Engagement Stats Bar */}
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '18px', 
                borderTop: '1px solid var(--border-color)', 
                paddingTop: '12px' 
              }}>
                <button
                  onClick={() => handleLikePost(post.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: isLiked ? 'var(--accent-pink)' : 'var(--text-muted)',
                    transition: 'color 0.2s ease',
                    outline: 'none'
                  }}
                >
                  <Heart 
                    size={18} 
                    fill={isLiked ? 'var(--accent-pink)' : 'transparent'} 
                    className={likedPostsAnim[post.id] ? 'heart-animated' : ''}
                  />
                  <span style={{ fontSize: '13px', fontWeight: '500' }}>{post.likes.length}</span>
                </button>

                <button
                  onClick={() => handleToggleComments(post.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: isCommentsExpanded ? 'var(--accent-purple)' : 'var(--text-muted)',
                    transition: 'color 0.2s ease',
                    outline: 'none'
                  }}
                >
                  <MessageCircle size={18} />
                  <span style={{ fontSize: '13px', fontWeight: '500' }}>{post.commentsCount}</span>
                </button>
              </div>

              {/* Expanded Comments Panel */}
              {isCommentsExpanded && (
                <div className="pop-in" style={{ 
                  borderTop: '1px solid var(--border-color)', 
                  paddingTop: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  {/* Comments list */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxH: '250px', overflowY: 'auto' }}>
                    {postComments.length === 0 ? (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '10px 0' }}>
                        No comments yet. Be the first to share your thoughts!
                      </div>
                    ) : (
                      postComments.map(comment => (
                        <div key={comment.id} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                          <img 
                            src={comment.userAvatar} 
                            alt={comment.username} 
                            style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover', marginTop: '2px' }}
                          />
                          <div style={{ 
                            background: 'hsla(223, 20%, 10%, 0.5)', 
                            borderRadius: 'var(--border-radius-sm)',
                            padding: '8px 12px',
                            flex: 1
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '2px' }}>
                              <span style={{ fontSize: '12px', fontWeight: '600', color: '#fff' }}>@{comment.username}</span>
                              <span style={{ fontSize: '10px', color: 'var(--text-dark)' }}>{formatDate(comment.createdAt)}</span>
                            </div>
                            <p style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
                              {comment.content}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add comment form */}
                  <form onSubmit={(e) => handleSendComment(e, post.id)} style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <input
                      type="text"
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="Write a comment..."
                      className="input-field"
                      style={{ padding: '8px 12px', borderRadius: 'var(--border-radius-sm)', fontSize: '13px' }}
                    />
                    <button
                      type="submit"
                      disabled={!newCommentText.trim()}
                      className="btn-primary"
                      style={{ padding: '8px 16px', borderRadius: 'var(--border-radius-sm)' }}
                    >
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

            </div>
          );
        })}

      </div>

      {/* ==========================================
          SIDEBAR: RECOMMENDED USERS / ACTIVE LIST
          ========================================== */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Active Accounts Panel */}
        <div className="glass-panel" style={{ padding: '16px', borderRadius: 'var(--border-radius-md)' }}>
          <h3 style={{ fontSize: '13px', fontWeight: 'bold', color: 'var(--text-muted)', letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: '12px' }}>
            Active Team Members
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {onlineUsers.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Nobody online.</div>
            ) : (
              // Display who is online
              onlineUsers.map(onlineId => {
                // Find user info
                return (
                  <div key={onlineId} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ position: 'relative' }}>
                      {/* Placeholder or real avatar if available */}
                      <span className="pulse-indicator" style={{
                        position: 'absolute', bottom: '0', right: '0', zIndex: 1, border: '1.5px solid var(--bg-secondary)'
                      }}></span>
                      <div style={{ 
                        width: '28px', height: '28px', borderRadius: '50%', background: 'var(--accent-purple)', 
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', color: '#fff', fontWeight: 'bold'
                      }}>
                        {onlineId.substring(0, 2).toUpperCase()}
                      </div>
                    </div>
                    <span style={{ fontSize: '12.5px', fontWeight: '500', color: '#fff' }}>
                      User ID: {onlineId}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Creative Mockup Note */}
        <div className="glass-panel" style={{ 
          padding: '16px', 
          borderRadius: 'var(--border-radius-md)', 
          background: 'linear-gradient(135deg, hsla(245, 85%, 65%, 0.1), hsla(330, 90%, 65%, 0.1))',
          borderColor: 'hsla(245, 85%, 65%, 0.2)'
        }}>
          <h4 style={{ fontSize: '12px', color: '#fff', fontWeight: 'bold', marginBottom: '6px' }}>💡 Testing Real-Time Feeds</h4>
          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Open this application in a separate browser window and select a different account from the user switcher. You can comment and like between tabs and watch notifications update immediately!
          </p>
        </div>

      </div>

    </div>
  );
}
