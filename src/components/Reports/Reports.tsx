import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  FileText,
  Download,
  Trash2,
  Loader2,
  Search,
  Calendar,
  HardDrive,
  Eye,
  ChevronDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Report {
  id: string;
  user_id: string;
  scan_id: string | null;
  title: string;
  file_name: string;
  file_path: string;
  file_size: number;
  report_type: string;
  created_at: string;
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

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

export default function Reports() {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');

  useEffect(() => {
    if (user) loadReports();
  }, [user]);

  const loadReports = async () => {
    if (!user) return;
    setLoading(true);

    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading reports:', error);
    } else {
      setReports(data || []);
    }

    setLoading(false);
  };

  const deleteReport = async (id: string) => {
    if (!confirm('Are you sure you want to delete this report?')) return;

    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', id);

    if (!error) {
      setReports((prev) => prev.filter((r) => r.id !== id));
    } else {
      console.error('Error deleting report:', error);
      alert('Failed to delete report. Please try again.');
    }
  };

  const downloadReport = async (report: Report) => {
    try {
      const response = await fetch('http://localhost:8000/report/download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file_path: report.file_path,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to download report');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = report.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download error:', error);
      alert('Failed to download report. The file may no longer exist on the server.');
    }
  };

  const filteredReports = useMemo(() => {
    let filtered = [...reports];

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          r.title.toLowerCase().includes(lowerSearch) ||
          r.file_name.toLowerCase().includes(lowerSearch)
      );
    }

    if (filterType !== 'all') {
      filtered = filtered.filter((r) => r.report_type === filterType);
    }

    return filtered;
  }, [reports, searchTerm, filterType]);

  const totalSize = useMemo(() => {
    return reports.reduce((acc, r) => acc + (r.file_size || 0), 0);
  }, [reports]);

  return (
    <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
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
          className="max-w-[1400px] mx-auto px-6 lg:px-10"
        >
          <motion.header
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="mb-10"
          >
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              Reports Archive
            </h1>
            <p className="text-slate-400 mt-2 text-lg">
              Access and manage all your generated security reports.
            </p>
          </motion.header>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
          >
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-2">
                <FileText className="w-5 h-5 text-cyan-400" />
                <span className="text-slate-400 text-sm">Total Reports</span>
              </div>
              <div className="text-3xl font-bold text-white">{reports.length}</div>
            </div>
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-2">
                <HardDrive className="w-5 h-5 text-purple-400" />
                <span className="text-slate-400 text-sm">Total Storage</span>
              </div>
              <div className="text-3xl font-bold text-white">{formatFileSize(totalSize)}</div>
            </div>
            <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <span className="text-slate-400 text-sm">Latest Report</span>
              </div>
              <div className="text-lg font-medium text-white">
                {reports.length > 0 ? formatDate(reports[0].created_at).split(',')[0] : 'N/A'}
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="flex flex-col md:flex-row gap-4 mb-8"
          >
            <div className="relative flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reports by title or filename..."
                className="w-full rounded-2xl pl-12 pr-5 py-4 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-lg text-white placeholder:text-slate-500 shadow-inner shadow-black/20 transition-all duration-300"
              />
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
            </div>
            <div className="relative w-full md:w-60">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full rounded-2xl px-5 py-4 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-lg text-white shadow-inner shadow-black/20 transition-all duration-300 appearance-none pr-10"
              >
                <option value="all">All Types</option>
                <option value="pdf">PDF Reports</option>
                <option value="json">JSON Data</option>
                <option value="csv">CSV Exports</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
            </div>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
            </div>
          ) : filteredReports.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-12 text-center"
            >
              <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
              <p className="text-slate-400 text-lg">
                {reports.length === 0 ? 'No reports generated yet.' : 'No reports match your filters.'}
              </p>
              <p className="text-slate-500 text-sm mt-2">
                {reports.length === 0
                  ? 'Generate your first report from the Scanner page.'
                  : 'Try adjusting your search or filters.'}
              </p>
            </motion.div>
          ) : (
            <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence>
                {filteredReports.map((report, i) => (
                  <motion.div
                    key={report.id}
                    layout
                    custom={i}
                    variants={cardVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-2xl p-6 hover:border-cyan-500/50 transition-all duration-300 shadow-xl"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-cyan-500/10 rounded-lg">
                          <FileText className="w-6 h-6 text-cyan-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="px-2 py-1 bg-slate-800 text-slate-300 rounded text-xs font-medium uppercase">
                            {report.report_type}
                          </span>
                        </div>
                      </div>
                    </div>

                    <h3 className="font-semibold text-white text-lg mb-2 truncate" title={report.title}>
                      {report.title}
                    </h3>

                    <div className="space-y-2 text-sm text-slate-400 mb-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">{formatDate(report.created_at)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <HardDrive className="w-4 h-4 flex-shrink-0" />
                        <span>{formatFileSize(report.file_size)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate font-mono text-xs">{report.file_name}</span>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-4 border-t border-slate-700/50">
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => downloadReport(report)}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl font-medium transition-all duration-300 shadow-lg shadow-cyan-900/30"
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => deleteReport(report.id)}
                        className="p-2.5 bg-slate-700/50 hover:bg-red-700 text-red-400 hover:text-white rounded-xl transition-all duration-300"
                        title="Delete Report"
                      >
                        <Trash2 className="w-5 h-5" />
                      </motion.button>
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
