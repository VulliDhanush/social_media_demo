import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  MessageCircle, 
  ThumbsUp, 
  FolderHeart,
  Share2
} from 'lucide-react';

export default function Analytics() {
  const [analyticsData, setAnalyticsData] = useState(null);
  const [activeTooltip, setActiveTooltip] = useState(null); // { chartType, index, x, y, label, val }
  const [hoveredSegment, setHoveredSegment] = useState(null); // for doughnut segment focus

  // 1. Fetch analytics stats
  useEffect(() => {
    fetch('/api/analytics')
      .then(res => res.json())
      .then(data => setAnalyticsData(data))
      .catch(err => console.error('Failed to load analytics:', err));
  }, []);

  if (!analyticsData) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
        <div className="pulse-indicator"></div>
      </div>
    );
  }

  const { history, live } = analyticsData;

  // ==========================================
  // CHART 1: LINE CHART CALCULATIONS (VIEWS OVER TIME)
  // ==========================================
  const svgWidth = 550;
  const svgHeight = 220;
  const paddingX = 40;
  const paddingY = 30;

  const viewsArray = history.map(h => h.views);
  const maxViews = Math.max(...viewsArray) || 1000;
  const minViews = Math.min(...viewsArray) || 0;
  const viewsRange = maxViews - minViews || 1;

  // Map indexes to X, Y coordinates
  const linePoints = history.map((item, index) => {
    const x = paddingX + (index * (svgWidth - 2 * paddingX)) / (history.length - 1);
    const y = svgHeight - paddingY - ((item.views - minViews) * (svgHeight - 2 * paddingY)) / viewsRange;
    return { x, y, item, index };
  });

  // Construct SVG Path (Line)
  const pathD = linePoints.reduce((acc, pt, idx) => {
    return idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`;
  }, '');

  // Construct Area Path (Gradients Fill under the Line)
  const areaD = linePoints.length > 0 
    ? `${pathD} L ${linePoints[linePoints.length - 1].x} ${svgHeight - paddingY} L ${linePoints[0].x} ${svgHeight - paddingY} Z`
    : '';


  // ==========================================
  // CHART 2: BAR CHART CALCULATIONS (LIKES & COMMENTS)
  // ==========================================
  const barChartWidth = 550;
  const barChartHeight = 220;
  
  const interactionMax = Math.max(...history.map(h => Math.max(h.likes, h.comments))) || 100;
  
  // Calculate bars positioning
  const barGroups = history.map((item, index) => {
    const xGroup = paddingX + (index * (barChartWidth - 2 * paddingX)) / (history.length - 1);
    
    // Scale heights
    const likesHeight = (item.likes * (barChartHeight - 2 * paddingY)) / interactionMax;
    const commentsHeight = (item.comments * (barChartHeight - 2 * paddingY)) / interactionMax;
    
    return {
      xGroup,
      likesHeight,
      commentsHeight,
      item,
      index
    };
  });


  // ==========================================
  // CHART 3: DOUGHNUT CHART (POST CONTENT DISTRIBUTION)
  // ==========================================
  // Assume: 60% Media posts, 40% Text posts based on sample data
  const textPostsCount = 3;
  const mediaPostsCount = 4;
  const totalPosts = textPostsCount + mediaPostsCount;
  
  const textPercent = Math.round((textPostsCount / totalPosts) * 100);
  const mediaPercent = Math.round((mediaPostsCount / totalPosts) * 100);

  // Doughnut parameters
  const r = 50;
  const circ = 2 * Math.PI * r; // 314.16
  const mediaDashoffset = circ - (mediaPercent / 100) * circ;
  const textDashoffset = circ - (textPercent / 100) * circ;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: '1200px', width: '100%', margin: '0 auto' }}>
      
      {/* ==========================================
          ANALYTICS SUMMARY HERO HEADER
          ========================================== */}
      <div>
        <h2 style={{ fontSize: '22px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <TrendingUp color="var(--accent-purple)" /> Real-Time Engagement Analytics
        </h2>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Aggregated and live Redis notification database transactions
        </span>
      </div>

      {/* Live Stats Counters */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
        gap: '16px' 
      }}>
        {[
          { label: 'Total Posts', value: live.totalPosts, icon: <FolderHeart size={20} color="var(--accent-purple)" /> },
          { label: 'Likes Received', value: live.totalLikes, icon: <ThumbsUp size={20} color="var(--accent-pink)" /> },
          { label: 'Comments Count', value: live.totalComments, icon: <MessageCircle size={20} color="var(--accent-teal)" /> },
          { label: 'Messages Sent', value: live.totalMessages, icon: <Share2 size={20} color="var(--accent-orange)" /> },
          { label: 'Total Connections', value: live.totalUsers, icon: <Users size={20} color="hsl(210, 90%, 55%)" /> }
        ].map(stat => (
          <div 
            key={stat.label} 
            className="glass-panel pop-in" 
            style={{ 
              padding: '16px 20px', 
              borderRadius: 'var(--border-radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: '600' }}>
                {stat.label}
              </span>
              <span style={{ fontSize: '26px', fontWeight: '800', color: '#fff', lineHeight: 1.1 }}>
                {stat.value}
              </span>
            </div>
            <div style={{ padding: '10px', borderRadius: '12px', background: 'hsla(225, 15%, 25%, 0.3)' }}>
              {stat.icon}
            </div>
          </div>
        ))}
      </div>

      {/* ==========================================
          VISUALIZATION CHARTS GRID
          ========================================== */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(480px, 1fr))', 
        gap: '24px' 
      }}>
        
        {/* Chart 1: Daily View Traffic (Line Chart) */}
        <div className="glass-panel" style={{ padding: '20px', position: 'relative', minHeight: '320px' }}>
          <div style={{ marginBottom: '16px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 'bold' }}>Daily Traffic Trend (Views)</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Historical daily impression logs</span>
          </div>

          <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
              <defs>
                {/* Area Gradient Fill */}
                <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-purple)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="var(--accent-purple)" stopOpacity="0" />
                </linearGradient>
                {/* Line Gradient */}
                <linearGradient id="lineGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--accent-purple)" />
                  <stop offset="100%" stopColor="var(--accent-pink)" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                const y = paddingY + pct * (svgHeight - 2 * paddingY);
                return (
                  <line 
                    key={i} 
                    x1={paddingX} 
                    y1={y} 
                    x2={svgWidth - paddingX} 
                    y2={y} 
                    stroke="var(--border-color)" 
                    strokeWidth="1" 
                    strokeDasharray="4 4" 
                  />
                );
              })}

              {/* Gradient Area Fill under Path */}
              {areaD && <path d={areaD} fill="url(#areaGradient)" />}

              {/* Line path drawing */}
              {pathD && (
                <path 
                  d={pathD} 
                  fill="none" 
                  stroke="url(#lineGradient)" 
                  strokeWidth="3.5" 
                  strokeLinecap="round"
                  className="chart-line"
                />
              )}

              {/* X Axis Date Labels */}
              {linePoints.map((pt, i) => (
                <text 
                  key={i} 
                  x={pt.x} 
                  y={svgHeight - 10} 
                  fill="var(--text-dark)" 
                  fontSize="9.5" 
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {pt.item.date.split('-').slice(1).join('/')}
                </text>
              ))}

              {/* Y Axis Value Labels */}
              <text x={paddingX - 10} y={paddingY + 4} fill="var(--text-dark)" fontSize="9" textAnchor="end">{maxViews}</text>
              <text x={paddingX - 10} y={svgHeight - paddingY + 4} fill="var(--text-dark)" fontSize="9" textAnchor="end">{minViews}</text>

              {/* Interactive Hover Data Points */}
              {linePoints.map((pt, i) => (
                <g key={i}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="5"
                    fill="var(--bg-secondary)"
                    stroke="var(--accent-purple)"
                    strokeWidth="3.5"
                    style={{ cursor: 'pointer', transition: 'r 0.2s' }}
                    onMouseEnter={() => setActiveTooltip({
                      chartType: 'line',
                      index: i,
                      x: pt.x,
                      y: pt.y - 12,
                      label: pt.item.date,
                      val: `${pt.item.views} Views`
                    })}
                    onMouseLeave={() => setActiveTooltip(null)}
                  />
                </g>
              ))}
            </svg>

            {/* Custom Tooltip Render */}
            {activeTooltip && activeTooltip.chartType === 'line' && (
              <div 
                className="glass-panel pop-in"
                style={{
                  position: 'absolute',
                  left: `${(activeTooltip.x / svgWidth) * 100}%`,
                  top: `${(activeTooltip.y / svgHeight) * 100 - 15}%`,
                  transform: 'translate(-50%, -50%)',
                  background: 'hsla(223, 20%, 10%, 0.95)',
                  padding: '6px 12px',
                  borderRadius: 'var(--border-radius-sm)',
                  fontSize: '11px',
                  border: '1px solid var(--accent-purple)',
                  boxShadow: 'var(--shadow-glow)',
                  pointerEvents: 'none',
                  zIndex: 10,
                  whiteSpace: 'nowrap'
                }}
              >
                <div style={{ color: 'var(--text-muted)' }}>{activeTooltip.label}</div>
                <div style={{ fontWeight: 'bold', color: '#fff' }}>{activeTooltip.val}</div>
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Interaction Levels (Bar Chart) */}
        <div className="glass-panel" style={{ padding: '20px', position: 'relative', minHeight: '320px' }}>
          <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 'bold' }}>Engagement Distribution</h3>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Likes vs. Comments counts per day</span>
            </div>
            {/* Legend */}
            <div style={{ display: 'flex', gap: '12px', fontSize: '11px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                <span style={{ width: '8px', height: '8px', background: 'var(--accent-pink)', borderRadius: '2px' }}></span> Likes
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-muted)' }}>
                <span style={{ width: '8px', height: '8px', background: 'var(--accent-teal)', borderRadius: '2px' }}></span> Comments
              </span>
            </div>
          </div>

          <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center' }}>
            <svg viewBox={`0 0 ${barChartWidth} ${barChartHeight}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
              
              {/* Horizontal Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
                const y = paddingY + pct * (barChartHeight - 2 * paddingY);
                return (
                  <line 
                    key={i} 
                    x1={paddingX} 
                    y1={y} 
                    x2={barChartWidth - paddingX} 
                    y2={y} 
                    stroke="var(--border-color)" 
                    strokeWidth="1" 
                    strokeDasharray="4 4" 
                  />
                );
              })}

              {/* Rendering Bar Columns */}
              {barGroups.map((group, i) => {
                const barWidth = 10;
                const likesX = group.xGroup - barWidth - 2;
                const commentsX = group.xGroup + 2;
                const baseLineY = barChartHeight - paddingY;

                return (
                  <g key={i}>
                    {/* Likes Bar */}
                    <rect
                      x={likesX}
                      y={baseLineY - group.likesHeight}
                      width={barWidth}
                      height={group.likesHeight}
                      fill="var(--accent-pink)"
                      rx="3"
                      className="chart-bar"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setActiveTooltip({
                        chartType: 'bar',
                        index: i,
                        x: likesX + barWidth / 2,
                        y: baseLineY - group.likesHeight - 12,
                        label: `${group.item.date}`,
                        val: `${group.item.likes} Likes`
                      })}
                      onMouseLeave={() => setActiveTooltip(null)}
                    />

                    {/* Comments Bar */}
                    <rect
                      x={commentsX}
                      y={baseLineY - group.commentsHeight}
                      width={barWidth}
                      height={group.commentsHeight}
                      fill="var(--accent-teal)"
                      rx="3"
                      className="chart-bar"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setActiveTooltip({
                        chartType: 'bar',
                        index: i,
                        x: commentsX + barWidth / 2,
                        y: baseLineY - group.commentsHeight - 12,
                        label: `${group.item.date}`,
                        val: `${group.item.comments} Comments`
                      })}
                      onMouseLeave={() => setActiveTooltip(null)}
                    />
                  </g>
                );
              })}

              {/* X Axis Date Labels */}
              {barGroups.map((group, i) => (
                <text 
                  key={i} 
                  x={group.xGroup} 
                  y={barChartHeight - 10} 
                  fill="var(--text-dark)" 
                  fontSize="9.5" 
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {group.item.date.split('-').slice(1).join('/')}
                </text>
              ))}

              {/* Y Axis Value Labels */}
              <text x={paddingX - 10} y={paddingY + 4} fill="var(--text-dark)" fontSize="9" textAnchor="end">{interactionMax}</text>
              <text x={paddingX - 10} y={barChartHeight - paddingY + 4} fill="var(--text-dark)" fontSize="9" textAnchor="end">0</text>

            </svg>

            {/* Custom Tooltip Render */}
            {activeTooltip && activeTooltip.chartType === 'bar' && (
              <div 
                className="glass-panel pop-in"
                style={{
                  position: 'absolute',
                  left: `${(activeTooltip.x / barChartWidth) * 100}%`,
                  top: `${(activeTooltip.y / barChartHeight) * 100 - 15}%`,
                  transform: 'translate(-50%, -50%)',
                  background: 'hsla(223, 20%, 10%, 0.95)',
                  padding: '6px 12px',
                  borderRadius: 'var(--border-radius-sm)',
                  fontSize: '11px',
                  border: '1px solid var(--accent-purple)',
                  boxShadow: 'var(--shadow-glow)',
                  pointerEvents: 'none',
                  zIndex: 10,
                  whiteSpace: 'nowrap'
                }}
              >
                <div style={{ color: 'var(--text-muted)' }}>{activeTooltip.label}</div>
                <div style={{ fontWeight: 'bold', color: '#fff' }}>{activeTooltip.val}</div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ==========================================
          THIRD ROW: CONTENT DOUGHNUT & USER WORKLOAD
          ========================================== */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1.6fr', 
        gap: '24px' 
      }}>
        
        {/* Doughnut Content Distribution */}
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 'bold' }}>Content Breakdown</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Distribution of Media vs. Text Posts</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', flex: 1, padding: '10px 0' }}>
            
            {/* SVG circular Donut Chart */}
            <div style={{ position: 'relative', width: '130px', height: '130px' }}>
              <svg viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)', width: '100%', height: '100%' }}>
                {/* Background Ring */}
                <circle 
                  cx="60" 
                  cy="60" 
                  r={r} 
                  fill="transparent" 
                  stroke="var(--border-color)" 
                  strokeWidth="14" 
                />
                
                {/* Segment 1: Media Posts (Purple) */}
                <circle 
                  cx="60" 
                  cy="60" 
                  r={r} 
                  fill="transparent" 
                  stroke="var(--accent-purple)" 
                  strokeWidth="14" 
                  strokeDasharray={circ} 
                  strokeDashoffset={mediaDashoffset}
                  className="chart-donut-segment"
                  style={{ 
                    cursor: 'pointer',
                    transition: 'stroke-width 0.2s',
                    strokeWidth: hoveredSegment === 'media' ? 17 : 14
                  }}
                  onMouseEnter={() => setHoveredSegment('media')}
                  onMouseLeave={() => setHoveredSegment(null)}
                />

                {/* Segment 2: Text Posts (Pink) */}
                <circle 
                  cx="60" 
                  cy="60" 
                  r={r} 
                  fill="transparent" 
                  stroke="var(--accent-pink)" 
                  strokeWidth="14" 
                  strokeDasharray={circ} 
                  strokeDashoffset={circ} // start from end
                  // Shift starting point of second segment to end of first segment
                  transform={`rotate(${(mediaPercent / 100) * 360} 60 60)`}
                  strokeDashoffset-offset={textDashoffset}
                  style={{ 
                    strokeDashoffset: textDashoffset,
                    cursor: 'pointer',
                    transition: 'stroke-width 0.2s',
                    strokeWidth: hoveredSegment === 'text' ? 17 : 14
                  }}
                  onMouseEnter={() => setHoveredSegment('text')}
                  onMouseLeave={() => setHoveredSegment(null)}
                />
              </svg>
              
              {/* Inner Center Label */}
              <div style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center'
              }}>
                <span style={{ fontSize: '20px', fontWeight: '800', color: '#fff', lineHeight: 1 }}>{totalPosts}</span>
                <span style={{ fontSize: '9px', display: 'block', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Posts</span>
              </div>
            </div>

            {/* Legends & Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px', 
                  padding: '6px 12px',
                  borderRadius: 'var(--border-radius-sm)',
                  background: hoveredSegment === 'media' ? 'hsla(245, 85%, 65%, 0.1)' : 'transparent',
                  transition: 'background 0.2s'
                }}
              >
                <span style={{ width: '10px', height: '10px', background: 'var(--accent-purple)', borderRadius: '50%' }}></span>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '12px', color: '#fff', fontWeight: '600' }}>Media & Image</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{mediaPercent}% ({mediaPostsCount} posts)</span>
                </div>
              </div>

              <div 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px',
                  padding: '6px 12px',
                  borderRadius: 'var(--border-radius-sm)',
                  background: hoveredSegment === 'text' ? 'hsla(330, 90%, 65%, 0.1)' : 'transparent',
                  transition: 'background 0.2s'
                }}
              >
                <span style={{ width: '10px', height: '10px', background: 'var(--accent-pink)', borderRadius: '50%' }}></span>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '12px', color: '#fff', fontWeight: '600' }}>Text Update</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{textPercent}% ({textPostsCount} posts)</span>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* User Engagement Performance Board */}
        <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 'bold' }}>Engagement Benchmarks</h3>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Activity targets and health status</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', flex: 1, justifyContent: 'center' }}>
            {[
              { label: 'Weekly Active Users Reach', percentage: 88, color: 'var(--accent-purple)' },
              { label: 'Interaction Response Rate', percentage: 76, color: 'var(--accent-pink)' },
              { label: 'Socket/Notification Uptime', percentage: 100, color: 'var(--accent-teal)' }
            ].map(progress => (
              <div key={progress.label} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                  <span style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{progress.label}</span>
                  <span style={{ fontWeight: '700', color: '#fff' }}>{progress.percentage}%</span>
                </div>
                {/* Progress bar container */}
                <div style={{ width: '100%', height: '8px', background: 'var(--border-color)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ 
                    width: `${progress.percentage}%`, 
                    height: '100%', 
                    background: progress.color, 
                    borderRadius: '4px',
                    boxShadow: `0 0 10px ${progress.color}` 
                  }}></div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}
