import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../../lib/supabase"; // Assuming these paths are correct
import { useAuth } from "../../contexts/AuthContext"; // Assuming these paths are correct
import { motion, AnimatePresence } from "framer-motion";
import {
    Search,
    Bug,
    Loader2,
    AlertCircle,
    CheckCircle,
    ChevronDown,
    XCircle,
    Target,
    X,
    Tag,
    CheckCheck,
    Zap,
    Clock,
    ArrowDown, // For sorting icon
    Server, // New icon for Target URL
    ShieldCheck, // New icon for Resolved status
} from "lucide-react";

// --- CONSTANTS & HELPERS ---

const SEVERITY_MAP = {
    critical: {
        color: "bg-red-800/60 border-red-500 text-red-200",
        metric: "text-red-400",
        header: "bg-red-800/90 border-red-600",
        icon: XCircle,
    },
    high: {
        color: "bg-orange-800/60 border-orange-500 text-orange-200",
        metric: "text-orange-400",
        header: "bg-orange-800/90 border-orange-600",
        icon: AlertCircle,
    },
    medium: {
        color: "bg-yellow-800/60 border-yellow-500 text-yellow-200",
        metric: "text-yellow-400",
        header: "bg-yellow-800/90 border-yellow-600",
        icon: Bug,
    },
    low: {
        color: "bg-green-800/60 border-green-500 text-green-200",
        metric: "text-green-400",
        header: "bg-green-800/90 border-green-600",
        icon: CheckCircle,
    },
    info: {
        color: "bg-cyan-800/60 border-cyan-500 text-cyan-200",
        metric: "text-cyan-400",
        header: "bg-cyan-800/90 border-cyan-600",
        icon: Tag,
    },
};

const getSeverityData = (severityKey) => {
    const key = severityKey?.toLowerCase() || 'default';
    return SEVERITY_MAP[key] || {
        color: "bg-slate-700/60 border-slate-600 text-slate-300",
        metric: "text-slate-300",
        header: "bg-slate-800/90 border-slate-600",
        icon: Bug,
    };
};

const getSeverityColor = (severity) => getSeverityData(severity).color;
const getMetricColor = (severity) => getSeverityData(severity).metric;
const getHeaderColor = (severity) => getSeverityData(severity).header;

// Helper for Status Badges (Used in Table and Detail View)
const getStatusBadge = (status) => {
    switch (status) {
        case 'in_progress':
            return <span className="px-3 py-1 text-xs font-semibold rounded-full bg-blue-900/80 text-blue-300 border border-blue-600 flex items-center justify-center"><Zap className="w-3 h-3 mr-1" /> **In Progress**</span>;
        case 'resolved':
            return <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-900/80 text-emerald-300 border border-emerald-600 flex items-center justify-center"><ShieldCheck className="w-3 h-3 mr-1" /> **Fixed**</span>;
        case 'open':
        default:
            return <span className="px-3 py-1 text-xs font-semibold rounded-full bg-slate-700/80 text-slate-300 border border-slate-600 flex items-center justify-center"><Clock className="w-3 h-3 mr-1" /> **Open**</span>;
    }
};

// --- COMPONENTS ---

// 1. Metric Card (Simplified for dashboard summary)
const MetricCard = ({ title, count, severity, icon: Icon }) => {
    const metricClass = getMetricColor(severity) || 'text-white';

    return (
        <motion.div
            whileHover={{ translateY: -5, boxShadow: "0 15px 25px -5px rgba(37, 99, 235, 0.3)" }}
            className={`p-5 rounded-2xl bg-slate-900/70 border border-slate-700 transition duration-300 shadow-xl backdrop-blur-sm transform hover:scale-[1.01]`}
        >
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-widest">{title}</p>
                    <p className={`mt-1 text-4xl font-extrabold ${metricClass}`}>
                        {count}
                    </p>
                </div>
                {Icon && <Icon className={`w-8 h-8 mt-1 ${metricClass}/70`} />}
            </div>
        </motion.div>
    );
};

// 2. Bug Detail View (Modal when clicking a card)
const BugDetailView = ({ bug, onClose, onChangeStatus }) => {
    if (!bug) return null;

    const isResolved = bug.status === 'resolved';
    const isProgress = bug.status === 'in_progress';
    const bugId = bug.scan_id || bug.id;
    const severityData = getSeverityData(bug.severity);

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
                onClick={onClose}
            >
                <motion.div
                    initial={{ y: 50, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 50, opacity: 0 }}
                    transition={{ type: "spring", damping: 20, stiffness: 300 }}
                    className="w-full max-w-4xl p-0 rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className={`p-6 ${severityData.header} border-b border-white/10 flex-shrink-0`}>
                        <div className="flex justify-between items-start">
                            <div>
                                <h2 className="text-3xl font-bold text-white mb-2 leading-snug">
                                    {bug.title || "Bug Details"}
                                </h2>
                                <p className="text-sm text-white/80 font-mono">ID: {bugId}</p>
                            </div>
                            <button onClick={onClose} className="p-2 rounded-full text-white hover:bg-white/20 transition flex-shrink-0">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="mt-4 flex flex-wrap items-center space-x-4">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${severityData.color}`}>
                                {bug.severity.toUpperCase()}
                            </span>
                            {getStatusBadge(bug.status)}
                        </div>
                    </div>

                    {/* Body - Scrollable Area */}
                    <div className="p-8 space-y-8 overflow-y-auto flex-1">
                        <section>
                            <h3 className="text-xl font-bold text-blue-400 border-b border-slate-700 pb-2 mb-4 flex items-center">
                                <Bug className="w-5 h-5 mr-2" /> Description & Impact
                            </h3>
                            <p className="text-slate-300 text-base whitespace-pre-wrap leading-relaxed">
                                {bug.description || "No detailed description provided for this vulnerability."}
                            </p>
                        </section>

                        <section className="bg-slate-800/70 p-5 rounded-xl font-mono text-sm space-y-4 border border-slate-700">
                            <h4 className="text-lg font-semibold text-white/90 flex items-center"><Target className="w-4 h-4 mr-2 text-blue-400" /> Context Details</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <span className="font-semibold text-slate-400 block mb-1 text-xs uppercase tracking-wider">Target URL:</span>
                                    <span className="text-cyan-400 break-all text-sm">{bug.target_url || "N/A"}</span>
                                </div>
                                {bug.affected_url && (
                                    <div>
                                        <span className="font-semibold text-slate-400 block mb-1 text-xs uppercase tracking-wider">Affected Path:</span>
                                        <span className="text-cyan-400 break-all text-sm">{bug.affected_url}</span>
                                    </div>
                                )}
                                <div>
                                    <span className="font-semibold text-slate-400 block mb-1 text-xs uppercase tracking-wider">Source Scan:</span>
                                    <span className="text-slate-300 text-sm">{bug.scan_type?.replace(/_/g, " ")} (ID: {bug.scan_id})</span>
                                </div>
                            </div>
                        </section>

                        <section>
                            <h3 className="text-xl font-bold text-blue-400 border-b border-slate-700 pb-2 mb-4 flex items-center">
                                <Server className="w-5 h-5 mr-2" /> Suggested Resolution
                            </h3>
                            <div className="text-slate-400 text-sm leading-relaxed bg-slate-800/50 p-4 rounded-lg">
                                <p>This section would typically contain **actionable steps** to fix the issue based on its type (e.g., "Sanitize input variable X before displaying it").</p>
                                <p className="mt-2 text-slate-500">For example: Apply input validation and output encoding to prevent Cross-Site Scripting (XSS).</p>
                            </div>
                        </section>
                    </div>

                    {/* Action Footer: Status Transition Buttons (Sticky Bottom) */}
                    <div className="border-t border-slate-800 p-4 flex justify-end space-x-3 flex-shrink-0 bg-slate-900/90 shadow-[0_-10px_20px_rgba(0,0,0,0.5)]">

                        {/* Mark Fixed Button */}
                        {!isResolved && (
                            <motion.button
                                onClick={() => { onChangeStatus(bugId, 'resolved'); onClose(); }}
                                className="px-6 py-2 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-500 transition flex items-center space-x-2 shadow-lg hover:shadow-emerald-500/30 disabled:bg-slate-700"
                                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                            >
                                <ShieldCheck className="w-5 h-5" />
                                <span>Mark as Fixed</span>
                            </motion.button>
                        )}

                        {/* Set In Progress Button */}
                        {!isResolved && !isProgress && (
                            <motion.button
                                onClick={() => { onChangeStatus(bugId, 'in_progress'); onClose(); }}
                                className="px-6 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-500 transition flex items-center space-x-2 shadow-lg hover:shadow-blue-500/30"
                                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                            >
                                <Zap className="w-5 h-5" />
                                <span>Set In Progress</span>
                            </motion.button>
                        )}

                        {/* Re-open Button */}
                        {isResolved && (
                            <motion.button
                                onClick={() => { onChangeStatus(bugId, 'open'); onClose(); }}
                                className="px-6 py-2 rounded-xl bg-slate-700 text-white font-semibold hover:bg-slate-600 transition"
                                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                            >
                                <Clock className="w-5 h-5" />
                                <span>Re-open Issue</span>
                            </motion.button>
                        )}
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

// 3. Main BugTracker Component
export default function BugTracker() {
    const { user } = useAuth();
    const [vulns, setVulns] = useState([]); // Open issues (scanned)
    const [resolvedVulns, setResolvedVulns] = useState([]); // Resolved issues
    const [inProgressVulns, setInProgressVulns] = useState([]); // Issues currently being fixed
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("all"); // Severity filter
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all"); // Changed default to 'all' to show a complete view on load
    const [selectedBug, setSelectedBug] = useState(null);
    const [sortConfig, setSortConfig] = useState({ key: 'severity', direction: 'descending' });


    // --- Core Handler for Moving Bugs ---
    const updateBug = useCallback((bugId, newStatus) => {
        // 1. Identify which array the bug currently resides in
        const allLists = [
            { list: vulns, setter: setVulns, currentStatus: 'open' },
            { list: inProgressVulns, setter: setInProgressVulns, currentStatus: 'in_progress' },
            { list: resolvedVulns, setter: setResolvedVulns, currentStatus: 'resolved' }
        ];

        let bugToMove = null;
        let currentListIndex = -1;
        let currentListSetter = null;
        let currentStatus = null;

        for (const listData of allLists) {
            // Use loose comparison for safety, checking both keys
            const index = listData.list.findIndex(b => b.scan_id === bugId || b.id === bugId);
            if (index !== -1) {
                bugToMove = listData.list[index];
                currentListIndex = index;
                currentListSetter = listData.setter;
                currentStatus = listData.currentStatus;
                break;
            }
        }

        if (!bugToMove || currentStatus === newStatus) {
            // Already in the target state or not found
            if (!bugToMove) console.error("Bug not found for status update:", bugId);
            return;
        }

        // 2. Remove the bug from its current list
        currentListSetter(prev => prev.filter((_, i) => i !== currentListIndex));

        // 3. Add the bug to the new list with the updated status
        const newBugState = { ...bugToMove, status: newStatus };

        if (newStatus === 'resolved') {
            setResolvedVulns(prev => [newBugState, ...prev]);
        } else if (newStatus === 'in_progress') {
            setInProgressVulns(prev => [newBugState, ...prev]);
        } else { // 'open'
            setVulns(prev => [newBugState, ...prev]);
        }

        // 4. Update Supabase (Placeholder)
        // NOTE: In a real app, this is where you'd update the DB.
        // await supabase.from('vulnerabilities').update({ status: newStatus }).eq('id', bugId);

        // 5. Clear the detail view (Handled by the BugDetailView component's button onClick)
        // setSelectedBug(null);
    }, [vulns, inProgressVulns, resolvedVulns]);

    // Load bugs from Supabase (Automated Scans Only)
    const loadBugs = useCallback(async () => {
        if (!user) {
            setLoading(false);
            return;
        }
        setLoading(true);

        // This should ideally load a *vulnerabilities* table, not *scans* and extract.
        // For this example, we'll keep the existing structure but note the inefficiency.
        const { data: scanData, error: scanError } = await supabase
            .from("scans")
            .select("id, scan_type, target_url, results, created_at") // Added created_at
            .eq("user_id", user.id)
            .eq("status", "completed")
            .order("created_at", { ascending: false });

        if (scanError) {
            console.error("Error loading automated scans:", scanError);
            setLoading(false);
            return;
        }

        const openList = [];
        const inProgressList = [];
        const resolvedList = [];

        for (const scan of scanData || []) {
            const list = scan.results?.vulnerabilities || [];
            list.forEach((v, index) => {
                const bug = {
                    ...v,
                    // Use a more robust unique ID if 'id' from the result is missing
                    id: v.id || `${scan.id}-${index}`,
                    scan_type: scan.scan_type,
                    target_url: scan.target_url,
                    scan_id: scan.id, // Original scan ID reference
                    severity: (v.severity || v.level || "info").toLowerCase(),
                    // IMPORTANT: Status should ideally be loaded from a separate DB column
                    // Since it's dynamically set here, all loaded issues start as 'open'
                    status: v.status || 'open', // Allow DB to override default 'open' if available
                    created_at: scan.created_at, // For sorting by creation time
                };

                // Simple state assignment based on current status (needs persistent storage in a real app)
                if (bug.status === 'resolved') {
                    resolvedList.push(bug);
                } else if (bug.status === 'in_progress') {
                    inProgressList.push(bug);
                } else {
                    openList.push(bug);
                }
            });
        }

        setVulns(openList);
        setInProgressVulns(inProgressList);
        setResolvedVulns(resolvedList);
        setLoading(false);
    }, [user]);

    useEffect(() => {
        if (user) loadBugs();
    }, [user, loadBugs]);

    // COMBINED VULNS: Merges all issues
    const combinedVulns = useMemo(() => {
        return [
            ...vulns,
            ...inProgressVulns,
            ...resolvedVulns
        ];
    }, [vulns, inProgressVulns, resolvedVulns]);


    // Sort Function
    const sortedAndFilteredVulns = useMemo(() => {
        let items = [...combinedVulns];

        // 1. Filtering
        const filteredItems = items.filter((v) => {
            const matchesSearch =
                v.title?.toLowerCase().includes(search.toLowerCase()) ||
                v.target_url?.toLowerCase().includes(search.toLowerCase());

            const matchesSeverity =
                filter === "all" ? true : v.severity === filter;

            const matchesStatus =
                statusFilter === 'all' ? true : v.status === statusFilter;

            return matchesSearch && matchesSeverity && matchesStatus;
        });

        // 2. Sorting
        if (sortConfig.key) {
            filteredItems.sort((a, b) => {
                let aVal = a[sortConfig.key];
                let bVal = b[sortConfig.key];

                // Special handling for severity sort (highest priority first)
                if (sortConfig.key === 'severity') {
                    const severityOrder = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };
                    aVal = severityOrder[a.severity] || 0;
                    bVal = severityOrder[b.severity] || 0;
                }
                
                // Special handling for title/string sort (case-insensitive)
                if (typeof aVal === 'string' && typeof bVal === 'string') {
                    aVal = aVal.toLowerCase();
                    bVal = bVal.toLowerCase();
                }

                if (aVal < bVal) return sortConfig.direction === 'ascending' ? -1 : 1;
                if (aVal > bVal) return sortConfig.direction === 'ascending' ? 1 : -1;
                return 0;
            });
        }

        return filteredItems;
    }, [combinedVulns, search, filter, statusFilter, sortConfig]);

    // Calculate Metrics
    const metrics = useMemo(() => {
        const totalOpen = vulns.length;
        const totalInProgress = inProgressVulns.length;
        const totalResolved = resolvedVulns.length;
        
        // Calculate severity breakdown based on the CURRENTLY VISIBLE/FILTERED list
        const severityCounts = sortedAndFilteredVulns.reduce((acc, vuln) => {
            acc[vuln.severity] = (acc[vuln.severity] || 0) + 1;
            return acc;
        }, { critical: 0, high: 0, medium: 0, low: 0, info: 0 });


        // Calculate Unique Targets across the FULL list (not just filtered)
        const allTargetUrls = new Set(combinedVulns.map(v => v.target_url));
        const uniqueTargets = allTargetUrls.size;

        return {
            ...severityCounts,
            total: combinedVulns.length,
            visibleTotal: sortedAndFilteredVulns.length,
            open: totalOpen,
            in_progress: totalInProgress,
            resolved: totalResolved,
            active: totalOpen + totalInProgress,
            uniqueTargets: uniqueTargets,
        };
    }, [combinedVulns, sortedAndFilteredVulns, vulns, inProgressVulns, resolvedVulns]);

    const metricData = [
        { title: "Total Issues", count: metrics.total, severity: "all", icon: Bug },
        { title: "Active Issues", count: metrics.active, severity: "medium", icon: Zap },
        { title: "Fixed Issues", count: metrics.resolved, severity: "low", icon: ShieldCheck },
        { title: "Critical Severity", count: metrics.critical, severity: "critical", icon: XCircle },
        { title: "Unique Targets", count: metrics.uniqueTargets, severity: "info", icon: Server },
    ];

    // Request Sort function
    const requestSort = (key) => {
        let direction = 'descending';
        if (sortConfig.key === key && sortConfig.direction === 'descending') {
            direction = 'ascending';
        }
        setSortConfig({ key, direction });
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return null;
        return sortConfig.direction === 'ascending' ? <ArrowDown className="w-4 h-4 ml-1 transform rotate-180" /> : <ArrowDown className="w-4 h-4 ml-1" />;
    };


    // --- UI RENDER ---
    return (
        <>
            <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
                {/* Refined Dark Background Gradient */}
                <div className="absolute inset-0 -z-20 bg-gradient-to-b from-[#020410] via-[#040920] to-[#01030d]" />

                <div className="relative z-10 w-full min-h-screen pt-12 pb-16 overflow-auto">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                        className="max-w-[1400px] mx-auto px-6 lg:px-10"
                    >
                        <header className="mb-10">
                            {/* Title: Blue Gradient for Security Theme */}
                            <h1 className="text-5xl md:text-6xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-500 tracking-tight">
                                SECURITY ISSUE TRACKER
                            </h1>
                            <p className="text-slate-400 mt-2 text-xl font-light">
                                Centralized view of all vulnerabilities detected across **{metrics.uniqueTargets}** unique targets.
                            </p>
                        </header>

                        {/* Metrics Grid */}
                        <section className="mb-12">
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-5">
                                {metricData.map((data, index) => (
                                    <MetricCard key={index} {...data} />
                                ))}
                            </div>
                        </section>

                        {/* Filter Bar: Improved Styling */}
                        <div className="flex flex-col md:flex-row gap-4 mb-8 p-5 rounded-2xl bg-slate-900/80 border border-blue-700/50 shadow-xl shadow-blue-900/10 backdrop-blur-md">
                            <div className="relative flex-1">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 z-10" />
                                <input
                                    type="text"
                                    placeholder="Search by title or URL..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full rounded-xl pl-12 pr-5 py-3.5 bg-slate-950/70 border border-slate-700 focus:ring-2 focus:ring-blue-500 text-white placeholder:text-slate-500 transition shadow-inner shadow-black/30"
                                />
                            </div>

                            {/* Severity Filter */}
                            <div className="relative w-full md:w-56">
                                <select
                                    value={filter}
                                    onChange={(e) => setFilter(e.target.value)}
                                    className="w-full rounded-xl px-5 py-3.5 bg-slate-950/70 border border-slate-700 focus:ring-2 focus:ring-blue-500 text-white appearance-none pr-10 transition cursor-pointer"
                                >
                                    <option value="all">All Severities ({metrics.visibleTotal})</option>
                                    <option value="critical" className="text-red-400">Critical ({metrics.critical})</option>
                                    <option value="high" className="text-orange-400">High ({metrics.high})</option>
                                    <option value="medium" className="text-yellow-400">Medium ({metrics.medium})</option>
                                    <option value="low" className="text-green-400">Low ({metrics.low})</option>
                                    <option value="info" className="text-cyan-400">Info ({metrics.info})</option>
                                </select>
                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                            </div>

                            {/* Status Filter */}
                            <div className="relative w-full md:w-56">
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full rounded-xl px-5 py-3.5 bg-slate-950/70 border border-slate-700 focus:ring-2 focus:ring-blue-500 text-white appearance-none pr-10 transition cursor-pointer"
                                >
                                    <option value="all">All Statuses ({metrics.total})</option>
                                    <option value="open">Open ({metrics.open})</option>
                                    <option value="in_progress">In Progress ({metrics.in_progress})</option>
                                    <option value="resolved">Fixed/Resolved ({metrics.resolved})</option>
                                </select>
                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
                            </div>
                        </div>

                        {/* Bug Table View: Refined Styling */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                            className="bg-slate-900/80 backdrop-blur-xl border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden"
                        >
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-800">
                                    <thead className="sticky top-0 z-20">
                                        <tr className="text-slate-400 text-xs uppercase bg-slate-800/90 tracking-widest font-bold border-b border-slate-700">
                                            {/* Severity Column Header */}
                                            <th
                                                onClick={() => requestSort('severity')}
                                                className="py-3 px-6 text-left cursor-pointer hover:text-blue-400 transition duration-200 w-28 whitespace-nowrap"
                                            >
                                                SEVERITY {getSortIcon('severity')}
                                            </th>
                                            {/* Title Column Header */}
                                            <th
                                                onClick={() => requestSort('title')}
                                                className="py-3 px-6 text-left cursor-pointer hover:text-blue-400 transition duration-200"
                                            >
                                                ISSUE TITLE {getSortIcon('title')}
                                            </th>
                                            {/* Status Column Header */}
                                            <th
                                                onClick={() => requestSort('status')}
                                                className="py-3 px-6 text-left cursor-pointer hover:text-blue-400 transition duration-200 w-36 whitespace-nowrap"
                                            >
                                                STATUS {getSortIcon('status')}
                                            </th>
                                            {/* URL Column Header (No sort, too verbose) */}
                                            <th className="py-3 px-6 text-left w-64 whitespace-nowrap hidden lg:table-cell">TARGET URL</th>
                                            {/* Source Column Header */}
                                            <th className="py-3 px-6 text-left w-32 whitespace-nowrap hidden sm:table-cell">SOURCE</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800">
                                        {loading ? (
                                            <tr>
                                                <td colSpan="5" className="p-8 text-center text-slate-500">
                                                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-400 mb-2" />
                                                    **Loading issues...**
                                                </td>
                                            </tr>
                                        ) : sortedAndFilteredVulns.length === 0 ? (
                                            <tr>
                                                <td colSpan="5" className="p-8 text-center text-slate-400">
                                                    <AlertCircle className="w-6 h-6 mx-auto mb-2 text-yellow-500" />
                                                    No issues match the current filter criteria.
                                                </td>
                                            </tr>
                                        ) : (
                                            <AnimatePresence initial={false}>
                                                {sortedAndFilteredVulns.map((vuln) => {
                                                    const isSelected = selectedBug && (selectedBug.id === vuln.id); // Check against the specific unique ID
                                                    const severityClass = getSeverityColor(vuln.severity);
                                                    const rowClass = isSelected ? 'bg-blue-900/40 border-l-4 border-blue-500' : 'hover:bg-slate-800/80 transition-colors border-l-4 border-transparent';

                                                    return (
                                                        <motion.tr
                                                            key={vuln.id}
                                                            initial={{ opacity: 0, y: 10 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            exit={{ opacity: 0, y: -10 }}
                                                            transition={{ duration: 0.3 }}
                                                            onClick={() => setSelectedBug(vuln)}
                                                            className={`cursor-pointer ${rowClass} group`}
                                                        >
                                                            <td className="py-3 px-6">
                                                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${severityClass} uppercase`}>
                                                                    {vuln.severity}
                                                                </span>
                                                            </td>
                                                            <td className={`py-3 px-6 text-sm font-medium transition-all ${vuln.status === 'resolved' ? 'line-through text-slate-500' : 'text-white group-hover:text-blue-300'}`}>
                                                                {vuln.title || vuln.name || vuln.type}
                                                            </td>
                                                            <td className="py-3 px-6 whitespace-nowrap">
                                                                {getStatusBadge(vuln.status)}
                                                            </td>
                                                            <td className="py-3 px-6 text-slate-400 text-xs truncate max-w-xs hidden lg:table-cell font-mono">
                                                                {vuln.target_url || 'N/A'}
                                                            </td>
                                                            <td className="py-3 px-6 text-slate-500 text-xs whitespace-nowrap hidden sm:table-cell">
                                                                {vuln.scan_type?.replace(/_/g, " ")}
                                                            </td>
                                                        </motion.tr>
                                                    );
                                                })}
                                            </AnimatePresence>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                    </motion.div>
                </div>
            </div>

            {/* Bug Detail Modal */}
            <BugDetailView
                bug={selectedBug}
                onClose={() => setSelectedBug(null)}
                onChangeStatus={updateBug}
            />
        </>
    );
}