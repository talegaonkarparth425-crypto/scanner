import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import {
  Check,
  Crown,
  Zap,
  Rocket,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";

// --- Helper Component for Animated Counters (from Scanner.tsx) ---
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

// --- Refactored Plans Array (Fixes dynamic Tailwind class bug) ---
const plans = [
  {
    id: "free",
    name: "Free",
    price: 0,
    scans: 10,
    icon: Zap,
    features: [
      "10 scans per month",
      "Basic scan types",
      "Email support",
      "Scan history",
    ],
    colorClasses: {
      text: "text-slate-400",
      border: "border-slate-700",
      bg: "bg-slate-800/50",
      button:
        "bg-slate-700/50 border border-slate-600 hover:bg-slate-600/50 text-slate-300",
      iconBg: "bg-slate-700/50",
      iconText: "text-slate-300",
    },
  },
  {
    id: "basic",
    name: "Basic",
    price: 29,
    scans: 50,
    icon: Check,
    features: [
      "50 scans per month",
      "All scan types",
      "Priority support",
      "Scan history",
      "PDF exports",
    ],
    colorClasses: {
      text: "text-cyan-400",
      border: "border-cyan-700",
      bg: "bg-cyan-900/20",
      button:
        "bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500",
      iconBg: "bg-cyan-500/10",
      iconText: "text-cyan-400",
    },
  },
  {
    id: "pro",
    name: "Pro",
    price: 99,
    scans: 200,
    icon: Crown,
    features: [
      "200 scans per month",
      "All scan types",
      "24/7 priority support",
      "Advanced analytics",
      "API access",
    ],
    colorClasses: {
      text: "text-purple-400",
      border: "border-purple-700",
      bg: "bg-purple-900/20",
      button:
        "bg-gradient-to-r from-purple-500 to-fuchsia-600 hover:from-purple-400 hover:to-fuchsia-500",
      iconBg: "bg-purple-500/10",
      iconText: "text-purple-400",
    },
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 299,
    scans: 1000,
    icon: Rocket,
    features: [
      "1000 scans per month",
      "Custom scan types",
      "Dedicated account manager",
      "Custom integrations",
      "Team collaboration",
    ],
    colorClasses: {
      text: "text-orange-400",
      border: "border-orange-700",
      bg: "bg-orange-900/20",
      button:
        "bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-400 hover:to-rose-500",
      iconBg: "bg-orange-500/10",
      iconText: "text-orange-400",
    },
  },
];

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: "easeOut",
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: "easeOut" },
  },
};

// --- Main Subscription Component ---
export default function SubscriptionManager() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updatingPlanId, setUpdatingPlanId] = useState<string | null>(null);

  useEffect(() => {
    if (user) loadSubscription();
  }, [user]);

  const loadSubscription = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    setSubscription(data);
    setLoading(false);
  };

  const upgradePlan = async (tier: string, scans: number) => {
    if (!user) return;
    setUpdatingPlanId(tier);
    const { error } = await supabase
      .from("subscriptions")
      .update({ tier: tier, scans_limit: scans, scans_used: 0 }) // Reset scans on upgrade
      .eq("user_id", user.id);

    if (!error) {
      await loadSubscription();
    } else {
      console.error("Failed to update plan:", error);
    }
    setUpdatingPlanId(null);
  };

  const usagePercent = subscription
    ? (subscription.scans_used / subscription.scans_limit) * 100
    : 0;

  return (
    <div className="relative w-full min-h-screen overflow-hidden text-white bg-black">
      {/* Backgrounds (from Scanner.tsx) */}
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

      {/* Main Content Area */}
      <div className="relative z-10 w-full min-h-screen pt-8 pb-12 overflow-auto">
        <motion.div
          variants={pageVariants}
          initial="hidden"
          animate="visible"
          className="max-w-[1400px] mx-auto px-6 lg:px-10 space-y-10"
        >
          {/* Header */}
          <motion.header variants={cardVariants}>
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-blue-500">
              Subscription Management
            </h1>
            <p className="text-slate-400 mt-2 text-lg">
              Choose the plan that fits your security needs.
            </p>
          </motion.header>

          {/* Current Plan Usage */}
          {loading ? (
            <motion.div
              variants={cardVariants}
              className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 flex items-center justify-center min-h-[200px]"
            >
              <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
            </motion.div>
          ) : subscription ? (
            <motion.div
              variants={cardVariants}
              className="bg-slate-900/50 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-8 shadow-[0_0_50px_rgba(0,180,255,0.1)]"
            >
              <h2 className="text-2xl font-bold text-white mb-6">
                Current Plan:{" "}
                <span className="text-cyan-400 capitalize">
                  {subscription.tier}
                </span>
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                <div className="p-4 bg-slate-800/50 rounded-xl">
                  <div className="text-4xl font-bold text-white">
                    <AnimatedCounter value={subscription.scans_used} />
                  </div>
                  <div className="text-slate-400 text-sm mt-1">Scans Used</div>
                </div>
                <div className="p-4 bg-slate-800/50 rounded-xl">
                  <div className="text-4xl font-bold text-white">
                    <AnimatedCounter value={subscription.scans_limit} />
                  </div>
                  <div className="text-slate-400 text-sm mt-1">
                    Monthly Limit
                  </div>
                </div>
                <div className="p-4 bg-slate-800/50 rounded-xl">
                  <div className="text-4xl font-bold text-emerald-400">
                    <AnimatedCounter
                      value={
                        subscription.scans_limit - subscription.scans_used
                      }
                    />
                  </div>
                  <div className="text-slate-400 text-sm mt-1">Remaining</div>
                </div>
                <div className="p-4 bg-slate-800/50 rounded-xl">
                  <div className="text-4xl font-bold text-cyan-400">
                    <AnimatedCounter value={Math.round(usagePercent)} />%
                  </div>
                  <div className="text-slate-400 text-sm mt-1">Usage</div>
                </div>
              </div>
              <div className="mt-8">
                <div className="w-full bg-slate-800/50 rounded-full h-3.5 shadow-inner shadow-black/30">
                  <motion.div
                    className="h-3.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-400"
                    initial={{ width: "0%" }}
                    animate={{ width: `${usagePercent}%` }}
                    transition={{ ease: "easeInOut", duration: 1.5 }}
                  />
                </div>
              </div>
            </motion.div>
          ) : null}

          {/* Plan Selection Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {plans.map((plan) => {
              const Icon = plan.icon;
              const isCurrentPlan = subscription?.tier === plan.id;
              const isLoading = updatingPlanId === plan.id;
              
              return (
                <motion.div
                  key={plan.id}
                  variants={cardVariants}
                  className={`relative flex flex-col bg-slate-900/50 backdrop-blur-xl rounded-3xl p-6 border-2 transition-all duration-300
                    ${
                      isCurrentPlan
                        ? "border-cyan-400 shadow-[0_0_30px_rgba(0,200,255,0.2)]"
                        : `${plan.colorClasses.border} hover:shadow-2xl hover:border-slate-600`
                    }
                  `}
                >
                  {isCurrentPlan && (
                    <div className="absolute -top-4 right-4 px-4 py-1.5 rounded-full bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Current Plan
                    </div>
                  )}

                  <div className="text-center mb-6">
                    <div
                      className={`inline-flex items-center justify-center w-16 h-16 ${plan.colorClasses.iconBg} rounded-full mb-4 border ${plan.colorClasses.border}`}
                    >
                      <Icon className={`w-8 h-8 ${plan.colorClasses.iconText}`} />
                    </div>
                    <h3
                      className={`text-2xl font-bold mb-2 ${plan.colorClasses.text}`}
                    >
                      {plan.name}
                    </h3>
                    <div className="text-4xl font-bold text-white mb-1">
                      ${plan.price}
                      <span className="text-lg font-normal text-slate-400">
                        /mo
                      </span>
                    </div>
                    <div className="text-slate-400 text-sm">
                      {plan.scans} scans/month
                    </div>
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <Check className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                        <span className="text-sm text-slate-300">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <motion.button
                    whileHover={{ scale: isCurrentPlan || isLoading ? 1 : 1.05 }}
                    whileTap={{ scale: isCurrentPlan || isLoading ? 1 : 0.95 }}
                    onClick={() => upgradePlan(plan.id, plan.scans)}
                    disabled={isCurrentPlan || updatingPlanId !== null}
                    className={`w-full py-3.5 rounded-xl font-bold text-white transition-all duration-300 flex items-center justify-center
                      disabled:opacity-60 disabled:cursor-not-allowed
                      ${
                        isCurrentPlan
                          ? "bg-slate-700/50 border border-slate-600"
                          : plan.colorClasses.button
                      }
                    `}
                  >
                    {isLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : isCurrentPlan ? (
                      "Active Plan"
                    ) : (
                      "Upgrade Plan"
                    )}
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </div>
  );
}