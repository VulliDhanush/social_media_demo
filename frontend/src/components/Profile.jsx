import React, { useState, useEffect } from 'react';
import { 
  User, 
  MapPin, 
  Link as LinkIcon, 
  Calendar, 
  Edit3, 
  Grid,
  Heart,
  MessageSquare,
  Plus,
  Check,
  Camera,
  X
} from 'lucide-react';

export default function Profile({ currentUser, activeProfile, onProfileUpdate }) {
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');

  // Fetch full profile info on mount or when activeProfile changes
  useEffect(() => {
    if (!activeProfile) return;
    fetchProfileData();
  }, [activeProfile, currentUser]);

  const fetchProfileData = () => {
    fetch(`/api/users/${activeProfile.id}`)
      .then(res => res.json())
      .then(data => {
        setProfile(data.user);
        setPosts(data.posts);
        setEditName(data.user.name);
        setEditBio(data.user.bio || '');
      })
      .catch(err => console.error('Error fetching profile:', err));
  };

  const handleFollowToggle = async () => {
    if (!profile) return;
    try {
      const res = await fetch(`/api/users/${profile.id}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followerId: currentUser.id })
      });

      if (res.ok) {
        // Refetch profile data to update follow counts
        fetchProfileData();
      }
    } catch (err) {
      console.error('Failed to toggle follow status:', err);
    }
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editName.trim()) return;

    try {
      const formData = new FormData();
      formData.append('name', editName);
      formData.append('bio', editBio);
      
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const res = await fetch(`/api/users/${currentUser.id}`, {
        method: 'PUT',
        body: formData
      });

      if (res.ok) {
        const updatedUser = await res.json();
        setIsEditing(false);
        setAvatarFile(null);
        setAvatarPreview('');
        // Notify parent component to update globally
        onProfileUpdate(updatedUser);
        fetchProfileData();
      }
    } catch (err) {
      console.error('Error updating profile:', err);
    }
  };

  if (!profile) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
        <div className="pulse-indicator"></div>
      </div>
    );
  }

  const isOwnProfile = currentUser.id === profile.id;
  const isFollowing = profile.followers.includes(currentUser.id);

  return (
    <div style={{ maxWidth: '900px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* ==========================================
          PROFILE HEADER CARD
          ========================================== */}
      <div className="glass-panel" style={{ overflow: 'hidden', borderRadius: 'var(--border-radius-md)' }}>
        
        {/* Banner image */}
        <div style={{ 
          height: '200px', 
          background: `url(${profile.banner || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80'})`, 
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          borderBottom: '1px solid var(--border-color)'
        }} />

        {/* Profile Details Container */}
        <div style={{ padding: '24px', position: 'relative', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Avatar positioning overlap */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '-80px', marginBottom: '8px' }}>
            <div style={{ position: 'relative' }}>
              <img 
                src={profile.avatar} 
                alt={profile.name} 
                style={{ 
                  width: '110px', 
                  height: '110px', 
                  borderRadius: '50%', 
                  objectFit: 'cover',
                  border: '4px solid var(--bg-secondary)',
                  boxShadow: 'var(--shadow-md)'
                }}
              />
            </div>

            {/* Profile Action Buttons */}
            <div>
              {isOwnProfile ? (
                <button 
                  onClick={() => setIsEditing(true)}
                  className="btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px' }}
                >
                  <Edit3 size={15} /> Edit Profile
                </button>
              ) : (
                <button 
                  onClick={handleFollowToggle}
                  className="btn-primary"
                  style={{ 
                    background: isFollowing ? 'transparent' : 'var(--gradient-primary)',
                    border: isFollowing ? '1px solid var(--border-color)' : 'none',
                    boxShadow: isFollowing ? 'none' : '0 4px 15px hsla(245, 85%, 65%, 0.3)',
                    padding: '8px 22px',
                    fontSize: '13.5px'
                  }}
                >
                  {isFollowing ? (
                    <><Check size={14} /> Following</>
                  ) : (
                    <><Plus size={14} /> Follow</>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* User metadata titles */}
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: '800', lineHeight: 1.2 }}>{profile.name}</h1>
            <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>@{profile.username}</span>
          </div>

          {/* Biography text */}
          {profile.bio && (
            <p style={{ fontSize: '14.5px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', maxWidth: '600px' }}>
              {profile.bio}
            </p>
          )}

          {/* Social Stats list */}
          <div style={{ 
            display: 'flex', 
            gap: '24px', 
            borderTop: '1px solid var(--border-color)', 
            paddingTop: '16px',
            marginTop: '8px'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>{posts.length}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Posts</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>{profile.followers.length}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Followers</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>{profile.following.length}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Following</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '18px', fontWeight: '800', color: '#fff' }}>{profile.likesReceived || 0}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Likes</span>
            </div>
          </div>

        </div>
      </div>

      {/* ==========================================
          POST GALLERY VIEW
          ========================================== */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)' }}>
          <Grid size={18} />
          <span style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px' }}>POSTS</span>
        </div>

        {posts.length === 0 ? (
          <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', borderRadius: 'var(--border-radius-md)' }}>
            No posts published by this account yet.
          </div>
        ) : (
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', 
            gap: '16px' 
          }}>
            {posts.map(post => (
              <div 
                key={post.id} 
                className="glass-panel pop-in" 
                style={{ 
                  borderRadius: 'var(--border-radius-md)', 
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  height: '320px'
                }}
              >
                {/* Image or empty gradient background */}
                {post.mediaUrl ? (
                  <div style={{ height: '180px', overflow: 'hidden' }}>
                    <img 
                      src={post.mediaUrl} 
                      alt="Post attachment" 
                      style={{ width: '100%', height: '180px', objectFit: 'cover' }}
                    />
                  </div>
                ) : (
                  <div style={{ 
                    height: '180px', 
                    background: 'linear-gradient(135deg, hsla(245, 85%, 65%, 0.15), hsla(330, 90%, 65%, 0.15))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '20px',
                    textAlign: 'center',
                    borderBottom: '1px solid var(--border-color)'
                  }}>
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      "{post.content}"
                    </p>
                  </div>
                )}

                {/* Content Details */}
                <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  {post.mediaUrl ? (
                    <p style={{ 
                      fontSize: '12.5px', 
                      color: 'var(--text-primary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      marginBottom: '10px'
                    }}>
                      {post.content}
                    </p>
                  ) : (
                    <span style={{ fontSize: '11px', color: 'var(--accent-purple)', fontWeight: 'bold' }}>TEXT UPDATE</span>
                  )}

                  <div style={{ 
                    display: 'flex', 
                    gap: '12px', 
                    borderTop: '1px solid var(--border-color)', 
                    paddingTop: '10px',
                    color: 'var(--text-muted)',
                    fontSize: '12px'
                  }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Heart size={14} fill="var(--accent-pink)" color="var(--accent-pink)" /> {post.likes.length}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MessageSquare size={14} /> {post.commentsCount}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==========================================
          EDIT PROFILE DIALOG/MODAL
          ========================================== */}
      {isEditing && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '24px'
        }}>
          <div className="glass-panel pop-in" style={{
            background: 'var(--bg-secondary)',
            maxWidth: '480px',
            width: '100%',
            padding: '24px',
            borderRadius: 'var(--border-radius-md)',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '18px', fontWeight: '800' }}>Edit Your Profile</h2>
              <button 
                onClick={() => { setIsEditing(false); setAvatarPreview(''); setAvatarFile(null); }}
                style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              
              {/* Avatar upload sector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ position: 'relative' }}>
                  <img 
                    src={avatarPreview || profile.avatar} 
                    alt="avatar preview" 
                    style={{ width: '70px', height: '70px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <label style={{
                    position: 'absolute', bottom: 0, right: 0, background: 'var(--accent-purple)',
                    borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', color: '#fff', cursor: 'pointer', boxShadow: 'var(--shadow-sm)'
                  }}>
                    <Camera size={12} />
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleAvatarChange} 
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>Change profile image</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Square aspect ratios work best</span>
                </div>
              </div>

              {/* Form Input fields */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>DISPLAY NAME</label>
                <input 
                  type="text" 
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="input-field" 
                  required
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--text-muted)' }}>BIOGRAPHY</label>
                <textarea 
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="input-field" 
                  style={{ minHeight: '100px', resize: 'none' }}
                />
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                <button 
                  type="button" 
                  onClick={() => { setIsEditing(false); setAvatarPreview(''); setAvatarFile(null); }}
                  className="btn-secondary"
                  style={{ padding: '8px 20px', fontSize: '13px' }}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-primary"
                  style={{ padding: '8px 22px', fontSize: '13px' }}
                >
                  Save Changes
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
