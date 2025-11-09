import { useState, useEffect, useRef } from "react";
import {
  X,
  Bot,
  Send,
  Lightbulb,
  Shield,
  AlertTriangle,
  Code,
  Book,
  Loader2,
  CircleUser, // --- ADDED for user icon
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";

// --- API Endpoint for your new server ---
const AI_SERVER_URL = "http://localhost:5000/api/chat";

interface AIChatProps {
  onClose: () => void;
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function AIChat({ onClose }: AIChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm your intelligent security assistant. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // --- UPDATED: Async function to call your backend ---
  // --- REFACTORED to accept an optional message for quick questions
  const sendMessage = async (messageToSend?: string) => {
    const text = messageToSend || input; // Use quick question text or input state
    if (!text.trim() || isTyping) return;

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];

    setMessages(newMessages);
    if (!messageToSend) {
      setInput(""); // Only clear input if it wasn't a quick question
    }
    setIsTyping(true);

    try {
      // Send the *entire* chat history to the server
      const response = await fetch(AI_SERVER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ history: newMessages }),
      });

      if (!response.ok) {
        throw new Error("AI server returned an error.");
      }

      const data = await response.json();

      const assistantMsg: Message = {
        role: "assistant",
        content: data.reply || "I'm sorry, I couldn't process that.",
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      console.error("Failed to send message:", error);
      const errorMsg: Message = {
        role: "assistant",
        content:
          "Sorry, I'm having trouble connecting. Please check the AI server.",
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const quickQuestions = [
    { text: "Explain XSS", icon: Shield },
    { text: "SQL Injection prevention", icon: AlertTriangle },
    { text: "Best security headers", icon: Code },
    { text: "What is the OWASP Top 10?", icon: Book },
  ];

  // --- REFACTORED: Simplified logic, removed setTimeout and code duplication
  const handleQuickQuestion = (text: string) => {
    if (isTyping) return;
    sendMessage(text); // Just call the main sendMessage function
  };

  return (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: "0%" }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 400, damping: 40 }}
      // --- UI: Using slate-800 border for slightly more definition
      className="fixed right-0 top-0 bottom-0 w-96 bg-slate-900/90 backdrop-blur-xl border-l border-slate-800 shadow-2xl z-50 flex flex-col"
    >
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between p-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-full flex items-center justify-center shadow-lg shadow-cyan-500/30">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="font-semibold text-white">AI Security Expert</h3>
            <p className="text-xs text-cyan-400">Powered by Gemini</p>
          </div>
        </div>
        <motion.button
          whileHover={{ scale: 1.1, rotate: 90 }}
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
          className="p-2 hover:bg-slate-700 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-slate-400" />
        </motion.button>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {" "}
        {/* UI: Increased space-y for icons */}
        <AnimatePresence>
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              // --- UI: Added items-start and gap-3 for icons
              className={`flex items-start gap-3 ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {/* --- UI: Assistant Icon --- */}
              {msg.role === "assistant" && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-cyan-400" />
                </div>
              )}

              <div
                // --- UI: Reduced max-w to account for icon
                className={`max-w-[85%] rounded-2xl p-3 shadow-md ${
                  msg.role === "user"
                    ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
                    : "bg-slate-800 text-slate-100 border border-slate-700"
                }`}
              >
                {/* --- UI: Added prose-pre:overflow-x-auto for code blocks */}
                <article className="prose prose-sm prose-invert prose-p:my-2 prose-ul:my-2 prose-pre:my-3 prose-pre:bg-slate-900/70 prose-pre:p-3 prose-pre:rounded-lg prose-pre:overflow-x-auto">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </article>
              </div>

              {/* --- UI: User Icon --- */}
              {msg.role === "user" && (
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                  <CircleUser className="w-5 h-5 text-slate-400" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {isTyping && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            // --- UI: Aligned typing indicator with bot icon
            className="flex items-start gap-3 justify-start"
          >
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
              <Bot className="w-5 h-5 text-cyan-400" />
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-2xl p-3 inline-flex">
              <div className="flex gap-1.5">
                <motion.div
                  className="w-2 h-2 bg-cyan-400 rounded-full"
                  animate={{ y: [0, -4, 0] }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
                <motion.div
                  className="w-2 h-2 bg-cyan-400 rounded-full"
                  animate={{ y: [0, -4, 0] }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: 0.15,
                  }}
                />
                <motion.div
                  className="w-2 h-2 bg-cyan-400 rounded-full"
                  animate={{ y: [0, -4, 0] }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: 0.3,
                  }}
                />
              </div>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Questions (only show on first load) */}
      {messages.length === 1 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="flex-shrink-0 px-4 pb-4 grid grid-cols-2 gap-2"
        >
          {quickQuestions.map((q, idx) => {
            const Icon = q.icon;
            return (
              <motion.button
                key={idx}
                whileHover={{ y: -2 }}
                onClick={() => handleQuickQuestion(q.text)}
                // --- UI: Improved alignment and spacing
                className="p-4 bg-slate-800 hover:bg-slate-700/50 rounded-lg transition-colors group border border-slate-700/50 flex flex-col items-center justify-center gap-2"
              >
                <Icon className="w-5 h-5 text-cyan-400 transition-transform" />
                <div className="text-sm text-slate-300 text-center">
                  {q.text}
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      )}

      {/* Input Bar */}
      <div className="flex-shrink-0 p-4 border-t border-slate-800 bg-slate-900/70">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            // --- BUG FIX: Changed e.targe to e.target
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Ask about security..."
            disabled={isTyping}
            className="flex-1 rounded-2xl px-5 py-3 bg-slate-800 border border-slate-700 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 text-base text-white placeholder:text-slate-500 shadow-inner shadow-black/20 transition-all duration-300 disabled:opacity-70"
          />
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => sendMessage()} // --- Pass no args to use input state
            disabled={isTyping || !input.trim()}
            className="w-12 h-12 flex items-center justify-center bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-full transition-all shadow-lg hover:shadow-cyan-500/30 disabled:opacity-50"
          >
            {isTyping ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </motion.button>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          <Lightbulb className="w-3 h-3 text-yellow-500 flex-shrink-0" />
          <p className="text-xs text-slate-500 truncate">
            Ask about vulnerabilities, remediation, or best practices
          </p>
        </div>
      </div>
    </motion.div>
  );
}