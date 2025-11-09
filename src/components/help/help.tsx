import React from "react";
import {
    // ✨ Import motion from Framer Motion
    motion,
} from "framer-motion";
import {
    X,
    Play,
    Download,
    ShieldCheck,
    Zap,
    History,
    Bug,
    List,
    Layers,
    Search,
    BrainCircuit,
    ArrowRight,
} from "lucide-react";

// --- Data for Dynamic Content ---

// ✨ We can now define all icons in one map for easy reuse
const iconMap: Record<string, JSX.Element> = {
    scan: <Play className="w-5 h-5 text-cyan-300" />,
    results: <List className="w-5 h-5 text-cyan-300" />,
    health: <ShieldCheck className="w-5 h-5 text-emerald-400" />,
    ai: <BrainCircuit className="w-5 h-5 text-purple-400" />,
    report: <Bug className="w-5 h-5 text-emerald-400" />,
    history: <History className="w-5 h-5 text-slate-400" />,
    filter: <Search className="w-5 h-5 text-slate-400" />,
    heatmap: <Layers className="w-5 h-5 text-red-400" />,
    profiles: <Layers className="w-5 h-5 text-cyan-400" />,
    download: <Download className="w-5 h-5 text-slate-400" />,
};

// ✨ Section 1: Core Scan Operations Data
const coreScanFeatures = [
    {
        icon: iconMap.scan,
        title: "Starting/Stopping Scans",
        description: "Initiates the security assessment by validating the **target URL format** (HTTPS recommended) and configuring the selected **Scan Profile**. The process runs asynchronously and can be **gracefully halted** at any stage using 'STOP SCAN' without data loss.",
    },
    {
        icon: iconMap.profiles,
        title: "Scan Profiles",
        description: "Predefined configurations that govern the depth and focus of the scan. Options include **Comprehensive Web Application Testing**, **Network Surface Audit (Port/Service Discovery)**, and **Specialized API Endpoint Fuzzing** for different compliance requirements.",
    },
    {
        icon: iconMap.history,
        title: "Scan History",
        description: "Provides persistent storage and retrieval of all previous scan data, including target details, completion timestamps, and **raw vulnerability outputs**. Reports can be reloaded for comparative analysis or immediate review.",
    },
    {
        icon: iconMap.download,
        title: "Export Report (PDF)",
        description: "Generates an immutable, **executive-ready PDF report** summarizing the findings, security health score, risk distribution, and detailed vulnerability tables. This report is ideal for sharing with compliance teams or external auditors.",
    },
];

// ✨ Section 2: Results Analysis Data
const resultsAnalysisFeatures = [
    {
        icon: iconMap.health,
        title: "Security Health Score",
        description: "A **quantitative metric (0-100)** calculated based on a weighted formula factoring in the count and severity (Critical, High, Medium) of unique vulnerabilities. It provides a real-time, high-level view of the target's security posture.",
    },
    {
        icon: iconMap.heatmap,
        title: "Vulnerable Paths Heatmap (NEW)",
        description: "A **critical visualization tool** that plots the density of findings across the target application's exposed directory structure. This immediately identifies **high-risk attack surface areas** and provides direct filtering into the detailed results table.",
    },
    {
        icon: iconMap.filter,
        title: "Search & Sort",
        description: "Enables **deep data segmentation** using free-text search across vulnerability titles, descriptions, and affected URI paths. Results can be dynamically sorted by **CVSS score equivalent Severity**, finding type, or alphabetical order for efficient triage.",
    },
];

// ✨ Section 3: Advanced Workflow Data
const advancedWorkflowFeatures = [
    {
        icon: iconMap.ai,
        title: "AI Remediation Analysis",
        description: "Leverages a large language model to deliver **context-aware mitigation blueprints**. This includes simplified vulnerability explanations, potential attack chains, and **code-specific patches** in major languages (Python, Java, Node.js) based on the vulnerability type.",
    },
    {
        icon: iconMap.report,
        title: "Integrated Bug Tracking",
        description: "Automatically packages the complete vulnerability record—including evidence, severity, and AI analysis—and **submits it to the connected cloud database (Firestore)**. This facilitates immediate assignment and tracking within your team's development workflow.",
    },
];

// ✨ Section 4: Severity & Glossary Data
const severityLevels = [
    { severity: "critical", label: "Critical (10 pts deduction)" },
    { severity: "high", label: "High (5 pts deduction)" },
    { severity: "medium", label: "Medium (2 pts deduction)" },
    { severity: "low", label: "Low (1 pt deduction)" },
    { severity: "info", label: "Info (No deduction)" },
];

const glossaryItems = [
    { severity: "critical", label: "Detailed Scan: Full deep audit (Intrusive)" },
    { severity: "high", label: "Web Application Scan: Comprehensive web surface audit (Intrusive)" },
    { severity: "medium", label: "API Scanning: Specialized tests for endpoints, logic, and authorization" },
    { severity: "low", label: "Port Scan: Finds accessible network ports" },
    { severity: "info", label: "DNS Lookup: Finds DNS records (A, CNAME, MX, etc.)" },
    { severity: "info", label: "Passive Scan: Non-intrusive information gathering only" },
];


// --- Animation Variants ---

// ✨ A variant for the entire panel content to fade in
const panelVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            // This will make child elements animate one after another
            staggerChildren: 0.1,
        },
    },
};

// ✨ A variant for each *section* (e.g., "Core Scan Operations") to fade in
const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            type: "spring",
            stiffness: 100,
            damping: 12,
            staggerChildren: 0.05, // Stagger items *within* the section
        },
    },
};

// ✨ A variant for each *item* (like FeatureCard) inside a section
const itemVariants = {
    hidden: { opacity: 0, y: 10, scale: 0.98 },
    visible: { opacity: 1, y: 0, scale: 1 },
};


// --- Re-usable Components (Unchanged, they were already great) ---

const getSeverityColor = (severity: string): string => {
    const severityMap: Record<string, string> = {
        critical: "bg-red-800 border-red-500 text-red-100",
        high: "bg-orange-700 border-orange-500 text-orange-100",
        medium: "bg-yellow-700 border-yellow-500 text-yellow-100",
        low: "bg-emerald-700 border-emerald-500 text-emerald-100",
        info: "bg-cyan-700 border-cyan-500 text-cyan-100",
    };
    return (
        severityMap[severity?.toLowerCase()] ||
        "bg-gray-800 border-gray-700 text-gray-100"
    );
};

function FeatureCard({
    icon,
    title,
    description,
}: {
    icon: JSX.Element;
    title: string;
    description: string;
}) {
    return (
        <div
            className="flex gap-4 p-4 bg-gray-900 border border-gray-800 rounded-xl transition-all duration-300 transform 
                     hover:scale-[1.01] hover:border-cyan-500 hover:bg-gray-800/80 
                     hover:shadow-xl hover:shadow-cyan-900/50"
        >
            <div className="flex-shrink-0 p-3 bg-black/50 border border-cyan-700/50 rounded-lg h-fit shadow-md shadow-cyan-900/30">
                {icon}
            </div>
            <div>
                <h4 className="font-bold text-lg text-white mb-1"
                    // ✨ Allow HTML in description for bolding
                    dangerouslySetInnerHTML={{ __html: title }}
                />
                <p className="text-sm text-gray-400"
                    dangerouslySetInnerHTML={{ __html: description }}
                />
            </div>
        </div>
    );
}

function StatusExample({ severity, label }: { severity: string; label: string }) {
    const colorClass = getSeverityColor(severity);
    return (
        <div
            className="flex items-center gap-2 p-2 rounded-lg transition-colors duration-200 cursor-default
                     hover:bg-gray-800/50"
        >
            <div
                className={`w-3 h-3 rounded-full flex-shrink-0 border ${colorClass}`}
            />
            <span className="text-sm capitalize text-gray-400">{label}</span>
        </div>
    );
}


// --- Main Help Panel Component (Now DYNAMIC!) ---

export default function HelpPanel() {
    return (
        <div
            className="bg-black border-r border-gray-900 w-full h-full shadow-inner shadow-gray-900/50 
                     flex flex-col font-sans overflow-y-auto"
            style={{
                backgroundImage: 'radial-gradient(#083344 0.5px, transparent 0.5px)',
                backgroundSize: '10px 10px',
                backgroundColor: '#000000',
            }}
        >
            {/* Header (Unchanged) */}
            <div
                className="p-6 pb-4 border-b border-cyan-900/50 flex justify-between items-center flex-shrink-0 bg-black/90 backdrop-blur-sm sticky top-0 z-10"
            >
                <h2 className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-400 drop-shadow-lg shadow-cyan-500/50">
                    CYBERNETIC SCANNER - HELP CENTER
                </h2>
            </div>

            {/* ✨ Content Area - Now wrapped in motion.div for animation */}
            <motion.div
                className="p-6 space-y-10 text-gray-300 flex-grow overflow-y-auto"
                variants={panelVariants}
                initial="hidden"
                animate="visible"
            >
                
                <div className="grid lg:grid-cols-2 gap-10">

                    {/* --- LEFT COLUMN: Core Scanning Features & Results Analysis --- */}
                    <div className="space-y-10">

                        {/* --- Section 1: Core Scanning Features --- */}
                        {/* ✨ This section now animates in */}
                        <motion.div className="space-y-6" variants={sectionVariants}>
                            <h3 className="text-xl font-bold text-cyan-400 flex items-center gap-2 border-b border-cyan-900 pb-2">
                                <Play className="w-5 h-5" /> Core Scan Operations
                            </h3>
                            <div className="grid md:grid-cols-1 gap-6">
                                {/* ✨ Dynamically rendered from array */}
                                {coreScanFeatures.map((feature, index) => (
                                    <motion.div key={index} variants={itemVariants}>
                                        <FeatureCard
                                            icon={feature.icon}
                                            title={feature.title}
                                            description={feature.description}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>

                        {/* --- Section 2: Results Analysis & Filtering --- */}
                        <motion.div className="space-y-6" variants={sectionVariants}>
                            <h3 className="text-xl font-bold text-cyan-400 flex items-center gap-2 border-b border-cyan-900 pb-2">
                                <Search className="w-5 h-5" /> Result Visualization & Filtering
                            </h3>
                            <div className="grid md:grid-cols-1 gap-6">
                                {/* ✨ Dynamically rendered from array */}
                                {resultsAnalysisFeatures.map((feature, index) => (
                                    <motion.div key={index} variants={itemVariants}>
                                        <FeatureCard
                                            icon={feature.icon}
                                            title={feature.title}
                                            description={feature.description}
                                        />
                                    </motion.div>
                                ))}
                                {/* Severity levels block (also animated) */}
                                <motion.div
                                    className="p-4 bg-gray-900 border border-gray-800 rounded-xl shadow-md shadow-cyan-900/30"
                                    variants={itemVariants}
                                >
                                    <h4 className="font-bold text-lg text-white mb-3 border-b border-gray-700/50 pb-2">
                                        Severity Levels & Scoring
                                    </h4>
                                    <div className="grid grid-cols-2 gap-y-1">
                                        {/* ✨ Dynamically rendered */}
                                        {severityLevels.map((item, index) => (
                                            <StatusExample key={index} severity={item.severity} label={item.label} />
                                        ))}
                                    </div>
                                </motion.div>
                            </div>
                        </motion.div>
                    </div>

                    {/* --- RIGHT COLUMN: AI & Reporting Workflow & Glossary --- */}
                    <div className="space-y-10">
                        {/* --- Section 3: AI & Reporting Workflow --- */}
                        <motion.div className="space-y-6" variants={sectionVariants}>
                            <h3 className="text-xl font-bold text-cyan-400 flex items-center gap-2 border-b border-cyan-900 pb-2">
                                <Zap className="w-5 h-5" /> Advanced Workflow Automation
                            </h3>
                            <div className="grid md:grid-cols-1 gap-6">
                                {/* ✨ Dynamically rendered from array */}
                                {advancedWorkflowFeatures.map((feature, index) => (
                                    <motion.div key={index} variants={itemVariants}>
                                        <FeatureCard
                                            icon={feature.icon}
                                            title={feature.title}
                                            description={feature.description}
                                        />
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>

                        {/* --- Section 4: Scan Type Glossary --- */}
                        <motion.div className="space-y-6 mb-8" variants={sectionVariants}>
                            <h3 className="text-xl font-bold text-cyan-400 flex items-center gap-2 border-b border-cyan-900 pb-2">
                                <ArrowRight className="w-5 h-5" /> Scan Profile Glossary
                            </h3>
                            <motion.div
                                className="p-4 bg-gray-900 border border-gray-800 rounded-xl shadow-md shadow-cyan-900/30"
                                variants={itemVariants}
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {/* ✨ Dynamically rendered */}
                                    {glossaryItems.map((item, index) => (
                                        <StatusExample key={index} severity={item.severity} label={item.label} />
                                    ))}
                                </div>
                            </motion.div>
                        </motion.div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}