// ==================================================================
// 🔐 SecScan Pro AI Backend
// Node.js + Express + Gemini + NVD API v2.0
// ==================================================================

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const app = express();
app.use(express.json());
app.use(cors());
app.use(helmet());

// ------------------------------------------------------------------
// 🔑 Gemini API Config
// ------------------------------------------------------------------
const HARDCODED_API_KEY = "AIzaSyAdyEmnddbVvhE0Z7gfqJlWXE_NQ7Hl1ZA"; // ⚠️ for local testing only
const ENV_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_API_KEY = HARDCODED_API_KEY || ENV_API_KEY;
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${GEMINI_API_KEY}`;

if (!GEMINI_API_KEY) {
  console.error("❌ ERROR: Missing GEMINI_API_KEY environment variable.");
  console.log("Run: export GEMINI_API_KEY='your_api_key_here'");
}

// ------------------------------------------------------------------
// 🧠 System Instruction
// ------------------------------------------------------------------
const systemInstruction = `
You are "SecScan Pro AI", an expert-level cybersecurity assistant.
You analyze CVEs and help remediate vulnerabilities.
Use Google Search grounding when relevant.
Keep answers clear, concise, and professional.
`;

// ------------------------------------------------------------------
// ⚙️ Rate Limiting
// ------------------------------------------------------------------
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// ------------------------------------------------------------------
// 🔁 Retry Helper
// ------------------------------------------------------------------
async function fetchWithBackoff(fetchFn, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      const response = await fetchFn();
      if (response.ok) return response;

      if ([429, 500, 503].includes(response.status)) {
        const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
        console.warn(`Retrying after ${delay}ms due to status ${response.status}`);
        await new Promise((r) => setTimeout(r, delay));
        attempt++;
      } else {
        return response;
      }
    } catch (error) {
      const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
      console.warn(`Retrying after ${delay}ms due to fetch error: ${error.message}`);
      await new Promise((r) => setTimeout(r, delay));
      attempt++;
    }
  }
  throw new Error("Max retries reached. Could not fetch from API.");
}

// ------------------------------------------------------------------
// 💬 Chat Endpoint
// ------------------------------------------------------------------
app.post("/api/chat", async (req, res) => {
  try {
    const { history, message } = req.body;

    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: "Server missing API key." });
    }

    let contents;
    if (history && Array.isArray(history) && history.length > 0) {
      const userMessage = history[history.length - 1].content;
      const conversationHistory = history.slice(0, -1);

      const geminiHistory = conversationHistory.map((msg) => ({
        role: msg.role === "assistant" ? "model" : "user",
        parts: [{ text: msg.content }],
      }));

      contents = [
        ...geminiHistory,
        { role: "user", parts: [{ text: userMessage }] },
      ];
    } else if (message) {
      contents = [{ parts: [{ text: message }] }];
    } else {
      return res
        .status(400)
        .json({ error: "A 'history' array or 'message' string is required." });
    }

    const payload = {
      contents,
      tools: [{ google_search: {} }],
      systemInstruction: { parts: [{ text: systemInstruction }] },
    };

    const response = await fetchWithBackoff(() =>
      fetch(GEMINI_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
    );

    if (!response.ok) {
      const errorBody = await response.text();
      console.error("❌ Gemini API Error:", response.status, errorBody);
      return res.status(response.status).json({
        error: "Gemini API error.",
        details: errorBody,
      });
    }

    const result = await response.json();
    const candidate = result.candidates?.[0];

    if (candidate?.finishReason === "SAFETY") {
      return res.json({
        reply: "I'm sorry, I cannot provide a response on that topic.",
        sources: [],
      });
    }

    if (candidate && candidate.content?.parts?.[0]?.text) {
      const text = candidate.content.parts[0].text;
      const sources =
        candidate.groundingMetadata?.groundingAttributions
          ?.map((attr) => ({
            uri: attr.web?.uri,
            title: attr.web?.title,
          }))
          ?.filter((s) => s.uri && s.title) || [];
      res.json({ reply: text, sources });
    } else {
      res.status(500).json({ error: "Invalid Gemini response structure." });
    }
  } catch (error) {
    console.error("❌ /api/chat error:", error);
    res.status(500).json({ error: "Server error", details: error.message });
  }
});

// ------------------------------------------------------------------
// 🕵️ CVE Search Endpoint (Updated for NVD API 2.0)
// ------------------------------------------------------------------
app.get("/api/cve-search", async (req, res) => {
  const { query } = req.query;
  if (!query) {
    return res.status(400).json({ error: "Missing query parameter 'query'" });
  }

  console.log(`🔎 Searching CVEs for: ${query}`);
  const NVD_API_KEY = process.env.NVD_API_KEY || "";
  const NVD_URL = `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${encodeURIComponent(
    query
  )}`;

  try {
    const response = await fetch(NVD_URL, {
      headers: NVD_API_KEY ? { apiKey: NVD_API_KEY } : {},
    });

    if (!response.ok) {
      console.error("❌ NVD API error:", response.status);
      return res
        .status(response.status)
        .json({ error: "Failed to fetch CVEs", status: response.status });
    }

    const data = await response.json();

    if (!data.vulnerabilities) {
      console.warn("⚠️ Unexpected NVD response format:", data);
      return res.json({ results: [] });
    }

    const transformed = data.vulnerabilities.slice(0, 10).map((vuln) => {
      const cve = vuln.cve;
      return {
        id: cve.id,
        title: cve.id,
        description:
          cve.descriptions?.[0]?.value || "No description available",
        cvssScore:
          cve.metrics?.cvssMetricV31?.[0]?.cvssData?.baseScore ||
          cve.metrics?.cvssMetricV30?.[0]?.cvssData?.baseScore ||
          cve.metrics?.cvssMetricV2?.[0]?.cvssData?.baseScore ||
          0,
        severity:
          cve.metrics?.cvssMetricV31?.[0]?.cvssData?.baseSeverity ||
          cve.metrics?.cvssMetricV30?.[0]?.cvssData?.baseSeverity ||
          "UNKNOWN",
        published: cve.published || "Unknown",
        updated: cve.lastModified || "Unknown",
        affectedProducts:
          cve.configurations?.[0]?.nodes
            ?.flatMap((n) => n.cpeMatch?.map((m) => m.criteria))
            ?.filter(Boolean) || [],
        references: cve.references?.map((r) => r.url) || [],
      };
    });

    res.json({ results: transformed });
  } catch (err) {
    console.error("❌ CVE search error:", err);
    res.status(500).json({
      error: "Internal server error",
      details: err.message,
    });
  }
});

// ------------------------------------------------------------------
// 🚀 Start Server
// ------------------------------------------------------------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ SecScan Pro AI backend running on http://localhost:${PORT}`);
  if (!GEMINI_API_KEY)
    console.warn("⚠️ WARNING: GEMINI_API_KEY is not set. /api/chat may fail.");
});
