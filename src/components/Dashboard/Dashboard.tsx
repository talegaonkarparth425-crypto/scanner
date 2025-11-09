import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { 
  Shield, 
  Activity, 
  Bug, 
  TrendingUp, 
  Clock, 
  AlertTriangle, 
  Layers,
  Zap,
  FileText,
  Loader2,
  GitPullRequest,
  CheckCircle, // Using this for completed scans
} from 'lucide-react';
import { motion } from 'framer-motion';

// --- Helper Functions for Colors (Refined for professionalism) ---
const getSeverityColor = (severity: string) => {
  const colors: Record<string, string> = {
    critical: 'text-red-400',
    high: 'text-orange-400',
    medium: 'text-yellow-400',
    low: 'text-emerald-400',
    info: 'text-cyan-400'
  };
  return colors[severity?.toLowerCase()] || 'text-slate-400';
};

// Subtle background/border colors for status tags
const getStatusColor = (status: string) => {
  const colors: Record<string, string> = {
    completed: 'bg-emerald-900/50 text-emerald-300 border-emerald-700/60',
    running: 'bg-cyan-900/50 text-cyan-300 border-cyan-700/60',
    failed: 'bg-red-900/50 text-red-300 border-red-700/60',
    pending: 'bg-yellow-900/50 text-yellow-300 border-yellow-700/60',
    stopped: 'bg-slate-800/60 text-slate-400 border-slate-700'
  };
  return colors[status?.toLowerCase()] || 'bg-slate-800/60 text-slate-400 border-slate-700';
};

// --- Security Profile Chart Component (Already polished) ---
const SecurityProfileChart = ({ vulnDistribution, totalVulnerabilities }: { vulnDistribution: any, totalVulnerabilities: number }) => {
    const total = totalVulnerabilities;
    const chartData = [
      { name: 'Critical', value: vulnDistribution.critical, color: 'bg-red-600', text: 'text-red-400', barGradient: 'from-red-600 to-red-400' },
      { name: 'High', value: vulnDistribution.high, color: 'bg-orange-600', text: 'text-orange-400', barGradient: 'from-orange-600 to-orange-400' },
      { name: 'Medium', value: vulnDistribution.medium, color: 'bg-yellow-600', text: 'text-yellow-400', barGradient: 'from-yellow-600 to-yellow-400' },
      { name: 'Low', value: vulnDistribution.low, color: 'bg-emerald-600', text: 'text-emerald-400', barGradient: 'from-emerald-600 to-emerald-400' },
      { name: 'Info', value: vulnDistribution.info, color: 'bg-cyan-600', text: 'text-cyan-400', barGradient: 'from-cyan-600 to-cyan-400' },
    ];

    if (total === 0) {
      return (
        <div className="text-center p-10 text-slate-500 border border-dashed border-slate-800 rounded-lg">
          <Shield className='w-10 h-10 mx-auto mb-3 text-slate-600' />
          <p>No vulnerabilities detected yet. Scan an asset to see the distribution.</p>
        </div>
      );
    }

    return (
      <div className="p-4 space-y-4">
          {chartData.map((item, index) => {
              const percentage = total > 0 ? (item.value / total) * 100 : 0;
              const barWidth = item.value > 0 ? Math.max(percentage, 1) : 0;

              return (
                <motion.div 
                  key={item.name} 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                  className='flex items-center text-sm'
                >
                  <div className={`w-36 flex-shrink-0 font-bold ${item.text} text-right pr-6`}>
                    {item.name} ({item.value})
                  </div>
                  <div className="flex-grow bg-slate-900 rounded-full h-4 relative shadow-inner shadow-black/50 border border-slate-800"> 
                    <motion.div
                      initial={{ width: 0 }} 
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 1.5, type: 'spring', damping: 10 }}
                      className={`h-full rounded-full transition-all duration-1000 bg-gradient-to-r ${item.barGradient} flex items-center justify-end`}
                    >
                      {percentage > 5 && (
                        <span className={`absolute right-2 text-xs font-mono font-bold text-white pr-1 drop-shadow-[0_1.2px_1.2px_rgba(0,0,0,0.8)]`}>
                          {percentage.toFixed(0)}%
                        </span>
                      )}
                    </motion.div>
                    
                    {percentage <= 5 && percentage > 0 && (
                      <span className={`absolute left-full ml-2 top-0 text-xs font-mono font-bold ${item.text}`}>
                        {percentage.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </motion.div>
              );
          })}
      </div>
    );
  };
// --- END Security Profile Chart Component ---


// --- Card Wrapper (Refined for "Professional Lift" on hover) ---
const InteractiveStatCard = ({ children, custom }: { children: React.ReactNode, custom: number }) => {
    // Refined variants: Removed "cyber glow", added a subtle "lift" shadow
    const hoverVariants = useMemo(() => ({
      initial: { y: 20, opacity: 0 },
      animate: (i: number) => ({
        y: 0,
        opacity: 1,
        transition: { delay: i * 0.1, duration: 0.5 },
      }),
      // Professional "lift" effect
      hover: { 
        scale: 1.03, 
        y: -5, 
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2)' 
      }
    }), []);
    
    return (
      <motion.div
        custom={custom}
        variants={hoverVariants}
        initial="initial"
        animate="animate"
        whileHover="hover"
        transition={{ type: 'spring', stiffness: 200, damping: 15, delay: custom * 0.1 }}
        // Base shadow is softer, border is subtle
        className="bg-slate-900 rounded-2xl p-6 border border-slate-800 shadow-xl shadow-black/40 cursor-pointer"
      >
        {children}
      </motion.div>
    );
};

// --- Main Component ---
export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalScans: 0,
    recentScans: 0,
    totalVulnerabilities: 0,
    criticalVulns: 0,
    scansUsed: 0,
    scansLimit: 10
  });
  const [vulnDistribution, setVulnDistribution] = useState({
    critical: 0, high: 0, medium: 0, low: 0, info: 0
  });
  const [recentScans, setRecentScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, [user]);

  const loadDashboardData = async () => {
    // ... (Data loading logic remains unchanged) ...
    if (!user) {
      setStats({
        totalScans: 0, recentScans: 0, totalVulnerabilities: 0, criticalVulns: 0,
        scansUsed: 0, scansLimit: 10
      });
      setRecentScans([]);
      setLoading(false);
      return;
    }

    try {
      const { data: scans, error: scansError } = await supabase
        .from('scans')
        .select('created_at, vulnerability_count, status, target_url, scan_type, results')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (scansError) throw scansError;

      const { data: subscription, error: subError } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (subError) throw subError;

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      let totalVulns = 0;
      let criticalCount = 0;
      let distribution = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };

      const recentScansList = scans?.filter(s => new Date(s.created_at) >= sevenDaysAgo) || [];

      scans?.forEach(scan => {
        totalVulns += (Number(scan.vulnerability_count) || 0);
        const vulns = scan.results?.vulnerabilities || [];
        vulns.forEach((v: any) => {
            const severity = (v.severity?.toLowerCase() || v.level?.toLowerCase() || 'info');
            if (severity === 'critical') {
                criticalCount++;
                distribution.critical++;
            } else if (severity === 'high') {
                distribution.high++;
            } else if (severity === 'medium') {
                distribution.medium++;
            } else if (severity === 'low') {
                distribution.low++;
            } else if (severity === 'info') {
                distribution.info++;
            }
        });
      });

      setStats({
        totalScans: scans?.length || 0,
        recentScans: recentScansList.length,
        totalVulnerabilities: totalVulns,
        criticalVulns: criticalCount,
        scansUsed: subscription?.scans_used || 0,
        scansLimit: subscription?.scans_limit || 10
      });
      setVulnDistribution(distribution);
      setRecentScans(scans?.slice(0, 5) || []);
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-950">
        <Loader2 className="w-12 h-12 text-cyan-500 animate-spin" />
        <p className="ml-4 text-cyan-400">Loading Dashboard Data...</p>
      </div>
    );
  }

  const scansRemaining = stats.scansLimit - stats.scansUsed;
  const usagePercentage = stats.scansLimit > 0 ? (stats.scansUsed / stats.scansLimit) * 100 : 0;
  const progressBarWidth = Math.min(usagePercentage, 100);

  return (
    // Base container set to bg-slate-950 for a deep, professional black
    <div className="min-h-screen bg-slate-950 text-white p-4 lg:p-10 font-sans">
      
      {/* --- HEADER (Refined) --- */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }} 
        animate={{ opacity: 1, y: 0 }} 
        transition={{ duration: 0.5 }} 
        className="mb-10"
      >
        {/* Professional gradient and title */}
        <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
          Security Dashboard
        </h1>
        {/* Clean subheading */}
        <p className="text-slate-400 mt-2 text-lg">
          Welcome back, **{user?.email || 'Guest'}**. Here is your threat landscape overview.
        </p>
      </motion.div>

      {/* --- STATS GRID (Refined) --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* Card 1: Total Scans */}
        <InteractiveStatCard custom={0}>
          <div className="flex items-center justify-between mb-4">
            {/* Cleaner icon bg (no border) */}
            <div className="p-3 bg-cyan-500/10 rounded-lg">
              <Layers className="w-6 h-6 text-cyan-500" />
            </div>
            {/* Tighter font size */}
            <span className="text-4xl font-extrabold text-cyan-400">{stats.totalScans}</span>
          </div>
          {/* Refined typography */}
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Scans</h3>
          <p className="text-xs text-slate-500 mt-1">All time execution count</p>
        </InteractiveStatCard>

        {/* Card 2: Scans (7 Days) */}
        <InteractiveStatCard custom={1}>
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-500/10 rounded-lg">
              <Activity className="w-6 h-6 text-green-500" />
            </div>
            <span className="text-4xl font-extrabold text-green-400">{stats.recentScans}</span>
          </div>
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Scans (7 Days)</h3>
          <p className="text-xs text-slate-500 mt-1">Recent activity count</p>
        </InteractiveStatCard>

        {/* Card 3: Total Vulnerabilities */}
        <InteractiveStatCard custom={2}>
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-yellow-500/10 rounded-lg">
              <Bug className="w-6 h-6 text-yellow-500" />
            </div>
            <span className="text-4xl font-extrabold text-yellow-400">{stats.totalVulnerabilities}</span>
          </div>
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Total Vulnerabilities</h3>
          <p className="text-xs text-slate-500 mt-1">Total issues found across all scans</p>
        </InteractiveStatCard>

        {/* Card 4: Critical Issues */}
        <InteractiveStatCard custom={3}>
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-red-500/10 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
            <span className="text-4xl font-extrabold text-red-400">{stats.criticalVulns}</span>
          </div>
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Critical Issues</h3>
          <p className="text-xs text-slate-500 mt-1">High-priority fixes needed</p>
        </InteractiveStatCard>

        {/* Card 5: Subscription Usage */}
        <InteractiveStatCard custom={4}>
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-purple-500/10 rounded-lg">
              <TrendingUp className="w-6 h-6 text-purple-500" />
            </div>
            <span className="text-3xl font-extrabold text-white">
                {stats.scansUsed} / <span className='text-purple-400'>{stats.scansLimit}</span>
            </span>
          </div>
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Subscription Usage</h3>
          {/* Darker progress bar track */}
          <div className="mt-3 bg-slate-800 rounded-full h-2.5 overflow-hidden shadow-inner shadow-black/50">
            <div
              className={`h-full transition-all rounded-full ${progressBarWidth > 80 ? 'bg-red-500' : 'bg-purple-500'}`}
              style={{ width: `${progressBarWidth}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {usagePercentage.toFixed(1)}% used 
            {stats.scansUsed >= stats.scansLimit && <span className='text-red-400 font-semibold'> (Limit Reached)</span>}
          </p>
        </InteractiveStatCard>

        {/* Card 6: Scans Remaining */}
        <InteractiveStatCard custom={5}>
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-cyan-500/10 rounded-lg">
              <Clock className="w-6 h-6 text-cyan-500" />
            </div>
            <span className={`text-4xl font-extrabold ${scansRemaining <= 3 && scansRemaining > 0 ? 'text-orange-400' : scansRemaining <= 0 ? 'text-red-400' : 'text-cyan-400'}`}>
                {Math.max(0, scansRemaining)}
            </span>
          </div>
          <h3 className="text-slate-400 text-sm font-medium uppercase tracking-wider">Scans Remaining</h3>
          <p className="text-xs text-slate-500 mt-1">Available to use this period</p>
          {scansRemaining <= 0 && (
            <p className="text-xs font-semibold text-red-500 mt-1">Upgrade or wait for reset</p>
          )}
        </InteractiveStatCard>
      </div>

      {/* Subtle divider */}
      <hr className="my-10 border-slate-800/50" />

      {/* --- SECURITY PROFILE VISUALIZATION (Refined) --- */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Profile Card (1/3 width) */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl shadow-black/40 p-6 lg:col-span-1">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2 mb-4">
                <GitPullRequest className='w-5 h-5 text-purple-400'/> Security Profile
            </h2>
            <p className="text-slate-400 text-sm mb-6">
                A breakdown of your overall vulnerability landscape by severity level across all scanned assets.
            </p>
            {/* Inset data boxes */}
            <div className="space-y-4 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-3 p-3 bg-slate-950 rounded-lg border border-slate-800 shadow-inner shadow-black/30">
                    <Zap className="w-5 h-5 text-purple-500 flex-shrink-0" />
                    <div>
                        <div className="text-sm font-medium text-slate-400">Vulnerabilities per 10 Scans</div>
                        <div className="text-xl font-bold text-purple-400">
                            {(stats.totalVulnerabilities / Math.max(1, stats.totalScans) * 10).toFixed(1)}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-slate-950 rounded-lg border border-slate-800 shadow-inner shadow-black/30">
                    <Shield className="w-5 h-5 text-cyan-500 flex-shrink-0" />
                    <div>
                        <div className="text-sm font-medium text-slate-400">Top Detected Issue Type</div>
                        <div className="text-xl font-bold text-cyan-400">
                           {stats.totalScans > 0 ? 'Misconfiguration' : 'N/A'}
                        </div>
                    </div>
                </div>
            </div>
        </div>

        {/* Chart Visualization (2/3 width) */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl shadow-black/40 p-6 lg:col-span-2">
             <h3 className="text-2xl font-bold text-white mb-6">Severity Distribution</h3>
             <SecurityProfileChart 
               vulnDistribution={vulnDistribution} 
               totalVulnerabilities={stats.totalVulnerabilities} 
             />
        </div>
      </motion.div>
      
      <hr className="my-10 border-slate-800/50" />

      {/* --- RECENT SCANS LIST (Refined) --- */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl shadow-black/40">
        <div className="p-6 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Zap className='w-5 h-5 text-cyan-400'/> Recent Activity
            </h2>
            <p className="text-slate-500 text-sm mt-1">Your latest 5 security scans</p>
          </div>
          {stats.totalScans > 0 && (
              // More subtle, professional button
             <motion.button 
               whileHover={{ scale: 1.05 }}
               whileTap={{ scale: 0.95 }}
               onClick={() => console.log('Navigate to Scan History')}
               className='px-4 py-2 text-sm font-medium rounded-xl bg-slate-800/70 border border-slate-700 text-slate-300 transition hover:bg-slate-800 hover:border-slate-600'
             >
               View All Scans
             </motion.button>
          )}
        </div>
        {/* Cleaner divide color */}
        <div className="divide-y divide-slate-800">
          {recentScans.length > 0 ? (
            recentScans.map((scan, index) => (
              <motion.div 
                key={scan.id} 
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.1 }}
                // Professional hover: subtle background change + left border highlight
                whileHover={{ backgroundColor: 'rgba(30, 41, 59, 0.4)' }} // slate-800/40
                className="p-6 cursor-pointer flex justify-between items-center border-l-4 border-transparent hover:border-cyan-600 transition-colors duration-150"
              >
                <div className='flex items-center gap-4 min-w-0'>
                    {/* Status-based icon */}
                    {scan.status === 'completed' ? <CheckCircle className='w-5 h-5 text-emerald-500 flex-shrink-0' /> : 
                     scan.status === 'running' ? <Loader2 className='w-5 h-5 text-cyan-500 animate-spin flex-shrink-0' /> :
                     scan.status === 'failed' ? <AlertTriangle className='w-5 h-5 text-red-500 flex-shrink-0' /> :
                     <Clock className='w-5 h-5 text-yellow-500 flex-shrink-0' />}
                     
                    <div className='min-w-0'>
                        <h3 className="font-medium text-white truncate text-lg" title={scan.target_url}>{scan.target_url}</h3>
                        {/* Cleaned up separators (using •) */}
                        <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500 mt-1">
                            <span className='capitalize font-medium text-slate-400'>{scan.scan_type.replace(/_/g, ' ')}</span>
                            <span className="text-slate-600">•</span>
                            {/* Using font-mono ONLY for the timestamp for a professional "log" feel */}
                            <span className='text-xs font-mono'>{new Date(scan.created_at).toLocaleString()}</span>
                            {Number(scan.vulnerability_count) > 0 && (
                                <>
                                <span className="text-slate-600">•</span>
                                <span className={`${getSeverityColor('medium')} font-medium`}>{scan.vulnerability_count} vulnerabilities</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
                {/* Removed font-mono from status tag for a cleaner look */}
                <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(scan.status)}`}>
                    {scan.status.toUpperCase()}
                </span>
              </motion.div>
            ))
          ) : (
            <div className="p-12 text-center">
              <Shield className="w-16 h-16 text-slate-700 mx-auto mb-4" />
              <p className="text-slate-400 font-medium">No Activity Yet</p>
              <p className="text-slate-500 text-sm mt-2">Start your first scan to see results here</p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}