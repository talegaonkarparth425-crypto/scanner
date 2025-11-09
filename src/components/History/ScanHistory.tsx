import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";
import {
  Search,
  Trash2,
  Eye,
  Calendar,
  Loader2,
  X,
  Layers,
  List,
  CheckCircle,
  AlertCircle,
  Clock,
  Bug,
  ChevronDown,
  ChevronUp,
  ArrowDown,
} from "lucide-react";

// --- Custom Hook: useDebounce ---
function useDebounce(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// --- Helper Component: AnimatedCounter ---
function AnimatedCounter({ value }: { value: number }) {
  const motionValue = useMotionValue(0);
  const rounded = useTransform(motionValue, (latest) => Math.round(latest));

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: 1.2,
      ease: "easeOut",
    });
    return controls.stop;
  }, [value, motionValue]);

  return <motion.span>{rounded}</motion.span>;
}

// --- Helper Component: SeverityFilterButton ---
function SeverityFilterButton({
  sev,
  count,
  color,
  icon,
  active,
  onClick,
}: {
  sev: string;
  count: number;
  color: string;
  icon?: JSX.Element;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      layout
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      className={`
        p-4 rounded-xl text-left transition-all duration-200 border
        ${
          active
            ? `ring-2 ring-offset-2 ring-offset-slate-900 scale-105 shadow-xl ${color}`
            : `hover:scale-103 opacity-80 hover:opacity-100 ${color}`
        }
      `}
    >
      <div className="flex items-center gap-2">
        {icon}
        {/* Adjusted font size for better fit on mobile grids */}
        <span className="text-xl md:text-2xl font-bold">
          <AnimatedCounter value={count} />
        </span>
      </div>
      <div className="text-xs md:text-sm font-semibold capitalize mt-1 truncate">
        {sev}
      </div>
    </motion.button>
  );
}

// --- Helper Functions: Colors & Status ---
const getSeverityColor = (severity: string) => {
  const severityMap: Record<string, string> = {
    critical: "bg-red-600 border-red-400 text-red-100",
    high: "bg-orange-500 border-orange-400 text-orange-100",
    medium: "bg-yellow-500 border-yellow-400 text-yellow-900",
    low: "bg-emerald-500 border-emerald-400 text-emerald-900",
    info: "bg-cyan-500 border-cyan-400 text-cyan-900",
  };
  return (
    severityMap[severity?.toLowerCase()] ||
    "bg-slate-500 border-slate-400 text-slate-100"
  );
};

const getSeverityColorForFilter = (severity: string) => {
  const severityMap: Record<string, string> = {
    critical: "bg-red-900/50 border-red-600 text-red-100",
    high: "bg-orange-900/50 border-orange-600 text-orange-100",
    medium: "bg-yellow-900/50 border-yellow-600 text-yellow-100",
    low: "bg-emerald-900/50 border-emerald-600 text-emerald-100",
    info: "bg-cyan-900/50 border-cyan-600 text-cyan-100",
  };
  return (
    severityMap[severity?.toLowerCase()] ||
    "bg-slate-800/50 border-slate-700 text-slate-100"
  );
};

const getStatusStyles = (status: string) => {
  switch (status) {
    case "completed":
      return "bg-emerald-900/50 border border-emerald-700 text-emerald-300";
    case "running":
    case "pending":
      return "bg-cyan-900/50 border border-cyan-700 text-cyan-300";
    case "failed":
      return "bg-red-900/50 border border-red-700 text-red-300";
    case "stopped":
      return "bg-slate-700/50 border border-slate-600 text-slate-400";
    default:
      return "bg-slate-800/50 border border-slate-700 text-slate-300";
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "completed":
      return <CheckCircle className="w-4 h-4" />;
    case "running":
    case "pending":
      return <Loader2 className="w-4 h-4 animate-spin" />;
    case "failed":
      return <AlertCircle className="w-4 h-4" />;
    case "stopped":
      return <X className="w-4 h-4" />;
    default:
      return <Clock className="w-4 h-4" />;
  }
};

// --- CSS for Shimmer Effect ---
const ShimmerCss = () => (
  <style jsx global>{`
    @keyframes shimmer {
      100% {
        transform: translateX(100%);
      }
    }
    .animate-shimmer {
      position: relative;
      overflow: hidden;
    }
    .animate-shimmer::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      transform: translateX(-100%);
      background-image: linear-gradient(
        90deg,
        rgba(255, 255, 255, 0) 0,
        rgba(255, 255, 255, 0.05) 20%,
        rgba(255, 255, 255, 0.08) 60%,
        rgba(255, 255, 255, 0)
      );
      animation: shimmer 1.5s infinite;
    }
  `}</style>
);

// --- Skeleton Loader (with Shimmer) ---
function ScanHistorySkeleton() {
  return (
    <>
      <ShimmerCss />
      {[...Array(5)].map((_, i) => (
        <tr key={i}>
          <td className="px-4 md:px-6 py-4">
            <div className="h-4 bg-slate-800 rounded-md w-3/4 animate-shimmer"></div>
          </td>
          <td className="px-4 md:px-6 py-4">
            <div className="h-4 bg-slate-800 rounded-md w-1/2 animate-shimmer"></div>
          </td>
          <td className="px-4 md:px-6 py-4">
            <div className="h-6 bg-slate-800 rounded-full w-24 animate-shimmer"></div>
          </td>
          <td className="px-4 md:px-6 py-4">
            <div className="h-4 bg-slate-800 rounded-md w-full animate-shimmer"></div>
          </td>
          <td className="px-4 md:px-6 py-4">
            <div className="h-4 bg-slate-800 rounded-md w-6 animate-shimmer"></div>
          </td>
          <td className="px-4 md:px-6 py-4">
            <div className="flex items-center justify-end gap-2">
              <div className="h-9 w-9 bg-slate-800 rounded-lg animate-shimmer"></div>
              <div className="h-9 w-9 bg-slate-800 rounded-lg animate-shimmer"></div>
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

// --- Main Scan History Component ---
const SCANS_PER_PAGE = 15;

export default function ScanHistory() {
  const { user } = useAuth();
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearchTerm = useDebounce(searchTerm, 300);
  
  const [filterStatus, setFilterStatus] = useState("all");
  
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({ key: "created_at", direction: "desc" });

  const [selectedScan, setSelectedScan] = useState<any>(null);

  const loadScans = useCallback(async (isNewQuery = false) => {
    if (!user) return;

    if (isNewQuery) {
      setPage(1);
      setScans([]);
      setLoading(true);
      setHasMore(true);
    } else {
      setLoadingMore(true);
    }

    const currentPage = isNewQuery ? 1 : page;
    const { from, to } = {
      from: (currentPage - 1) * SCANS_PER_PAGE,
      to: currentPage * SCANS_PER_PAGE - 1,
    };

    let query = supabase
      .from("scans")
      .select("*", { count: "exact" })
      .eq("user_id", user.id)
      .order(sortConfig.key, { ascending: sortConfig.direction === "asc" })
      .range(from, to);

    if (debouncedSearchTerm) {
      query = query.ilike("target_url", `%${debouncedSearchTerm}%`);
    }
    if (filterStatus !== "all") {
      query = query.eq("status", filterStatus);
    }
    
    const { data, error, count } = await query;

    if (data) {
      setScans((prev) => (isNewQuery ? data : [...prev, ...data]));
      const totalCount = count || 0;
      setHasMore(scans.length + data.length < totalCount);
    }
    if (error) {
      console.error("Error loading scans:", error);
      setHasMore(false);
    }

    setLoading(false);
    setLoadingMore(false);
    if (isNewQuery) setPage(2);
    else setPage(p => p + 1);

  }, [user, page, sortConfig, debouncedSearchTerm, filterStatus, scans.length]);
  
  useEffect(() => {
    if (user) {
      loadScans(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, debouncedSearchTerm, filterStatus, sortConfig]);
  
  const requestSort = (key: string) => {
    let direction: "asc" | "desc" = "asc";
    if (
      sortConfig.key === key &&
      sortConfig.direction === "asc"
    ) {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };
  
  const getSortIcon = (key: string) => {
    if (sortConfig.key !== key) {
      return <ChevronDown className="w-4 h-4 ml-1 opacity-30" />;
    }
    return sortConfig.direction === "asc" ? (
      <ChevronUp className="w-4 h-4 ml-1" />
    ) : (
      <ChevronDown className="w-4 h-4 ml-1" />
    );
  };

  const deleteScan = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this scan?"))
      return;

    const originalScans = scans;
    setScans((prev) => prev.filter((s) => s.id !== id));
    if (selectedScan?.id === id) {
      setSelectedScan(null);
    }

    try {
      await supabase.from("scans").delete().eq("id", id);
    } catch (err) {
      console.error("Failed to delete, reverting UI");
      setScans(originalScans);
    }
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
            "radial-gradient(circle at 15% 25%, rgba(0,255,255,0.08), transparent 10%), radial-gradient(circle at 85% 80%, rgba(150,0,255,0.05), transparent 15%), radial-gradient(circle at 50% 50%, rgba(200,255,255,0.02), transparent 30%)",
        }}
      />
      <div className="absolute inset-0 -z-10 opacity-[0.05] bg-[length:50px_50px] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPgo8cmVjdCB3aWR0aD0iNSIgaGVpZ2h0PSI1IiBmaWxsPSIjMDAwMDAwIi8+CjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiMwZmE0ZjgiLz4KPC9zdmcg')]" />

      {/* Main Content Area */}
      <div className="relative z-10 w-full min-h-screen pt-8 pb-12 overflow-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-[1400px] mx-auto px-6 lg:px-10"
        >
          {/* Header */}
          <header className="mb-10">
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              CYBERNETIC HISTORY LOG
            </h1>
            <p className="text-slate-400 mt-2 text-lg">
              Review, manage, and analyze your past security scans.
            </p>
          </header>

          {/* Filter Bar */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex flex-col md:flex-row gap-4 mb-8"
          >
            <div className="relative flex-1">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 z-10" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by target URL (debounced)..."
                className="w-full rounded-2xl pl-12 pr-5 py-4 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-lg text-white placeholder:text-slate-500 shadow-inner shadow-black/20 transition-all duration-300"
              />
            </div>
            <div className="relative w-full md:w-60">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full rounded-2xl px-5 py-4 bg-slate-950/50 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-lg text-white shadow-inner shadow-black/20 transition-all duration-300 appearance-none pr-10"
              >
                <option value="all">All Status</option>
                <option value="completed">Completed</option>
                <option value="running">Running</option>
                <option value="failed">Failed</option>
                <option value="pending">Pending</option>
                <option value="stopped">Stopped</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
            </div>
          </motion.div>

          {/* Scan Table Card */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl shadow-[0_0_50px_rgba(0,180,255,0.1)] overflow-hidden min-h-[300px]"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                {/* Sorting Headers */}
                <thead className="border-b border-slate-700/50 bg-slate-900/50">
                  <tr>
                    <th className="px-4 md:px-6 py-4 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      <button
                        onClick={() => requestSort("target_url")}
                        className="flex items-center gap-1 hover:text-white transition-colors"
                      >
                        Target URL
                        {getSortIcon("target_url")}
                      </button>
                    </th>
                    <th className="px-4 md:px-6 py-4 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Scan Type
                    </th>
                    <th className="px-4 md:px-6 py-4 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      <button
                        onClick={() => requestSort("status")}
                        className="flex items-center gap-1 hover:text-white transition-colors"
                      >
                        Status
                        {getSortIcon("status")}
                      </button>
                    </th>
                    <th className="px-4 md:px-6 py-4 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      <button
                        onClick={() => requestSort("created_at")}
                        className="flex items-center gap-1 hover:text-white transition-colors"
                      >
                        Date
                        {getSortIcon("created_at")}
                      </button>
                    </th>
                    <th className="px-4 md:px-6 py-4 text-left text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      <button
                        onClick={() => requestSort("vulnerability_count")}
                        className="flex items-center gap-1 hover:text-white transition-colors"
                      >
                        Issues
                        {getSortIcon("vulnerability_count")}
                      </button>
                    </th>
                    <th className="px-4 md:px-6 py-4 text-right text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  <AnimatePresence initial={false}>
                    {/* Show Skeleton on first load */}
                    {loading && <ScanHistorySkeleton />}

                    {/* Show actual data */}
                    {!loading && scans.map((scan) => (
                      <motion.tr
                        key={scan.id}
                        layout="position"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{
                          layout: { duration: 0.3, ease: "easeOut" },
                          opacity: { duration: 0.2 },
                          height: { duration: 0.3, ease: "easeOut" }
                        }}
                        className="hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-4 md:px-6 py-4">
                          <div className="text-cyan-400 font-mono truncate max-w-[120px] sm:max-w-xs text-sm">
                            {scan.target_url}
                          </div>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-slate-300 capitalize text-sm">
                          {scan.scan_type.replace(/_/g, " ")}
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${getStatusStyles(
                              scan.status
                            )}`}
                          >
                            {getStatusIcon(scan.status)}
                            <span className="uppercase tracking-wider">{scan.status}</span>
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-slate-400 text-sm">
                          {new Date(scan.created_at).toLocaleString()}
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span className="text-lg md:text-xl font-extrabold text-yellow-400">
                            {scan.vulnerability_count || 0}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => setSelectedScan(scan)}
                              className="p-2 bg-slate-700/50 hover:bg-slate-700 rounded-lg transition-colors text-cyan-400 shadow-md"
                              title="View Advanced Details"
                            >
                              <Eye className="w-5 h-5" />
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => deleteScan(scan.id)}
                              className="p-2 bg-slate-700/50 hover:bg-red-700 rounded-lg transition-colors text-red-400 hover:text-white shadow-md"
                              title="Delete Scan"
                            >
                              <Trash2 className="w-5 h-5" />
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {/* "No Results" Message (transform/opacity) */}
            <AnimatePresence>
              {!loading && !loadingMore && scans.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="p-12 text-center">
                    <Calendar className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                    <p className="text-slate-400 text-lg">No scans found</p>
                    <p className="text-slate-500">
                      Try adjusting your search or filter.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* "Load More" Button */}
            {hasMore && !loading && (
              <div className="flex justify-center p-6 border-t border-slate-800">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => loadScans(false)}
                  disabled={loadingMore}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-cyan-700/50 border border-cyan-600 hover:bg-cyan-600/50 text-base text-cyan-100 font-medium transition disabled:opacity-50"
                >
                  {loadingMore ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <ArrowDown className="w-5 h-5" />
                  )}
                  {loadingMore ? "Loading..." : "Load More Scans"}
                </motion.button>
              </div>
            )}
          </motion.div>
        </motion.div>
      </div>

      {/* Advanced Details Modal */}
      <AnimatePresence>
        {selectedScan && (
          <ScanDetailsModal
            scan={selectedScan}
            onClose={() => setSelectedScan(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Animation Variants for Modal List ---
const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
    },
  },
};

const listItemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      damping: 15,
      stiffness: 100,
    }
  },
  // --- LAG FIX 1: Faster/Smoother Exit ---
  exit: { 
    opacity: 0, 
    y: -5,
    transition: {
      duration: 0.15, // Faster exit
      ease: "easeOut"  // Smoother ease
    }
  }
};

// --- Advanced Scan Details Modal ---
function ScanDetailsModal({
  scan,
  onClose,
}: {
  scan: any;
  onClose: () => void;
}) {
  const [severityFilter, setSeverityFilter] = useState<string | null>(null);

  const vulnerabilities = scan.results?.vulnerabilities || [];
  const severityCounts = useMemo(() => {
    if (!vulnerabilities) {
      return { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    }
    return vulnerabilities.reduce(
      (acc: any, vuln: any) => {
        const severity = (vuln.severity || vuln.level || "info").toLowerCase();
        if (acc[severity] !== undefined) {
          acc[severity]++;
        }
        return acc;
      },
      { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
    );
  }, [vulnerabilities]);

  const filteredResults = useMemo(() => {
    if (!vulnerabilities) return [];
    if (severityFilter === null) return vulnerabilities;
    return vulnerabilities.filter(
      (vuln: any) =>
        (vuln.severity || vuln.level || "info").toLowerCase() === severityFilter
    );
  }, [vulnerabilities, severityFilter]);

  // a11y: Escape key listener
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("keydown", handleEsc);
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 20, stiffness: 150 }} 
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900/90 backdrop-blur-xl border border-slate-700/50 w-full max-w-6xl h-full max-h-[95vh] sm:max-h-[90vh] rounded-3xl shadow-[0_0_80px_rgba(0,180,255,0.3)] flex flex-col"
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-4 border-b border-slate-700/50 flex-shrink-0">
          <motion.button
            onClick={onClose}
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white transition rounded-full z-10"
            aria-label="Close modal"
          >
            <X className="w-6 h-6" />
          </motion.button>
          <h2 className="text-xl sm:text-3xl font-bold mb-1 sm:mb-2 text-white pr-10">
            Detailed Analysis: <span className="text-cyan-400">{scan.scan_type.replace(/_/g, " ")}</span>
          </h2>
          <p className="text-slate-400 font-mono text-xs sm:text-sm truncate max-w-full sm:max-w-[80%]">{scan.target_url}</p>
        </div>

        {/* Modal Content (scrollable) */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto">
          {/* Scan Metadata */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <div className="text-xs text-slate-400 uppercase tracking-wider">
                Scan Type
              </div>
              <div className="font-medium text-sm text-white capitalize truncate">
                {scan.scan_type.replace(/_/g, " ")}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <div className="text-xs text-slate-400 uppercase tracking-wider">
                Status
              </div>
              <div
                className={`font-medium text-sm capitalize flex items-center gap-1.5 ${
                  getStatusStyles(scan.status).split(" ")[2]
                }`}
              >
                {getStatusIcon(scan.status)}
                {scan.status}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <div className="text-xs text-slate-400 uppercase tracking-wider">
                Date Started
              </div>
              <div className="font-medium text-xs sm:text-sm text-white">
                {new Date(scan.created_at).toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <div className="text-xs text-slate-400 uppercase tracking-wider">
                Total Issues
              </div>
              <div className="font-medium text-lg font-bold text-yellow-400">
                <AnimatedCounter value={scan.vulnerability_count || 0} />
              </div>
            </div>
          </div>
          
          <h3 className="text-xl font-bold text-slate-300 border-b border-slate-800 pb-2 pt-2">Vulnerability Breakdown</h3>

          {/* Severity Filters */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            <SeverityFilterButton
              sev="All Issues"
              count={vulnerabilities.length || 0}
              color={
                severityFilter === null
                  ? "bg-cyan-800/70 border-cyan-500"
                  : "bg-slate-800/50 hover:bg-slate-700/50 border-slate-700"
              }
              icon={<List className="w-5 h-5 text-cyan-300" />}
              active={severityFilter === null}
              onClick={() => setSeverityFilter(null)}
            />
            {(["critical", "high", "medium", "low", "info"] as const).map(
              (sev) => (
                <SeverityFilterButton
                  key={sev}
                  sev={sev}
                  count={severityCounts[sev]}
                  color={getSeverityColorForFilter(sev)}
                  active={severityFilter === sev}
                  onClick={() => setSeverityFilter(sev)}
                />
              )
            )}
          </div>

          {/* Vulnerability List (Staggered Spring) */}
          <motion.div
            className="space-y-4"
            variants={listContainerVariants}
            initial="hidden"
            animate="visible"
          >
            <AnimatePresence>
              {filteredResults && filteredResults.length > 0 ? (
                filteredResults.map((vuln: any) => (
                  <motion.div
                    key={`${vuln.title}-${vuln.affected_url}`}
                    layout
                    variants={listItemVariants}
                    exit={listItemVariants.exit}
                    // --- LAG FIX 2: Control layout animation ---
                    transition={{
                      layout: { duration: 0.3, ease: "easeOut" }
                    }}
                    className="flex items-start gap-4 p-4 sm:p-5 rounded-xl border border-slate-700/50 bg-slate-800/30 hover:border-cyan-600/50 transition-colors shadow-md"
                  >
                    <div
                      className={`mt-1.5 h-3 w-3 rounded-full flex-shrink-0 shadow-lg ${getSeverityColor(
                        vuln.severity || vuln.level || "info"
                      )}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 mb-1">
                        <div
                          className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getSeverityColor(
                            vuln.severity || vuln.level || "info"
                          )}`}
                        >
                          {vuln.severity?.toUpperCase() ||
                            vuln.level?.toUpperCase() ||
                            "INFO"}
                        </div>
                        <div className="font-semibold text-base sm:text-lg text-white truncate">
                          {vuln.title || vuln.name || vuln.type}
                        </div>
                      </div>
                      <div className="text-sm text-slate-400 break-words">
                        {vuln.description || vuln.summary}
                      </div>
                      {vuln.affected_url && (
                        <div className="mt-2 text-xs text-slate-500 font-mono bg-slate-900/50 p-2 rounded truncate border border-slate-800">
                          <span className="text-cyan-400/80">
                            {vuln.affected_url}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))
              ) : (
                // "No vulnerabilities"
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="py-8 text-center text-slate-500 bg-slate-800/50 rounded-xl border border-slate-700">
                    <CheckCircle className="w-8 h-8 mx-auto mb-3 text-emerald-500/50" />
                    <p className="text-md">
                      {severityFilter
                        ? `No vulnerabilities found with "${severityFilter}" severity.`
                        : `No significant vulnerabilities detected.`}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Modal Footer */}
        <div className="mt-auto p-4 sm:p-6 flex justify-end border-t border-slate-700/50 flex-shrink-0">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onClose}
            className="px-6 py-3 rounded-xl bg-slate-700/50 border border-slate-600 hover:bg-slate-600/50 text-base text-slate-300 font-medium transition"
          >
            Close Report
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}