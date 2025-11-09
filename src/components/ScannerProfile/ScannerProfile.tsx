import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Settings, Plus, Trash2, Edit2, Loader2, CheckCircle, AlertCircle, Copy } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface ScanProfile {
  id: string;
  name: string;
  description: string;
  scan_type: string;
  enable_subdomain_discovery: boolean;
  enable_port_scanning: boolean;
  enable_ssl_check: boolean;
  enable_waf_detection: boolean;
  enable_tech_stack: boolean;
  created_at: string;
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.05,
      duration: 0.3,
      ease: 'easeOut',
    },
  }),
  exit: {
    opacity: 0,
    x: -20,
    transition: {
      duration: 0.2,
      ease: 'easeIn',
    },
  },
};

export default function ScannerProfile() {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<ScanProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    scan_type: 'basic',
    enable_subdomain_discovery: false,
    enable_port_scanning: false,
    enable_ssl_check: true,
    enable_waf_detection: true,
    enable_tech_stack: true,
  });

  useEffect(() => {
    if (user) loadProfiles();
  }, [user]);

  const loadProfiles = async () => {
    if (!user) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('scanner_profiles')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error) {
      setProfiles(data || []);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!formData.name.trim()) {
      setMessage({ type: 'error', text: 'Profile name is required' });
      return;
    }

    setLoading(true);

    try {
      if (editingId) {
        const { error } = await supabase
          .from('scanner_profiles')
          .update(formData)
          .eq('id', editingId)
          .eq('user_id', user?.id);

        if (error) throw error;
        setMessage({ type: 'success', text: 'Profile updated successfully' });
      } else {
        const { error } = await supabase.from('scanner_profiles').insert({
          ...formData,
          user_id: user?.id,
        });

        if (error) throw error;
        setMessage({ type: 'success', text: 'Profile created successfully' });
      }

      await loadProfiles();
      resetForm();
    } catch (error) {
      setMessage({ type: 'error', text: 'Failed to save profile' });
    }

    setLoading(false);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      scan_type: 'basic',
      enable_subdomain_discovery: false,
      enable_port_scanning: false,
      enable_ssl_check: true,
      enable_waf_detection: true,
      enable_tech_stack: true,
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (profile: ScanProfile) => {
    setFormData({
      name: profile.name,
      description: profile.description,
      scan_type: profile.scan_type,
      enable_subdomain_discovery: profile.enable_subdomain_discovery,
      enable_port_scanning: profile.enable_port_scanning,
      enable_ssl_check: profile.enable_ssl_check,
      enable_waf_detection: profile.enable_waf_detection,
      enable_tech_stack: profile.enable_tech_stack,
    });
    setEditingId(profile.id);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this profile?')) return;

    const { error } = await supabase
      .from('scanner_profiles')
      .delete()
      .eq('id', id)
      .eq('user_id', user?.id);

    if (!error) {
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      setMessage({ type: 'success', text: 'Profile deleted successfully' });
    } else {
      setMessage({ type: 'error', text: 'Failed to delete profile' });
    }
  };

  const handleDuplicate = async (profile: ScanProfile) => {
    setFormData({
      name: `${profile.name} (Copy)`,
      description: profile.description,
      scan_type: profile.scan_type,
      enable_subdomain_discovery: profile.enable_subdomain_discovery,
      enable_port_scanning: profile.enable_port_scanning,
      enable_ssl_check: profile.enable_ssl_check,
      enable_waf_detection: profile.enable_waf_detection,
      enable_tech_stack: profile.enable_tech_stack,
    });
    setEditingId(null);
    setShowForm(true);
  };

  return (
    <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
      {/* Backgrounds */}
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-[#020617] via-[#060a1c] to-[#040610]" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-40 animate-pulse-slow"
        style={{
          backgroundImage:
            'radial-gradient(circle at 15% 25%, rgba(0,255,255,0.08), transparent 10%), radial-gradient(circle at 85% 80%, rgba(150,0,255,0.05), transparent 15%), radial-gradient(circle at 50% 50%, rgba(200,255,255,0.02), transparent 30%)',
        }}
      />
      <div className="absolute inset-0 -z-10 opacity-[0.05] bg-[length:50px_50px] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPgo8cmVjdCB3aWR0aD0iNSIgaGVpZ2h0PSI1IiBmaWxsPSIjMDAwMDAwIi8+CjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiMwZmE0ZjgiLz4KPC9zdmc+')]" />

      <div className="relative z-10 w-full min-h-screen pt-8 pb-12 overflow-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto px-6 lg:px-10"
        >
          {/* Header */}
          <motion.header
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mb-10"
          >
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              Scanner Profiles
            </h1>
            <p className="text-slate-400 mt-2 text-lg">
              Create and manage custom scanning profiles with specific features like subdomain discovery
            </p>
          </motion.header>

          {/* Message Alert */}
          {message && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`mb-6 p-4 rounded-2xl border flex items-center gap-3 ${
                message.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle className="w-5 h-5 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
              )}
              <span className="text-sm font-medium">{message.text}</span>
            </motion.div>
          )}

          {/* Action Button */}
          {!showForm && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowForm(true)}
              className="mb-8 flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl font-medium transition-all duration-300 shadow-lg shadow-cyan-900/30"
            >
              <Plus className="w-5 h-5" />
              Create New Profile
            </motion.button>
          )}

          {/* Form */}
          <AnimatePresence>
            {showForm && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 mb-8"
              >
                <h2 className="text-2xl font-bold text-white mb-6">
                  {editingId ? 'Edit Profile' : 'Create New Profile'}
                </h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Profile Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g., Subdomain Discovery Pro"
                      className="w-full rounded-xl px-4 py-3 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-white placeholder:text-slate-500 text-sm transition-all duration-300"
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Description</label>
                    <textarea
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe this scanning profile..."
                      rows={3}
                      className="w-full rounded-xl px-4 py-3 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-white placeholder:text-slate-500 text-sm transition-all duration-300 resize-none"
                    />
                  </div>

                  {/* Scan Type */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">Scan Type</label>
                    <select
                      value={formData.scan_type}
                      onChange={(e) => setFormData({ ...formData, scan_type: e.target.value })}
                      className="w-full rounded-xl px-4 py-3 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-white text-sm transition-all duration-300"
                    >
                      <option value="basic">Basic Scan</option>
                      <option value="detailed">Detailed Scan</option>
                      <option value="subdomain_discovery">Subdomain Discovery</option>
                      <option value="full_audit">Full Audit</option>
                    </select>
                  </div>

                  {/* Checkboxes for Features */}
                  <div className="space-y-4">
                    <p className="text-sm font-medium text-slate-300">Scan Features</p>

                    <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.enable_subdomain_discovery}
                        onChange={(e) =>
                          setFormData({ ...formData, enable_subdomain_discovery: e.target.checked })
                        }
                        className="w-5 h-5 rounded border-slate-600 text-cyan-500 focus:ring-2 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-white">Subdomain Discovery</span>
                        <p className="text-xs text-slate-500">Discover subdomains of the target</p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.enable_port_scanning}
                        onChange={(e) =>
                          setFormData({ ...formData, enable_port_scanning: e.target.checked })
                        }
                        className="w-5 h-5 rounded border-slate-600 text-cyan-500 focus:ring-2 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-white">Port Scanning</span>
                        <p className="text-xs text-slate-500">Scan for open ports</p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.enable_ssl_check}
                        onChange={(e) => setFormData({ ...formData, enable_ssl_check: e.target.checked })}
                        className="w-5 h-5 rounded border-slate-600 text-cyan-500 focus:ring-2 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-white">SSL Certificate Check</span>
                        <p className="text-xs text-slate-500">Verify SSL/TLS certificates</p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.enable_waf_detection}
                        onChange={(e) =>
                          setFormData({ ...formData, enable_waf_detection: e.target.checked })
                        }
                        className="w-5 h-5 rounded border-slate-600 text-cyan-500 focus:ring-2 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-white">WAF Detection</span>
                        <p className="text-xs text-slate-500">Detect Web Application Firewalls</p>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-800/50 cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.enable_tech_stack}
                        onChange={(e) =>
                          setFormData({ ...formData, enable_tech_stack: e.target.checked })
                        }
                        className="w-5 h-5 rounded border-slate-600 text-cyan-500 focus:ring-2 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-white">Technology Stack Detection</span>
                        <p className="text-xs text-slate-500">Identify technologies used</p>
                      </div>
                    </label>
                  </div>

                  {/* Buttons */}
                  <div className="flex gap-3 pt-4">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 disabled:from-slate-600 disabled:to-slate-600 text-white font-medium py-3 rounded-xl transition-all duration-300 flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Profile'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={resetForm}
                      className="flex-1 bg-slate-700 hover:bg-slate-600 text-white font-medium py-3 rounded-xl transition-all duration-300"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Profiles Grid */}
          {loading && !showForm ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
            </div>
          ) : profiles.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-12 text-center"
            >
              <Settings className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 text-lg">No scanning profiles yet.</p>
              <p className="text-slate-500 text-sm mt-2">Create your first profile to get started.</p>
            </motion.div>
          ) : (
            <motion.div layout className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <AnimatePresence>
                {profiles.map((profile, i) => (
                  <motion.div
                    key={profile.id}
                    layout
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 hover:border-cyan-500/50 transition-all duration-300"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <h3 className="font-semibold text-white text-lg flex-1">{profile.name}</h3>
                      <span className="px-3 py-1 bg-slate-800 text-slate-300 rounded text-xs font-medium uppercase">
                        {profile.scan_type}
                      </span>
                    </div>

                    {profile.description && (
                      <p className="text-sm text-slate-400 mb-4">{profile.description}</p>
                    )}

                    <div className="space-y-2 text-sm mb-6 pb-6 border-b border-slate-700/50">
                      {[
                        { key: 'enable_subdomain_discovery', label: 'Subdomain Discovery' },
                        { key: 'enable_port_scanning', label: 'Port Scanning' },
                        { key: 'enable_ssl_check', label: 'SSL Check' },
                        { key: 'enable_waf_detection', label: 'WAF Detection' },
                        { key: 'enable_tech_stack', label: 'Tech Stack Detection' },
                      ].map((feature) => (
                        <div
                          key={feature.key}
                          className={`flex items-center gap-2 ${
                            profile[feature.key as keyof ScanProfile]
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          <div
                            className={`w-2 h-2 rounded-full ${
                              profile[feature.key as keyof ScanProfile]
                                ? 'bg-emerald-400'
                                : 'bg-slate-600'
                            }`}
                          />
                          {feature.label}
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(profile)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-all duration-300 text-sm font-medium"
                      >
                        <Edit2 className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        onClick={() => handleDuplicate(profile)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-all duration-300 text-sm font-medium"
                      >
                        <Copy className="w-4 h-4" />
                        Duplicate
                      </button>
                      <button
                        onClick={() => handleDelete(profile.id)}
                        className="p-2 bg-slate-700 hover:bg-red-700 text-red-400 hover:text-white rounded-lg transition-all duration-300"
                        title="Delete Profile"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
