import { useState, useMemo } from "react";
import {
  Search,
  AlertTriangle,
  ExternalLink,
  Copy,
  Check,
  Loader2, // Use Loader2 for consistency with Scanner
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface CVEResult {
  id: string;
  title: string;
  description: string;
  cvssScore: number;
  severity: string;
  published: string;
  updated: string;
  affectedProducts: string[];
  references: string[];
}

// --- Animation Variants for simple pop-in ---
const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100 } },
};

export default function CVESearch() {
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<CVEResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedCVE, setSelectedCVE] = useState<CVEResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ✅ Fetch results from your Express backend
  const searchCVE = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);
    setResults([]);
    setSelectedCVE(null);
    try {
      const response = await fetch(
        `http://localhost:5000/api/cve-search?query=${encodeURIComponent(searchQuery)}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Server error");
      }

      if (data.results && Array.isArray(data.results)) {
        setResults(data.results);
      } else {
        setResults([]);
      }
    } catch (err: any) {
      console.error("CVE search error:", err);
      setError(err.message || "Failed to fetch CVE data");
    } finally {
      setLoading(false);
    }
  };

  const copyCVEID = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toUpperCase()) {
      case "CRITICAL":
        return "bg-red-600 border-red-400 text-white";
      case "HIGH":
        return "bg-orange-600 border-orange-400 text-white";
      case "MEDIUM":
        return "bg-yellow-500 border-yellow-400 text-slate-900";
      case "LOW":
        return "bg-emerald-500 border-emerald-400 text-slate-900";
      case "INFO":
        return "bg-cyan-500 border-cyan-400 text-slate-900";
      default:
        return "bg-slate-500 border-slate-400 text-white";
    }
  };

  const getSeverityBorder = (severity: string) => {
    switch (severity.toUpperCase()) {
      case "CRITICAL":
        return "border-red-600 shadow-red-900/50";
      case "HIGH":
        return "border-orange-600 shadow-orange-900/50";
      case "MEDIUM":
        return "border-yellow-600 shadow-yellow-900/50";
      case "LOW":
        return "border-emerald-600 shadow-emerald-900/50";
      case "INFO":
        return "border-cyan-600 shadow-cyan-900/50";
      default:
        return "border-slate-600 shadow-slate-900/50";
    }
  };

  return (
    <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
      {/* Backgrounds (Matched Scanner component) */}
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

      <div className="relative z-10 min-h-screen pt-16 pb-12 px-4">
        <div className="max-w-6xl mx-auto">
          {/* --- Header Section (Matched Scanner component) --- */}
          <div className="mb-10 text-center">
            <h1 className="text-4xl md:text-6xl font-extrabold leading-tight tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              CVE THREAT INTELLIGENCE
            </h1>
            <p className="text-slate-400 mt-3 text-lg">
              Search and analyze Common Vulnerabilities and Exposures (CVE).
            </p>
          </div>

          {/* --- Search Form (Polished) --- */}
          <motion.form
            onSubmit={searchCVE}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mb-12 bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 shadow-[0_0_50px_rgba(0,180,255,0.1)]"
          >
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search CVE by ID, keyword, or product (e.g., CVE-2024-1234, WordPress, Apache)"
                className="w-full px-6 py-4 pr-16 bg-slate-950/50 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-colors text-lg shadow-inner shadow-black/20"
              />
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-gradient-to-r from-cyan-600 to-blue-700 hover:from-cyan-500 hover:to-blue-600 disabled:bg-slate-700 text-white rounded-lg transition-all shadow-lg shadow-cyan-900/50 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Search className="w-6 h-6" />
                )}
              </motion.button>
            </div>
          </motion.form>

          {/* --- Error Message --- */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 p-4 bg-red-600/20 border border-red-600/70 rounded-xl flex items-start gap-3 mb-6"
            >
              <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              <div className="text-red-300 font-medium text-sm">{error}</div>
            </motion.div>
          )}

          {/* --- Detail View (Selected CVE) --- */}
          <AnimatePresence mode="wait">
            {selectedCVE ? (
              <motion.div
                key="details"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.3 }}
                className="mb-8 bg-slate-900/90 backdrop-blur-lg border border-cyan-500/50 rounded-2xl p-8 shadow-2xl shadow-cyan-900/40"
              >
                <div className="flex justify-between items-start border-b border-slate-700 pb-4 mb-6">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-3xl font-extrabold text-cyan-400 break-words mb-2">
                      {selectedCVE.id}
                    </h2>
                    <div className="flex items-center gap-4">
                      <span
                        className={`px-3 py-1 rounded-full text-sm font-bold uppercase tracking-wider ${getSeverityColor(
                          selectedCVE.severity
                        )} shadow-md`}
                      >
                        {selectedCVE.severity}
                      </span>
                      <span className="text-yellow-400 text-xl font-extrabold flex items-center gap-2">
                        <span className="text-slate-400 font-medium text-base">CVSS:</span> {selectedCVE.cvssScore.toFixed(1)} <span className="text-slate-400 font-medium text-base">/ 10</span>
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-3 ml-4 flex-shrink-0">
                    <motion.button
                      onClick={() => copyCVEID(selectedCVE.id)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors text-sm font-medium"
                    >
                      {copied === selectedCVE.id ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy ID
                        </>
                      )}
                    </motion.button>
                    <motion.button
                      onClick={() => setSelectedCVE(null)}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors"
                      aria-label="Back to results"
                    >
                      <X className="w-5 h-5" />
                    </motion.button>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Description */}
                  <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.1 }}>
                    <h3 className="text-slate-300 text-lg font-bold mb-2 border-b border-slate-700 pb-1">
                      Description
                    </h3>
                    <p className="text-slate-300 leading-relaxed text-base bg-slate-800/50 p-4 rounded-lg">
                      {selectedCVE.description}
                    </p>
                  </motion.div>

                  {/* Dates and Metrics */}
                  <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.2 }} className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-slate-800/50 rounded-lg border border-slate-700">
                    <div>
                      <h4 className="text-cyan-400 font-semibold mb-1 text-sm uppercase">Published</h4>
                      <p className="text-slate-200 font-medium">{formatDate(selectedCVE.published)}</p>
                    </div>
                    <div>
                      <h4 className="text-cyan-400 font-semibold mb-1 text-sm uppercase">Last Updated</h4>
                      <p className="text-slate-200 font-medium">{formatDate(selectedCVE.updated)}</p>
                    </div>
                    <div className="col-span-2">
                        <h4 className="text-cyan-400 font-semibold mb-1 text-sm uppercase">CVSS Score</h4>
                        <div className="w-full bg-slate-700 rounded-full h-3">
                            <div 
                                className={`h-3 rounded-full ${getSeverityColor(selectedCVE.severity)}`}
                                style={{ width: `${(selectedCVE.cvssScore / 10) * 100}%` }}
                            ></div>
                        </div>
                        <p className="text-slate-400 text-xs mt-1">Base Score: {selectedCVE.cvssScore.toFixed(1)}/10</p>
                    </div>
                  </motion.div>

                  {/* Affected Products */}
                  {selectedCVE.affectedProducts.length > 0 && (
                    <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.3 }}>
                      <h3 className="text-slate-300 font-bold mb-3 border-b border-slate-700 pb-1">
                        Affected Products
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedCVE.affectedProducts.slice(0, 10).map(
                          (product, idx) => (
                            <span
                              key={idx}
                              className="px-3 py-1 bg-slate-700 text-slate-200 rounded-full text-sm font-medium border border-slate-600"
                            >
                              {product}
                            </span>
                          )
                        )}
                         {selectedCVE.affectedProducts.length > 10 && (
                            <span className="px-3 py-1 bg-slate-800 text-slate-400 rounded-full text-sm font-medium">
                                + {selectedCVE.affectedProducts.length - 10} more
                            </span>
                        )}
                      </div>
                    </motion.div>
                  )}

                  {/* References */}
                  {selectedCVE.references.length > 0 && (
                    <motion.div variants={itemVariants} initial="hidden" animate="visible" transition={{ delay: 0.4 }}>
                      <h3 className="text-slate-300 font-bold mb-3 border-b border-slate-700 pb-1">
                        References
                      </h3>
                      <div className="space-y-3">
                        {selectedCVE.references.slice(0, 5).map((ref, idx) => (
                          <a
                            key={idx}
                            href={ref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 text-cyan-400 hover:text-cyan-300 bg-slate-800/70 p-3 rounded-lg transition-colors break-words text-sm border border-slate-700 hover:border-cyan-500/70"
                          >
                            <ExternalLink className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate">{ref}</span>
                          </a>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ) : (
              // --- Search Results List ---
              <motion.div
                key="results"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.3 }}
                className="grid gap-4"
              >
                {results.length > 0 ? (
                  <>
                    <p className="text-slate-400 mb-2 font-medium">Found {results.length} result(s).</p>
                    {results.map((cve, idx) => (
                      <motion.button
                        key={cve.id}
                        onClick={() => setSelectedCVE(cve)}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: idx * 0.05 }}
                        className={`text-left bg-slate-800/70 border-l-4 ${getSeverityBorder(
                          cve.severity
                        )} hover:bg-slate-700/50 transition-all rounded-r-xl p-5 cursor-pointer shadow-lg hover:shadow-2xl hover:shadow-cyan-900/20`}
                      >
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <AlertTriangle className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                              <h3 className="text-white font-extrabold text-xl truncate">
                                {cve.id}
                              </h3>
                            </div>
                            <p className="text-slate-300 text-sm line-clamp-2 pr-4">
                              {cve.description}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-2 flex-shrink-0">
                            <span
                              className={`px-3 py-1 rounded-full text-sm font-bold uppercase whitespace-nowrap ${getSeverityColor(
                                cve.severity
                              )} shadow-sm`}
                            >
                              {cve.severity}
                            </span>
                            <span className="text-yellow-400 font-extrabold text-2xl">
                              {cve.cvssScore.toFixed(1)}
                            </span>
                          </div>
                        </div>
                        <div className="mt-4 flex gap-4 text-xs text-slate-400 border-t border-slate-700 pt-3">
                            <span className="flex items-center gap-1">
                                📅 Published:{" "}
                                {formatDate(cve.published)}
                            </span>
                            <span className="flex items-center gap-1">
                                📦 Affected: <span className="text-cyan-300 font-medium">{cve.affectedProducts.length}</span> products
                            </span>
                        </div>
                      </motion.button>
                    ))}
                  </>
                ) : (
                  <div className="text-center py-20 bg-slate-800/50 rounded-xl border border-slate-700 shadow-xl">
                    <Search className="w-16 h-16 text-slate-600 mx-auto mb-4 opacity-50" />
                    <p className="text-slate-400 text-lg">
                      {loading ? "Searching..." : "Enter a CVE ID or keyword above to begin threat analysis."}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}