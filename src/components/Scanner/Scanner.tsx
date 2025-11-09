import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
  Variants,
} from "framer-motion";
// --- UPDATED Lucide Imports ---
import {
  Search,
  Play,
  StopCircle,
  Download,
  AlertCircle,
  CheckCircle,
  Loader2,
  Layers, // Kept, but now used for Tech Stack
  Bug,
  X,
  Zap,
  Lock,
  Shield,
  Code,
  Database,
  Key,
  Server,
  Eye,
  List, // Kept for "All Issues" filter
  FileText,
  BrainCircuit,
  History,
  ArrowUpDown,
  Copy,
  ShieldCheck,
  Check,
  // --- NEW Semantically Better Icons ---
  Waypoints, // For Port Scan
  FileCode, // For Headers
  ShieldAlert, // For Basic Vulnerability
  BookMarked, // For DNS Lookup
  AppWindow, // For WebApp Scan
  SlidersHorizontal, // For Misconfig Scan
} from "lucide-react";

// --- Imports for Markdown and Syntax Highlighting ---
import ReactMarkdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { atomDark } from "react-syntax-highlighter/dist/esm/styles/prism";

// TODO: Move to environment variables for production
const BACKEND_URL = "http://localhost:8000";
const AI_BACKEND_URL = "http://localhost:5000/api/chat";

// --- Helper func to create unique ID for a vulnerability ---
const getVulnId = (vuln: any): string => {
  return `${vuln.title || vuln.name}-${vuln.affected_url || "N/A"}`;
};

// --- Helper Component for Animated Counters (UNCHANGED) ---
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

// --- Helper Component for Animated Typing Effect (UNCHANGED) ---
function TypingIndicator({ text }: { text: string }) {
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));
  const displayText = useTransform(rounded, (latest) => text.slice(0, latest));
  useEffect(() => {
    const controls = animate(count, text.length, {
      type: "tween",
      duration: 1,
      ease: "easeInOut",
      repeat: Infinity,
      repeatType: "reverse",
      repeatDelay: 2,
    });
    return () => controls.stop();
  }, [count, text.length]);
  return <motion.span>{displayText}</motion.span>;
}

// --- Helper Component for Scan Type Buttons (UI Polished) ---
function ScanTypeButton({
  type,
  selected,
  onClick,
  disabled,
}: {
  type: { id: string; name: string; desc: string; icon: JSX.Element };
  selected: boolean;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      key={type.id}
      onClick={onClick}
      disabled={disabled}
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`
        group text-left p-4 rounded-xl transition-all duration-200
        flex flex-col items-start gap-2 h-full backdrop-blur-sm
        border-2 shadow-md hover:shadow-lg
        ${
          selected
            ? "border-cyan-500 bg-cyan-900/40 shadow-cyan-900/50"
            : "border-slate-800 bg-slate-800/40 hover:border-cyan-600"
        }
        disabled:opacity-60 disabled:cursor-not-allowed
      `}
    >
      <div className="flex items-center justify-between w-full">
        <div className="p-2 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-600 text-cyan-400 group-hover:text-cyan-300 transition-all duration-300 group-hover:border-cyan-500 group-hover:scale-110 group-hover:shadow-md">
          {type.icon}
        </div>
      </div>
      <div className="font-bold text-sm text-white mt-1">{type.name}</div>
      <div
        className="text-xs text-slate-400 mt-0 truncate w-full"
        title={type.desc}
      >
        {type.desc}
      </div>
    </motion.button>
  );
}

// --- Helper Component for Severity Filter Buttons (UI Polished) ---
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
    <button
      onClick={onClick}
      className={`
        p-4 rounded-xl text-left transition-all duration-200 border
        ${
          active
            ? `ring-2 ring-offset-2 ring-offset-slate-900 scale-105 shadow-lg ${color}`
            : `hover:scale-105 opacity-80 hover:opacity-100 ${color}`
        }
      `}
    >
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-2xl font-bold">
          <AnimatedCounter value={count} />
        </span>
      </div>
      <div className="text-sm font-semibold capitalize mt-1">{sev}</div>
    </button>
  );
}

// --- NEW: Helper Component for Sort Buttons ---
function SortButton({
  label,
  sortKey,
  sortConfig,
  onClick,
}: {
  label: string;
  sortKey: string;
  sortConfig: { key: string; direction: "asc" | "desc" };
  onClick: (key: string) => void;
}) {
  const isActive = sortConfig.key === sortKey;
  return (
    <button
      onClick={() => onClick(sortKey)}
      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition ${
        isActive
          ? "bg-cyan-600/20 text-cyan-300"
          : "bg-slate-700/50 hover:bg-slate-700 text-slate-400"
      }`}
    >
      {label}
      {isActive ? (
        sortConfig.direction === "desc" ? (
          <ArrowUpDown className="w-4 h-4 transform" />
        ) : (
          <ArrowUpDown className="w-4 h-4 transform rotate-180" />
        )
      ) : (
        <ArrowUpDown className="w-4 h-4 opacity-50" />
      )}
    </button>
  );
}

// --- Component Logic ---
export default function Scanner() {
  const { user } = useAuth();
  const [targetUrl, setTargetUrl] = useState("");
  const [scanType, setScanType] = useState("detailed");
  const [scanning, setScanning] = useState(false);
  const [currentScanId, setCurrentScanId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<any>(null);
  const [error, setError] = useState("");
  const [subscription, setSubscription] = useState<any>(null);
  const [isValidUrl, setIsValidUrl] = useState(false);
  const [severityFilter, setSeverityFilter] = useState<string | null>(null);
  const [debouncedUrl, setDebouncedUrl] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeVuln, setActiveVuln] = useState<any>(null);

  // --- STATE MODIFIED: Per-item loading for "Add Report" ---
  const [reportingVulns, setReportingVulns] = useState(new Set<string>());

  const [reportAddedToast, setReportAddedToast] = useState<string | null>(null);
  const [aiAnalysisToast, setAiAnalysisToast] = useState<string | null>(null);
  const [aiAnalysisLoading, setAiAnalysisLoading] = useState(false);

  // --- NEW STATE: Scan History ---
  const [historyOpen, setHistoryOpen] = useState(false);
  const [scanHistory, setScanHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // --- RE-ADDED: State for polling interval ---
  const [pollIntervalId, setPollIntervalId] = useState<NodeJS.Timeout | null>(
    null
  );

  // --- NEW STATE: Enhanced Progress ---
  const [currentTask, setCurrentTask] = useState("");

  // --- NEW STATE: Search and Sort for Results ---
  const [searchTerm, setSearchTerm] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: "asc" | "desc";
  }>({
    key: "severity",
    direction: "desc",
  });

  // --- useEffect hook for URL debouncing (UNCHANGED) ---
  useEffect(() => {
    setIsTyping(true);
    const handler = setTimeout(() => {
      setDebouncedUrl(targetUrl);
      setIsTyping(false);
    }, 300);
    return () => {
      clearTimeout(handler);
    };
  }, [targetUrl]);

  // --- useEffect hook for URL validation (UNCHANGED) ---
  useEffect(() => {
    if (debouncedUrl) {
      setIsValidUrl(validateUrl(debouncedUrl));
    } else {
      setIsValidUrl(false);
    }
  }, [debouncedUrl]);

  // --- useEffect hook to load subscription (UNCHANGED) ---
  useEffect(() => {
    if (user) loadSubscription();
  }, [user]);

  // --- RE-ADDED: useEffect hook for polling cleanup ---
  useEffect(() => {
    // Clear interval on component unmount
    return () => {
      if (pollIntervalId) {
        clearInterval(pollIntervalId);
      }
    };
  }, [pollIntervalId]);

  // --- Core Functions ---
  const loadSubscription = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    setSubscription(data);
  };

  // --- `getScanIcon` function UPDATED with more semantic icons ---
  const getScanIcon = (id: string) => {
    switch (id) {
      case "port_scan":
        return <Waypoints className="w-5 h-5" />; // Better: Represents multiple network points/ports
      case "ssl_check":
        return <Lock className="w-5 h-5" />;
      case "headers":
        return <FileCode className="w-5 h-5" />; // Better: Represents the text/code content of headers
      case "vulnerability":
        return <ShieldAlert className="w-5 h-5" />; // Better: More specific "Security Alert"
      case "waf":
        return <Shield className="w-5 h-m-5" />;
      case "xss":
        return <Code className="w-5 h-5" />;
      case "sql_injection":
        return <Database className="w-5 h-5" />;
      case "tech_stack":
        return <Layers className="w-5 h-5" />; // Better: Represents a "stack" of technologies
      case "dns_lookup_scanner":
        return <BookMarked className="w-5 h-5" />; // Better: Represents a "lookup" or address book
      case "detailed":
        return <Zap className="w-5 h-5" />;
      case "webapp_scan":
        return <AppWindow className="w-5 h-5" />; // Better: Represents a web "application window"
      case "auth_scan":
        return <Key className="w-5 h-5" />;
      case "api_scan":
        return <Server className="w-5 h-5" />;
      case "passive":
        return <Eye className="w-5 h-5" />;
      case "basic":
        return <CheckCircle className="w-5 h-5" />;
      case "misconfig_scan":
        return <SlidersHorizontal className="w-5 h-5" />; // Better: Represents "configurations" or "settings"
      default:
        return <Search className="w-5 h-5" />;
    }
  };

  const scanTypes = [
    {
      id: "port_scan",
      name: "Port Scan",
      desc: "Scans open ports to find accessible services.",
    },
    {
      id: "ssl_check",
      name: "SSL/TLS Check",
      desc: "Verifies SSL certificates and ciphers.",
    },
    {
      id: "headers",
      name: "Header Analysis",
      desc: "Analyzes HTTP headers for security issues.",
    },
    {
      id: "vulnerability",
      name: "Basic Vulnerability",
      desc: "Finds common web security flaws.",
    },
    { id: "waf", name: "WAF Detection", desc: "Detects Web Application Firewalls." },
    {
      id: "xss",
      name: "XSS Scanner",
      desc: "Tests for Cross-Site Scripting vulnerabilities.",
    },
    {
      id: "sql_injection",
      name: "SQL Injection",
      desc: "Detects SQL Injection flaws.",
    },
    {
      id: "tech_stack",
      name: "Tech Stack Detection",
      desc: "Identifies CMS, frameworks, and libs.",
    },
    // --- NEW ---
    {
      id: "dns_lookup_scanner",
      name: "DNS Lookup",
      desc: "Finds DNS records (A, CNAME, MX, etc.) for the target.",
    },
    // --- END NEW ---
    { id: "detailed", name: "Detailed Scan", desc: "Performs a full deep audit." },
    {
      id: "webapp_scan",
      name: "Web Application Scan",
      desc: "A comprehensive audit of the entire web application surface.",
    },
    {
      id: "auth_scan",
      name: "Authenticated Scanning",
      desc: "Deep-dive scan that requires login credentials for internal coverage.",
    },
    {
      id: "api_scan",
      name: "API Scanning",
      desc: "Specialized tests for REST/GraphQL endpoints, logic, and authorization.",
    },
    {
      id: "passive",
      name: "Passive Scan",
      desc: "Non-intrusive scan to gather publicly available information without direct testing.",
    },
    {
      id: "basic",
      name: "Basic Scan",
      desc: "Quick check for common misconfigurations and low-hanging fruit vulnerabilities.",
    },
    {
      id: "misconfig_scan",
      name: "Cookie/Domain Check",
      desc: "Check your web application for cross-domain misconfigurations, insecure cookies, and vulnerable configurations.",
    },
  ].map((t) => ({ ...t, icon: getScanIcon(t.id) }));

  const validateUrl = (url: string) => {
    const urlRegex =
      /^(https?:\/\/)((([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,})|localhost|(((\d{1,3}\.){3}\d{1,3})))(:\d+)?(\/.*)?$/;
    return urlRegex.test(url);
  };

  // --- `startScan` logic UPDATED to set initial task ---
  const startScan = async () => {
    setError("");
    if (!targetUrl) return setError("Please enter a target URL");
    if (!isValidUrl)
      return setError(
        "Please enter a valid URL (e.g., [https://example.com](https://example.com) or http://localhost:3000)"
      );
    if (!subscription || subscription.scans_used >= subscription.scans_limit)
      return setError("Scan limit reached. Please upgrade your plan.");

    setScanning(true);
    setProgress(0);
    setCurrentTask("Initializing scan..."); // --- NEW ---
    setResults(null);
    const scanId = crypto.randomUUID();

    try {
      setCurrentScanId(scanId);
      await supabase.from("scans").insert([
        {
          id: scanId,
          user_id: user!.id,
          target_url: targetUrl,
          scan_type: scanType,
          status: "pending",
          started_at: new Date().toISOString(),
        },
      ]);

      await supabase
        .from("subscriptions")
        .update({ scans_used: subscription.scans_used + 1 })
        .eq("user_id", user!.id);

      await fetch(`${BACKEND_URL}/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scan_id: scanId,
          target_url: targetUrl,
          scan_type: scanType,
        }),
      });

      pollScanStatus(scanId);
      loadSubscription();
    } catch (err: any) {
      setError(err.message || "Failed to start scan");
      setScanning(false);
      setCurrentScanId(null);
      setCurrentTask(""); // --- NEW ---
      if (subscription) {
        try {
          await supabase
            .from("subscriptions")
            .update({ scans_used: subscription.scans_used })
            .eq("user_id", user!.id);
          await supabase
            .from("scans")
            .update({
              status: "failed",
              results: { error: err.message || "Failed to start" },
            })
            .eq("id", scanId);
          loadSubscription();
        } catch (revertErr) {
          console.error("Failed to revert scan count/status:", revertErr);
        }
      }
    }
  };

  // --- `pollScanStatus` function UPDATED to get `current_task` ---
  const pollScanStatus = async (scanId: string) => {
    if (pollIntervalId) {
      clearInterval(pollIntervalId);
    }
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/scan/${scanId}/status`);
        const data = await response.json();
        setProgress(data.progress || 0);
        // --- NEW: Update the current task ---
        setCurrentTask(data.current_task || "Scanning...");

        if (data.status === "completed") {
          clearInterval(interval);
          setPollIntervalId(null);
          setCurrentTask("Scan complete! Fetching results..."); // --- NEW ---
          // Fetch final results
          const resultsResponse = await fetch(
            `${BACKEND_URL}/scan/${scanId}/results`
          );
          const resultsData = await resultsResponse.json();
          setResults(resultsData.results);
          setSeverityFilter(null);
          // Update scan in Supabase with results
          await supabase
            .from("scans")
            .update({
              status: "completed",
              results: resultsData.results,
              vulnerability_count:
                resultsData.results?.vulnerabilities?.length || 0,
              completed_at: new Date().toISOString(),
            })
            .eq("id", scanId);
          setScanning(false);
          setCurrentScanId(null);
          setCurrentTask(""); // --- NEW ---
        } else if (["failed", "stopped"].includes(data.status)) {
          clearInterval(interval);
          setPollIntervalId(null);
          setError(data.error || "Scan failed");
          setScanning(false);
          setCurrentScanId(null);
          setCurrentTask(""); // --- NEW ---
        }
      } catch {
        clearInterval(interval);
        setPollIntervalId(null);
        setError("Failed to fetch scan status");
        setScanning(false);
        setCurrentTask(""); // --- NEW ---
      }
    }, 1500);
    setPollIntervalId(interval);
  };

  // --- `stopScan` logic REVERTED to clear poll interval ---
  const stopScan = async () => {
    if (!currentScanId) return;
    if (pollIntervalId) {
      clearInterval(pollIntervalId);
      setPollIntervalId(null);
    }
    try {
      await fetch(`${BACKEND_URL}/scan/${currentScanId}/stop`, {
        method: "POST",
      });
      await supabase
        .from("scans")
        .update({
          status: "stopped",
          completed_at: new Date().toISOString(),
        })
        .eq("id", currentScanId);
      setScanning(false);
      setCurrentScanId(null);
      setProgress(0);
      setCurrentTask(""); // --- NEW ---
    } catch (err) {
      console.error("Failed to stop scan:", err);
    }
  };

  // --- `exportPDF` logic (UNCHANGED) ---
  const exportPDF = async () => {
    if (!results) return;
    try {
      const response = await fetch(`${BACKEND_URL}/report/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scan_data: {
            target_url: targetUrl,
            scan_type: scanType,
            status: "completed",
            results,
          },
        }),
      });
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `security_report_${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export PDF:", err);
    }
  };

  const openDetails = (vuln: any) => {
    setActiveVuln(vuln);
    setDetailsOpen(true);
  };

  // --- Reusable AI Fetching Function (UNCHANGED) ---
  const fetchAIAnalysis = async (vuln: any): Promise<string> => {
    const prompt = `Analyze the following web vulnerability discovered during a security scan. Provide a simplified explanation for a junior developer, a clear impact assessment, and suggest specific, modern mitigation code examples or configuration changes if possible. Format your response using Markdown (e.g., headings, bold text, code blocks).
          * **Vulnerability Title:** ${
            vuln.title || vuln.name || "Unknown"
          }
          * **Severity:** ${vuln.severity || vuln.level || "info"}
          * **Description:** ${
            vuln.description || vuln.summary || "No description provided."
          }
          * **Affected URL:** ${vuln.affected_url || "N/A"}
          * **Technical Evidence:** ${
            vuln.evidence || "No technical evidence recorded."
          }
          * **Context:** This was found on target URL: ${targetUrl}.
    `; // --- UPDATED: Added "Format your response" to prompt ---
    try {
      const response = await fetch(AI_BACKEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
      });
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      return data.reply || "The AI analysis failed to return a valid response.";
    } catch (e) {
      console.error("AI Analysis Failed:", e);
      setError(
        "Failed to get AI analysis. Is the AI server running on port 5000?"
      );
      throw e;
    }
  };

  // --- `askAIAnalysis` logic (UNCHANGED) ---
  const askAIAnalysis = async (vuln: any) => {
    setAiAnalysisLoading(true);
    setAiAnalysisToast("Sending vulnerability report for AI analysis...");
    try {
      const aiResponseText = await fetchAIAnalysis(vuln);
      const updatedVuln = {
        ...vuln,
        ai_analysis: aiResponseText,
      };
      setActiveVuln(updatedVuln);
      setResults((currentResults: any) => {
        const newVulnerabilities = currentResults.vulnerabilities.map(
          (v: any) => {
            if (
              v.title === vuln.title &&
              v.affected_url === vuln.affected_url
            ) {
              return updatedVuln;
            }
            return v;
          }
        );
        return { ...currentResults, vulnerabilities: newVulnerabilities };
      });
      setDetailsOpen(true);
      setAiAnalysisToast("AI analysis received! Check the details window.");
    } catch (e) {
      setAiAnalysisToast("AI Analysis Failed. Check server console for details.");
    } finally {
      setAiAnalysisLoading(false);
      setTimeout(() => setAiAnalysisToast(null), 4000);
    }
  };

  // --- `addVulnerabilityReport` (Was `addToBugTracker`) ---
  // --- Uses per-item loading state and new text ---
  const addVulnerabilityReport = async (vuln: any) => {
    if (!user) return setError("Please sign in to add reports");

    const id = getVulnId(vuln);
    if (reportingVulns.has(id)) return; // Already adding

    setReportingVulns((prev) => new Set(prev).add(id));
    setReportAddedToast("Adding Report...");

    try {
      let aiAnalysisText = vuln.ai_analysis;

      if (!aiAnalysisText) {
        setReportAddedToast("Running AI analysis first...");
        try {
          aiAnalysisText = await fetchAIAnalysis(vuln);
          const updatedVuln = { ...vuln, ai_analysis: aiAnalysisText };
          setActiveVuln(updatedVuln);
          setResults((currentResults: any) => {
            if (!currentResults) return null;
            const newVulnerabilities = currentResults.vulnerabilities.map(
              (v: any) => {
                if (
                  v.title === vuln.title &&
                  v.affected_url === vuln.affected_url
                ) {
                  return updatedVuln;
                }
                return v;
              }
            );
            return { ...currentResults, vulnerabilities: newVulnerabilities };
          });
        } catch (e) {
          setReportAddedToast(null);
          setAiAnalysisToast("AI analysis failed, but still adding report...");
          setTimeout(() => setAiAnalysisToast(null), 4000);
          aiAnalysisText = "AI analysis failed to run.";
        }
      }

      const { data: existing } = await supabase
        .from("bug_reports") // Your table is still "bug_reports"
        .select("id")
        .eq("user_id", user.id)
        .eq("title", vuln.title || vuln.name || "Vulnerability")
        .eq("affected_url", vuln.affected_url || "N/A")
        .limit(1)
        .maybeSingle();

      if (existing) {
        setReportAddedToast("Already in Report!");
      } else {
        const baseDescription =
          vuln.description || vuln.summary || "No detailed description available.";
        const bugDescription = `**Vulnerability Description:**\n${baseDescription}\n\n---\n\n**🤖 AI-Generated Analysis:**\n${aiAnalysisText}`;
        const updatedVulnWithAI = { ...vuln, ai_analysis: aiAnalysisText };
        const { ai_analysis, ...restOfVulnData } = updatedVulnWithAI;
        const extraData = JSON.stringify(restOfVulnData || {});

        await supabase.from("bug_reports").insert([
          {
            user_id: user.id,
            scan_id: results?.scan_id || currentScanId || null,
            title: vuln.title || vuln.name || "Vulnerability",
            severity: vuln.severity || vuln.level || "info",
            description: bugDescription,
            affected_url: vuln.affected_url || "N/A",
            extra: extraData,
            created_at: new Date().toISOString(),
          },
        ]);
        setReportAddedToast("Report Added!");
      }
      setTimeout(() => setReportAddedToast(null), 2500);
    } catch (e) {
      console.error("Report add failed", e);
      setError("Failed to add report");
      setReportAddedToast(null);
    } finally {
      setReportingVulns((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setTimeout(() => {
        setReportAddedToast((prev) =>
          prev === "Adding Report..." ||
          prev === "Running AI analysis first..."
            ? null
            : prev
        );
      }, 2500);
    }
  };

  // --- NEW FUNCTION: Load Scan History ---
  const loadScanHistory = async () => {
    if (!user) return;
    setLoadingHistory(true);
    setHistoryOpen(true);
    try {
      const { data, error } = await supabase
        .from("scans")
        .select("*")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      setScanHistory(data || []);
    } catch (err: any) {
      setError(err.message || "Failed to load scan history");
    } finally {
      setLoadingHistory(false);
    }
  };

  // --- NEW FUNCTION: Load a past scan from history ---
  const loadPastScan = (scan: any) => {
    if (!scan || !scan.results) return;

    setTargetUrl(scan.target_url);
    setScanType(scan.scan_type);
    setResults(scan.results);
    setSeverityFilter(null); // Reset filter
    setSearchTerm(""); // --- NEW: Reset search
    setSortConfig({ key: "severity", direction: "desc" }); // --- NEW: Reset sort
    setHistoryOpen(false); // Close history modal
  };

  // --- Severity and Memo hooks (UNCHANGED) ---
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

  const severityCounts = useMemo(() => {
    if (!results?.vulnerabilities) {
      return { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    }
    return results.vulnerabilities.reduce(
      (acc: any, vuln: any) => {
        const severity = (vuln.severity || vuln.level || "info").toLowerCase();
        if (acc[severity] !== undefined) {
          acc[severity]++;
        }
        return acc;
      },
      { critical: 0, high: 0, medium: 0, low: 0, info: 0 }
    );
  }, [results]);

  // --- NEW: Helper function to calculate Health Score ---
  const calculateHealthScore = (counts: typeof severityCounts) => {
    if (
      !counts ||
      (counts.critical === 0 &&
        counts.high === 0 &&
        counts.medium === 0 &&
        counts.low === 0)
    ) {
      return 100;
    }
    // Weighted deduction from 100
    let score = 100;
    score -= counts.critical * 10;
    score -= counts.high * 5;
    score -= counts.medium * 2;
    score -= counts.low * 1;
    return Math.max(0, score); // Score cannot be negative
  };

  // --- NEW: Memo hook for Health Score ---
  const healthScore = useMemo(
    () => calculateHealthScore(severityCounts),
    [severityCounts]
  );
  const healthScoreColor = useMemo(() => {
    if (healthScore > 80) return "text-emerald-400";
    if (healthScore > 50) return "text-yellow-400";
    return "text-red-400";
  }, [healthScore]);

  // --- NEW: Helper function to get path counts for heatmap ---
  const getVulnerabilityPathCounts = (vulnerabilities: any[]) => {
    const pathCounts: Record<string, number> = {};
    vulnerabilities.forEach((vuln) => {
      const urlString = vuln.affected_url || "";
      try {
        const url = new URL(urlString);
        // Use the pathname (e.g., /user/login, /api/v1/data)
        const path = url.pathname.replace(/\/+$/, "") || "/"; // Normalize and default to "/"
        pathCounts[path] = (pathCounts[path] || 0) + 1;
      } catch (e) {
        // Handle invalid or missing URL, group them under "misc"
        pathCounts["/ (Root/Misc)"] = (pathCounts["/ (Root/Misc)"] || 0) + 1;
      }
    });

    // Convert to array of {path, count} and sort by count descending
    return Object.entries(pathCounts)
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Limit to top 10 most vulnerable paths
  };

  // --- NEW: Memo hook for Path Counts (Heatmap Data) ---
  const vulnerabilityPathCounts = useMemo(
    () => (results?.vulnerabilities ? getVulnerabilityPathCounts(results.vulnerabilities) : []),
    [results?.vulnerabilities]
  );

  // --- NEW: Helper function to set sorting ---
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

  // --- UPDATED: `filteredResults` is now `processedResults` and includes Search & Sort ---
  const processedResults = useMemo(() => {
    if (!results?.vulnerabilities) return [];

    // 1. Severity Filter
    let items =
      severityFilter === null
        ? results.vulnerabilities
        : results.vulnerabilities.filter(
            (vuln: any) =>
              (vuln.severity || vuln.level || "info").toLowerCase() ===
              severityFilter
          );

    // 2. Search Term Filter (This is where the heatmap click applies the filter)
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      items = items.filter(
        (v: any) =>
          (v.title || v.name || "").toLowerCase().includes(lowerSearch) ||
          (v.description || v.summary || "").toLowerCase().includes(lowerSearch) ||
          (v.affected_url || "").toLowerCase().includes(lowerSearch)
      );
    }

    // 3. Sorting
    const severityToValue = (sev: string) => {
      switch (sev) {
        case "critical": return 5;
        case "high": return 4;
        case "medium": return 3;
        case "low": return 2;
        case "info": return 1;
        default: return 0;
      }
    };

    items.sort((a: any, b: any) => {
      let aVal, bVal;
      if (sortConfig.key === "severity") {
        aVal = severityToValue((a.severity || a.level || "info").toLowerCase());
        bVal = severityToValue((b.severity || b.level || "info").toLowerCase());
      } else if (sortConfig.key === "title") {
        aVal = (a.title || a.name || "").toLowerCase();
        bVal = (b.title || b.name || "").toLowerCase();
      } else {
        // 'affected_url'
        aVal = (a.affected_url || "").toLowerCase();
        bVal = (b.affected_url || "").toLowerCase();
      }

      if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });

    return items;
  }, [results, severityFilter, searchTerm, sortConfig]);

  // --- UI/Rendering (Polished) ---
  return (
    <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
      {/* Backgrounds and Header (UNCHANGED) */}
      <div className="absolute inset-0 -z-20 bg-gradient-to-b from-[#020617] via-[#060a1c] to-[#040610]" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-40 animate-pulse-slow"
        style={{
          backgroundImage:
            "radial-gradient(circle at 15% 25%, rgba(0,255,255,0.08), transparent 10%), radial-gradient(circle at 85% 80%, rgba(150,0,255,0.05), transparent 15%), radial-gradient(circle at 50% 50%, rgba(200,255,255,0.02), transparent 30%)",
        }}
      />
      <div className="absolute inset-0 -z-10 opacity-[0.05] bg-[length:50px_50px] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI1IiBoZWlnaHQ9IjUiPgo8cmVjdCB3aWR0aD0iNSIgaGVpZ2h0PSI1IiBmaWxsPSIjMDAwMDAwIi8+CjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiMwZmE0ZjgiLz4KPC9zdmc+')]" />

      {/* Floating UI Top Right (NOW INCLUDES HISTORY) */}
      <motion.div
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="absolute top-6 right-8 z-40 flex items-center gap-4"
      >
        {/* Scan History Button */}
        <button
          onClick={loadScanHistory}
          className="flex items-center gap-2 bg-slate-800/70 backdrop-blur-xl border border-slate-700 px-4 py-2 rounded-full shadow-2xl shadow-cyan-900/50 text-slate-300 hover:text-white hover:border-cyan-500 transition-all"
        >
          <History className="w-4 h-4" />
          <span className="text-xs font-medium uppercase tracking-widest">
            Scan History
          </span>
        </button>

        {/* Scan Limit Badge */}
        {subscription && (
          <div className="flex items-center gap-3 bg-slate-800/70 backdrop-blur-xl border border-slate-700 px-4 py-2 rounded-full shadow-2xl shadow-cyan-900/50">
            <Layers className="w-4 h-4 text-cyan-400" />
            <div className="text-xs text-slate-300 font-medium uppercase tracking-widest">
              Scan Budget
            </div>
            <div className="text-sm font-bold text-white">
              {subscription.scans_used}/
              <span className="text-cyan-400">{subscription.scans_limit}</span>
            </div>
          </div>
        )}
      </motion.div>

      {/* Main Content Area */}
      <div className="relative z-10 w-full min-h-screen pt-8 pb-12 overflow-auto">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
          {/* Header (UI Polished) */}
          <header className="mb-10 text-center">
            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              CYBERNETIC SCANNER
            </h1>
            <p className="text-slate-400 mt-3 text-lg">
              Next-generation asset discovery and threat intelligence platform.
            </p>
          </header>

          {/* Scanner Card (UI Polished) */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-[0_0_50px_rgba(0,180,255,0.15)]"
          >
            <div className="flex flex-col md:flex-row gap-6 md:items-end">
              <div className="flex-1">
                <label className="text-sm text-cyan-400 mb-1 block font-semibold">
                  TARGET URL
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="Enter full URL, e.g., [https://secure-app.com](https://secure-app.com)"
                    disabled={scanning}
                    className="w-full rounded-2xl pl-5 pr-12 py-4 bg-slate-950/50 border border-slate-800 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-lg text-white placeholder:text-slate-500 shadow-inner shadow-black/20 transition-all duration-300"
                  />
                  <div className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5">
                    {scanning && (
                      <Loader2 className="w-full h-full text-cyan-400 animate-spin" />
                    )}
                    {!scanning && targetUrl.length === 0 && (
                      <Search className="w-full h-full text-cyan-400" />
                    )}
                    {!scanning && targetUrl.length > 0 && isTyping && (
                      <Loader2 className="w-full h-full text-slate-500 animate-spin" />
                    )}
                    {!scanning && targetUrl.length > 0 && !isTyping && (
                      isValidUrl ? (
                        <CheckCircle className="w-full h-full text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-full h-full text-rose-400" />
                      )
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-4 flex-shrink-0">
                {!scanning ? (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={startScan}
                    disabled={!targetUrl || !isValidUrl || isTyping}
                    className="flex items-center gap-2 px-6 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 font-bold shadow-xl shadow-cyan-700/30 hover:shadow-cyan-500/40 disabled:opacity-50 transition duration-300"
                  >
                    <Play className="w-5 h-5" /> START SCAN
                  </motion.button>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={stopScan}
                    className="flex items-center gap-2 px-6 py-4 rounded-2xl bg-rose-600 hover:bg-rose-700 font-bold shadow-xl shadow-rose-700/30 transition duration-300"
                  >
                    <StopCircle className="w-5 h-5" /> STOP SCAN
                  </motion.button>
                )}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => exportPDF()}
                  disabled={!results}
                  className="flex items-center gap-2 px-6 py-4 rounded-2xl bg-slate-700 border border-slate-600 hover:bg-slate-600 text-slate-300 font-medium transition disabled:opacity-40"
                >
                  <Download className="w-5 h-5" /> PDF
                </motion.button>
              </div>
            </div>

            <div className="mt-8">
              <h3 className="text-lg font-semibold text-slate-300 mb-3">
                SELECT SCAN PROFILE
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-8 gap-4">
                {scanTypes.map((t) => (
                  <ScanTypeButton
                    key={t.id}
                    type={t}
                    selected={scanType === t.id}
                    onClick={() => setScanType(t.id)}
                    disabled={scanning}
                  />
                ))}
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 p-4 bg-red-600/20 border border-red-600/70 rounded-xl flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                <div className="text-red-300 font-medium text-sm">{error}</div>
              </motion.div>
            )}

            {/* --- UPDATED: Enhanced Scanning Progress --- */}
            {scanning && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-8"
              >
                <div className="flex justify-between mb-2 items-center">
                  <div className="flex items-center gap-2 text-sm font-medium text-cyan-300">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <TypingIndicator text="SCANNING INITIATED..." />
                  </div>
                  <div className="text-sm font-mono text-cyan-400">
                    {progress}%
                  </div>
                </div>
                <div className="w-full bg-slate-800/50 rounded-full h-3.5 shadow-inner shadow-black/30">
                  <motion.div
                    className="h-3.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-400"
                    initial={{ width: "0%" }}
                    animate={{ width: `${progress}%` }}
                    transition={{ ease: "easeInOut", duration: 1.5 }}
                  />
                </div>
                {/* --- NEW: Current Task Display --- */}
                <div className="text-center mt-3 text-sm text-slate-400">
                  {currentTask}
                </div>
              </motion.div>
            )}
          </motion.section>

          {/* Scan Results Area (UI Polished) */}
          <section className="mt-12">
            <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
              Threat Analysis Report
            </h2>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 shadow-[0_0_50px_rgba(0,180,255,0.08)]"
            >
              {!results && !scanning && (
                <div className="py-12 text-center text-slate-400">
                  <motion.div
                    animate={{ scale: [1, 1.1, 1], opacity: [0.6, 1, 0.6] }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  >
                    <Layers className="w-10 h-10 mx-auto mb-4 text-slate-600" />
                  </motion.div>
                  <p className="text-lg">
                    Scan results will appear here upon completion.
                  </p>
                </div>
              )}
              {!results && scanning && (
                <div className="py-12 text-center text-slate-400">
                  <Loader2 className="w-10 h-10 mx-auto mb-4 text-cyan-400 animate-spin" />
                  <p className="text-lg">Awaiting scan results...</p>
                </div>
              )}

              {results && (
                <>
                  {/* --- NEW: Health Score Widget & Heatmap Container --- */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="p-6 bg-slate-800/50 rounded-2xl flex flex-col items-center justify-center gap-4 border border-slate-700 col-span-1"
                    >
                      <ShieldCheck
                        className={`w-12 h-12 flex-shrink-0 ${healthScoreColor}`}
                      />
                      <div className="text-center">
                        <div className="text-sm uppercase text-slate-400 tracking-widest">
                          Security Health Score
                        </div>
                        <div
                          className={`text-4xl font-bold ${healthScoreColor}`}
                        >
                          <AnimatedCounter value={healthScore} />
                          <span className="text-3xl">/100</span>
                        </div>
                      </div>
                    </motion.div>
                    <div className="md:col-span-2">
                      {/* --- INTEGRATING NEW INTERACTIVE HEATMAP --- */}
                      <VulnerabilityHeatmap
                        data={vulnerabilityPathCounts}
                        totalVulnerabilities={results.vulnerabilities?.length || 0}
                        onPathClick={(path) => {
                          setSearchTerm(path);
                          setSeverityFilter(null); // Clear severity filter when applying a path filter
                        }}
                      />
                    </div>
                  </div>
                  {/* --- END Health Score Widget & Heatmap Container --- */}


                  <div className="grid grid-cols-3 md:grid-cols-6 gap-3 mb-6">
                    <SeverityFilterButton
                      sev="All Issues"
                      count={results.vulnerabilities?.length || 0}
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

                  <div className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-4 border-b border-slate-800 pb-4">
                    <div className="p-3 rounded-lg bg-slate-800/50">
                      <div className="text-xs text-slate-400 uppercase tracking-wider">
                        Target
                      </div>
                      <div className="font-medium text-sm text-cyan-400 truncate">
                        {results.url || targetUrl}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/50">
                      <div className="text-xs text-slate-400 uppercase tracking-wider">
                        Scan Type
                      </div>
                      <div className="font-medium text-sm">
                        {scanTypes.find((t) => t.id === scanType)?.name ||
                          scanType}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/50">
                      <div className="text-xs text-slate-400 uppercase tracking-wider">
                        Status
                      </div>
                      <div className="font-medium text-sm text-emerald-400 flex items-center gap-1">
                        <CheckCircle className="w-4 h-4" /> COMPLETED
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/50">
                      <div className="text-xs text-slate-400 uppercase tracking-wider">
                        Filtered Issues
                      </div>
                      <div className="font-medium text-sm text-white">
                        {processedResults.length}
                      </div>
                    </div>
                  </div>

                  {/* --- NEW: Search and Sort Bar --- */}
                  <div className="flex flex-col md:flex-row gap-4 justify-between items-center mb-6">
                    <div className="relative w-full md:w-auto md:flex-1">
                      <input
                        type="text"
                        placeholder="Search vulnerabilities (title, description, URL)..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-500"
                      />
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-400">Sort by:</span>
                      <SortButton
                        label="Severity"
                        sortKey="severity"
                        sortConfig={sortConfig}
                        onClick={requestSort}
                      />
                      <SortButton
                        label="Title"
                        sortKey="title"
                        sortConfig={sortConfig}
                        onClick={requestSort}
                      />
                      <SortButton
                        label="URL"
                        sortKey="affected_url"
                        sortConfig={sortConfig}
                        onClick={requestSort}
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    {processedResults && processedResults.length > 0 ? (
                      processedResults.map((vuln: any, idx: number) => {
                        const id = getVulnId(vuln);
                        const isReporting = reportingVulns.has(id);
                        return (
                          <motion.div
                            layout="position"
                            key={id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: idx * 0.05 }}
                            onClick={() => openDetails(vuln)}
                            className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-xl border border-slate-800 bg-slate-800/40 hover:bg-slate-700/40 hover:border-cyan-600/70 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-lg"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start gap-4">
                                <div
                                  className={`mt-1 h-3 w-3 rounded-full flex-shrink-0 ${getSeverityColor(
                                    vuln.severity || vuln.level || "info"
                                  )}`}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-3 mb-1">
                                    <div
                                      className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getSeverityColor(
                                        vuln.severity || vuln.level || "info"
                                      )}`}
                                    >
                                      {vuln.severity?.toUpperCase() ||
                                        vuln.level?.toUpperCase() ||
                                        "INFO"}
                                    </div>
                                    <div className="font-semibold text-lg text-white truncate">
                                      {vuln.title || vuln.name || vuln.type}
                                    </div>
                                  </div>
                                  <div className="text-sm text-slate-400 truncate">
                                    {vuln.description || vuln.summary}
                                  </div>
                                  {vuln.affected_url && (
                                    <div className="mt-1 text-xs text-slate-500 truncate">
                                      <span className="font-medium">
                                        Affected:
                                      </span>{" "}
                                      <span className="text-cyan-400/80">
                                        {vuln.affected_url}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0 mt-3 lg:mt-0">
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  askAIAnalysis(vuln);
                                }}
                                disabled={aiAnalysisLoading}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-600 text-sm font-medium text-white transition disabled:opacity-60 disabled:cursor-wait"
                              >
                                {aiAnalysisLoading ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Zap className="w-4 h-4" />
                                )}{" "}
                                Ask AI
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDetails(vuln);
                                }}
                                className="px-4 py-2 rounded-xl bg-slate-700/70 border border-slate-600 hover:bg-slate-600/70 text-sm text-slate-300 font-medium transition"
                              >
                                View Details
                              </motion.button>
                              <motion.button
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                                title="Add Report"
                                aria-label="Add Report"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addVulnerabilityReport(vuln);
                                }}
                                disabled={isReporting}
                                className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-60"
                              >
                                {isReporting ? (
                                  <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                  <Bug className="w-5 h-5" />
                                )}
                              </motion.button>
                            </div>
                          </motion.div>
                        );
                      })
                    ) : (
                      <div className="py-8 text-center text-slate-500">
                        <CheckCircle className="w-8 h-8 mx-auto mb-3 text-emerald-500/50" />
                        <p className="text-md">
                          {searchTerm
                            ? "No vulnerabilities match your search."
                            : severityFilter
                            ? `No vulnerabilities found with "${severityFilter}" severity.`
                            : `No significant vulnerabilities detected.`}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </motion.div>
          </section>
        </div>
      </div>

      {/* Toast Notifications (a11y enhanced and text updated) */}
      <AnimatePresence>
        {(reportAddedToast || aiAnalysisToast) && (
          <motion.div
            role="alert" // <-- a11y enhancement
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-50 p-4 rounded-xl shadow-2xl backdrop-blur-lg border font-medium flex items-center gap-3"
            style={{
              backgroundColor: reportAddedToast
                ? "rgba(16, 185, 129, 0.8)"
                : "rgba(147, 51, 234, 0.8)",
              borderColor: reportAddedToast
                ? "rgba(16, 185, 129, 0.6)"
                : "rgba(147, 51, 234, 0.6)",
              color: "white",
            }}
          >
            {reportAddedToast ? (
              <Bug className="w-5 h-5" />
            ) : (
              <Zap className="w-5 h-5" />
            )}
            <span>{reportAddedToast || aiAnalysisToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Details Modal */}
      <AnimatePresence>
        {detailsOpen && activeVuln && (
          <VulnerabilityDetailsModal
            vuln={activeVuln}
            onClose={() => setDetailsOpen(false)}
            onAddToReport={addVulnerabilityReport}
            isReporting={reportingVulns.has(getVulnId(activeVuln))}
            getSeverityColor={getSeverityColor}
            onAskAI={askAIAnalysis}
            aiAnalysisLoading={aiAnalysisLoading}
          />
        )}
      </AnimatePresence>

      {/* NEW: Scan History Modal */}
      <AnimatePresence>
        {historyOpen && (
          <ScanHistoryModal
            onClose={() => setHistoryOpen(false)}
            scans={scanHistory}
            isLoading={loadingHistory}
            onLoadScan={loadPastScan}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// --- NEW COMPONENT: Vulnerability Heatmap Visualization (INTERACTIVE) ---
function VulnerabilityHeatmap({
  data,
  totalVulnerabilities,
  onPathClick,
}: {
  data: { path: string; count: number }[];
  totalVulnerabilities: number;
  onPathClick: (path: string) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="p-5 bg-slate-800/50 rounded-2xl border border-slate-700 text-center text-slate-500">
        <Layers className="w-8 h-8 mx-auto mb-3" />
        <p>No path-specific data to generate the heatmap.</p>
      </div>
    );
  }

  const maxCount = data[0].count; // Highest count is at index 0 after sorting

  return (
    <div className="p-5 bg-slate-800/50 rounded-2xl border border-slate-700 h-full">
      <h3 className="text-xl font-bold text-cyan-400 mb-4 flex items-center gap-2">
        <Layers className="w-5 h-5" /> Top 10 Vulnerable Paths
      </h3>
      <div className="space-y-3">
        {data.map(({ path, count }) => {
          const percentageOfMax = (count / maxCount) * 100;
          const percentageOfTotal = (count / totalVulnerabilities) * 100;

          // Dynamic colors based on density (trending visualization)
          let barColor = "bg-cyan-600";
          if (percentageOfMax > 75) barColor = "bg-red-600";
          else if (percentageOfMax > 50) barColor = "bg-orange-500";
          else if (percentageOfMax > 25) barColor = "bg-yellow-500";

          return (
            <button
              key={path}
              onClick={() => onPathClick(path)} // --- INTERACTIVE CLICK HANDLER ---
              className="relative w-full text-left p-2 rounded-lg transition-all hover:bg-slate-700/50 focus:ring-2 focus:ring-cyan-500 disabled:opacity-70 disabled:cursor-default"
              title={`Click to filter results by path: ${path}`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="text-sm font-medium text-slate-300 truncate max-w-[70%]">
                  {path}
                </span>
                <span className="text-xs font-mono text-white">
                  {count} Issues ({percentageOfTotal.toFixed(1)}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-700">
                <motion.div
                  className={`h-2 rounded-full ${barColor}`}
                  initial={{ width: "0%" }}
                  animate={{ width: `${percentageOfMax}%` }}
                  transition={{ duration: 1.5, ease: "easeOut" }}
                  style={{ width: `${percentageOfMax}%` }} // Ensure width is set for non-initial renders
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// --- Animation Variants for Modal (UNCHANGED) ---
const modalContentVariants: Variants = {
  hidden: { scale: 0.95, y: 20, opacity: 0 },
  visible: {
    scale: 1,
    y: 0,
    opacity: 1,
    transition: {
      type: "spring",
      damping: 20,
      stiffness: 150,
      staggerChildren: 0.07,
      delayChildren: 0.1,
    },
  },
  exit: { scale: 0.95, y: 20, opacity: 0, transition: { duration: 0.2 } },
};

const modalItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } },
};

// --- Details Modal Component (UNCHANGED) ---
function VulnerabilityDetailsModal({
  vuln,
  onClose,
  onAddToReport,
  isReporting,
  getSeverityColor,
  onAskAI,
  aiAnalysisLoading,
}: {
  vuln: any;
  onClose: () => void;
  onAddToReport: (vuln: any) => void;
  isReporting: boolean;
  getSeverityColor: (sev: string) => string;
  onAskAI: (vuln: any) => void;
  aiAnalysisLoading: boolean;
}) {
  const [activeTab, setActiveTab] = useState("details");
  const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    if (vuln.ai_analysis && aiAnalysisLoading === false) {
      setActiveTab("ai");
    }
  }, [vuln.ai_analysis, aiAnalysisLoading]);

  const handleCopy = useCallback((key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedStates((prev) => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setCopiedStates((prev) => ({ ...prev, [key]: false }));
    }, 2000);
  }, []);

  // a11y & Focus Management
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    modalRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", handleEsc);
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Vulnerability Details"
        variants={modalContentVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900/90 backdrop-blur-xl border border-slate-700 w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-[0_0_80px_rgba(0,180,255,0.3)] flex flex-col outline-none"
      >
        <motion.div
          variants={modalItemVariants}
          className="p-8 pb-4 border-b border-slate-700 relative"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white transition"
          >
            <X className="w-6 h-6" />
          </button>
          <h2 className="text-3xl font-bold mb-2 text-white">
            {vuln.title || vuln.name || "Vulnerability Details"}
          </h2>
          <div
            className={`px-3 py-1 rounded-full text-sm font-bold border inline-block mb-4 ${getSeverityColor(
              vuln.severity || vuln.level || "info"
            )}`}
          >
            {vuln.severity?.toUpperCase() ||
              vuln.level?.toUpperCase() ||
              "INFO"}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab("details")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg font-medium transition ${
                activeTab === "details"
                  ? "text-cyan-400 bg-slate-800/50 border-b-2 border-cyan-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText className="w-5 h-5" /> Details
            </button>
            <button
              onClick={() => setActiveTab("ai")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg font-medium transition ${
                activeTab === "ai"
                  ? "text-purple-400 bg-slate-800/50 border-b-2 border-purple-400"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <BrainCircuit className="w-5 h-5" /> AI Analysis
            </button>
          </div>
        </motion.div>

        <motion.div
          variants={modalItemVariants}
          className="p-8 space-y-6 text-slate-300 overflow-y-auto"
        >
          {activeTab === "details" && (
            <motion.div
              key="details"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-6"
            >
              <div>
                <h3 className="text-xl font-semibold text-cyan-400 mb-2">
                  Description
                </h3>
                <p>
                  {vuln.description ||
                    vuln.summary ||
                    "No detailed description available."}
                </p>
              </div>
              {vuln.affected_url && (
                <div>
                  <h3 className="text-xl font-semibold text-cyan-400 mb-2">
                    Affected Resource
                  </h3>
                  <div className="relative">
                    <p className="font-mono bg-slate-800 p-3 pr-12 rounded-lg text-sm break-all">
                      {vuln.affected_url}
                    </p>
                    <button
                      onClick={() =>
                        handleCopy("url", vuln.affected_url)
                      }
                      className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-300"
                    >
                      {copiedStates["url"] ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
              {vuln.evidence && (
                <div>
                  <h3 className="text-xl font-semibold text-cyan-400 mb-2">
                    Technical Evidence
                  </h3>
                  <div className="relative">
                    <SyntaxHighlighter
                      language="bash"
                      style={atomDark}
                      customStyle={{
                        margin: 0,
                        padding: "16px",
                        borderRadius: "8px",
                      }}
                      wrapLines={true}
                      wrapLongLines={true}
                    >
                      {String(vuln.evidence)}
                    </SyntaxHighlighter>
                    <button
                      onClick={() =>
                        handleCopy("evidence", vuln.evidence)
                      }
                      className="absolute top-3 right-3 p-1.5 rounded-md bg-slate-700/50 hover:bg-slate-600 text-slate-300"
                    >
                      {copiedStates["evidence"] ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === "ai" && (
            <motion.div
              key="ai"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
            >
              <h3 className="text-2xl font-bold text-purple-400 mb-3 flex items-center gap-2">
                <Zap className="w-6 h-6" /> AI Security Analysis
              </h3>
              {vuln.ai_analysis && (
                <div className="prose prose-invert prose-slate bg-slate-800/70 p-4 rounded-xl border border-purple-700/50 max-w-none prose-pre:bg-slate-900 prose-pre:border prose-pre:border-slate-700">
                  <ReactMarkdown
                    components={{
                      code({ node, inline, className, children, ...props }) {
                        const match = /language-(\w+)/.exec(className || '');
                        return !inline && match ? (
                          <SyntaxHighlighter
                            style={atomDark}
                            language={match[1]}
                            PreTag="div"
                            {...props}
                          >
                            {String(children).replace(/\n$/, '')}
                          </SyntaxHighlighter>
                        ) : (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        );
                      },
                    }}
                  >
                    {vuln.ai_analysis}
                  </ReactMarkdown>
                </div>
              )}
              {aiAnalysisLoading && (
                <div className="flex items-center justify-center gap-3 p-6 text-lg text-purple-300">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  Generating analysis...
                </div>
              )}
              {!aiAnalysisLoading && !vuln.ai_analysis && (
                <div className="text-center p-6 bg-slate-800/50 rounded-lg border border-slate-700">
                  <p className="text-slate-400 mb-4">
                    Run AI analysis to get a simplified explanation, impact
                    assessment, and mitigation tips.
                  </p>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onAskAI(vuln)}
                    disabled={aiAnalysisLoading}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-purple-700 hover:bg-purple-600 text-base font-medium text-white transition disabled:opacity-60 disabled:cursor-wait mx-auto"
                  >
                    <Zap className="w-5 h-5" /> Generate AI Analysis
                  </motion.button>
                </div>
              )}
            </motion.div>
          )}
        </motion.div>

        <motion.div
          variants={modalItemVariants}
          className="mt-auto p-8 pt-4 flex justify-end border-t border-slate-700"
        >
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onAddToReport(vuln)}
            disabled={isReporting}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold text-white transition disabled:opacity-60 flex items-center gap-2"
          >
            {isReporting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Bug className="w-5 h-5" />
            )}
            {isReporting ? "Adding Report..." : "Add Report"}
          </motion.button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

// --- NEW COMPONENT: Scan History Modal (UNCHANGED) ---
function ScanHistoryModal({
  onClose,
  scans,
  isLoading,
  onLoadScan,
}: {
  onClose: () => void;
  scans: any[];
  isLoading: boolean;
  onLoadScan: (scan: any) => void;
}) {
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

  // a11y Focus Management
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    modalRef.current?.focus();
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Scan History"
        variants={modalContentVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900/90 backdrop-blur-xl border border-slate-700 w-full max-w-2xl max-h-[70vh] rounded-3xl shadow-[0_0_80px_rgba(0,180,255,0.3)] flex flex-col outline-none"
      >
        {/* Header */}
        <motion.div
          variants={modalItemVariants}
          className="p-8 pb-4 border-b border-slate-700 relative"
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-slate-400 hover:text-white transition"
          >
            <X className="w-6 h-6" />
          </button>
          <h2 className="text-3xl font-bold mb-2 text-white">Scan History</h2>
          <p className="text-slate-400">View and load your past 20 scans.</p>
        </motion.div>

        {/* Content */}
        <motion.div
          variants={modalItemVariants}
          className="p-8 space-y-4 text-slate-300 overflow-y-auto"
        >
          {isLoading && (
            <div className="flex justify-center items-center py-10">
              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            </div>
          )}

          {!isLoading && scans.length === 0 && (
            <div className="py-10 text-center text-slate-500">
              <History className="w-10 h-10 mx-auto mb-4" />
              <p>No scan history found.</p>
              <p className="text-sm">Run a scan to see its results here.</p>
            </div>
          )}

          {!isLoading && scans.length > 0 && (
            <div className="space-y-3">
              {scans.map((scan) => (
                <motion.button
                  key={scan.id}
                  onClick={() => onLoadScan(scan)}
                  whileHover={{ scale: 1.02 }}
                  className="w-full text-left flex items-center justify-between p-4 rounded-xl bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700 hover:border-cyan-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!scan.results}
                  title={!scan.results ? "Scan failed or has no results" : "Load this scan"}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-cyan-400 text-sm truncate max-w-md">
                      {scan.target_url}
                    </div>
                    <div className="text-xs text-slate-400">
                      {new Date(scan.started_at).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex-shrink-0 flex items-center gap-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        scan.status === "completed"
                          ? "bg-emerald-600/30 text-emerald-300"
                          : "bg-red-600/30 text-red-300"
                      }`}
                    >
                      {scan.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-700 text-slate-300">
                      {scan.scan_type}
                    </span>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </motion.div>
      </motion.div>
    </motion.div>
  );
}  