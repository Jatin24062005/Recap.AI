"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowRight,
  Rocket,
  Shield,
  Mic,
  Video,
  FileText,
  CheckCircle,
  Globe,
  Bot,
  Database,
  Cloud,
  Play,
  Sun,
  Moon,
} from "lucide-react"
import { motion, useScroll, useTransform, useInView } from "framer-motion"
  import type { Variants } from "framer-motion"
  import axiosInstance from "./../lib/axios"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { LoginModal } from "@/components/login-modal"
import { Dashboard } from "@/components/dashboard"
import Cookies from "js-cookie"
import { toast } from "sonner"

export default function Home() {
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const [loginMode, setLoginMode] = useState<"login" | "signup">("login")
  const [meetUrl, setMeetUrl] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(false)

  const heroRef = useRef<HTMLDivElement>(null)
  const featuresRef = useRef<HTMLDivElement>(null)
  const pricingRef = useRef<HTMLDivElement>(null)

  const { scrollYProgress } = useScroll()
  const heroY = useTransform(scrollYProgress, [0, 0.3], [0, -100])
  const heroOpacity = useTransform(scrollYProgress, [0, 0.3], [1, 0])

  const isHeroInView = useInView(heroRef, { once: true })
  const isFeaturesInView = useInView(featuresRef, { once: true })
  const isPricingInView = useInView(pricingRef, { once: true })

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode)
    document.documentElement.classList.toggle("dark")
  }

  const handleLogin =  async (email: string, password: string) => {
    //no login
    try{
     const response = await axiosInstance.post("/user/login",{
      email,
      password
     })
     const data = response.data
     if(data.token){
        Cookies.set("token", data.token)
        Cookies.set("user", JSON.stringify(data.user))
        setIsAuthenticated(true)
        setIsLoginModalOpen(false)
        toast.success("Login successful!")
     }
    }catch(err){
      toast.error("Login failed. Please check your credentials.")
      console.error("Login failed:", err)
    }
  }
   const handleSignup = async (name: string, email: string, password: string) => {
    try{
     const response = await axiosInstance.post("/user/signup",{
      name,
      email,
      password
     })
     const data = response.data
     if(data.token){
        Cookies.set("token", data.token)
        Cookies.set("user", JSON.stringify(data.user))
        setIsAuthenticated(true)
        setIsLoginModalOpen(false)
        toast.success("Signup successful!")
     }
    }catch(err){
      toast.error("Signup failed. Please check your credentials.")
      console.error("Signup failed:", err)
    }
  }

  const handleLogout = () => {
    Cookies.remove("token")
    Cookies.remove("user")
    setIsAuthenticated(false)
    toast.success("Logged out successfully!")
  }
  const handleStartBot = (url: string) => {
    if (!url.trim()) {
      toast.warning("Enter a Google Meet link.")
      return
    }
    setLoginMode("login")
    setIsLoginModalOpen(true)
  }

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  }


  const itemVariants: Variants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 10,
      },
    },
  }

  useEffect(() => {
    const token = Cookies.get("token");
    const user = Cookies.get("user");
    
    if(token && user){
      setIsAuthenticated(true);
    }} ,[])
  

  if (isAuthenticated) {
    return <Dashboard onLogout={handleLogout} isDarkMode={isDarkMode} toggleTheme={toggleTheme} initialMeetUrl={meetUrl} />
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black overflow-x-hidden">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 pointer-events-none">
        <motion.div
          className="absolute top-20 left-10 w-2 h-2 bg-neutral-300 rounded-full"
          animate={{
            x: [0, 100, 0],
            y: [0, -50, 0],
            opacity: [0.3, 0.8, 0.3],
          }}
          transition={{ duration: 8, repeat: Number.POSITIVE_INFINITY }}
        />
        <motion.div
          className="absolute top-40 right-20 w-3 h-3 bg-neutral-400 rounded-full"
          animate={{
            x: [0, -80, 0],
            y: [0, 60, 0],
            opacity: [0.2, 0.6, 0.2],
          }}
          transition={{ duration: 6, repeat: Number.POSITIVE_INFINITY, delay: 1 }}
        />
        <motion.div
          className="absolute bottom-40 left-1/4 w-1 h-1 bg-neutral-500 rounded-full"
          animate={{
            x: [0, 50, 0],
            y: [0, -30, 0],
            opacity: [0.4, 0.9, 0.4],
          }}
          transition={{ duration: 10, repeat: Number.POSITIVE_INFINITY, delay: 2 }}
        />
      </div>

      {/* Navigation */}
      <motion.header
        className="sticky top-0 z-50 w-full backdrop-blur-xl supports-[backdrop-filter]:bg-white/80 dark:supports-[backdrop-filter]:bg-neutral-900/80 border-b border-neutral-200 dark:border-neutral-800"
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 100, damping: 20 }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <motion.div className="flex items-center gap-2" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <motion.div
              className="h-8 w-8 rounded-lg bg-gradient-to-br from-neutral-900 to-neutral-700 flex items-center justify-center"
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 20, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
            >
              <Bot className="h-4 w-4 text-white" />
            </motion.div>
            <span className="text-xl font-black tracking-tight text-neutral-900 dark:text-white">Recap.ai</span>
          </motion.div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-neutral-600 dark:text-neutral-400">
            {["Features", "Pricing", "API", "Docs"].map((item, index) => (
              <motion.a
                key={item}
                href={`#${item.toLowerCase()}`}
                className="hover:text-black dark:hover:text-white transition-colors relative"
                whileHover={{ y: -2 }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                {item}
                <motion.div
                  className="absolute -bottom-1 left-0 right-0 h-0.5 bg-black dark:bg-white origin-left"
                  initial={{ scaleX: 0 }}
                  whileHover={{ scaleX: 1 }}
                  transition={{ duration: 0.2 }}
                />
              </motion.a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <motion.button
              onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Toggle theme"
            >
              {isDarkMode ? (
                <Sun className="h-5 w-5 text-neutral-900 dark:text-white" />
              ) : (
                <Moon className="h-5 w-5 text-neutral-900 dark:text-white" />
              )}
            </motion.button>
            <motion.button
              onClick={() => {
                setLoginMode("login")
                setIsLoginModalOpen(true)
              }}
              className="hidden sm:inline text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Login
            </motion.button>
            <motion.button
              onClick={() => {
                setLoginMode("signup")
                setIsLoginModalOpen(true)
              }}
              className="inline-flex items-center rounded-full bg-black dark:bg-white px-4 py-2 text-sm font-semibold text-white dark:text-black hover:opacity-90 transition-opacity"
              whileHover={{ scale: 1.05, boxShadow: "0 10px 25px rgba(0,0,0,0.2)" }}
              whileTap={{ scale: 0.95 }}
            >
              Start Free Trial
            </motion.button>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <motion.section
        ref={heroRef}
        className="relative overflow-hidden bg-gradient-to-b from-white to-neutral-50 dark:from-neutral-900 dark:to-neutral-800"
        style={{ y: heroY, opacity: heroOpacity }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            className="grid lg:grid-cols-12 gap-12 items-center py-20"
            variants={containerVariants}
            initial="hidden"
            animate={isHeroInView ? "visible" : "hidden"}
          >
            {/* Left Brand Strip */}
            <motion.div className="hidden lg:block lg:col-span-2" variants={itemVariants}>
              <motion.div
                className="h-1 w-12 bg-gradient-to-r from-blue-500 via-green-500 via-yellow-500 to-red-500 mb-6 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: 48 }}
                transition={{ delay: 0.5, duration: 1 }}
              />
              <motion.p
                className="text-5xl leading-none font-black tracking-tight bg-gradient-to-b from-neutral-900 to-neutral-600 dark:from-white dark:to-neutral-400 bg-clip-text text-transparent"
                variants={itemVariants}
              >
                Recap
              </motion.p>
              <motion.p
                className="text-2xl leading-tight font-black tracking-tight text-neutral-700 dark:text-neutral-300"
                variants={itemVariants}
              >
                bot.ai
              </motion.p>
              <motion.div className="mt-4 space-y-2" variants={itemVariants}>
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <span>Live Recording</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                  <span>AI Processing</span>
                </div>
              </motion.div>
            </motion.div>

            {/* Main Content */}
            <motion.div className="lg:col-span-10" variants={itemVariants}>
              <motion.h1
                className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight text-neutral-900 dark:text-white leading-tight"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 }}
              >
                Automate Your
                <br />
                <motion.span
                  className="bg-gradient-to-r from-blue-500 via-green-500 via-yellow-500 to-red-500 bg-clip-text text-transparent"
                  animate={{
                    backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
                  }}
                  transition={{ duration: 5, repeat: Number.POSITIVE_INFINITY }}
                  style={{ backgroundSize: "400% 400%" }}
                >
                  Google Meet
                </motion.span>
                <br />
                <span className="text-neutral-700 dark:text-neutral-300">Workflow</span>
              </motion.h1>

              <motion.p
                className="mt-6 max-w-2xl text-lg text-neutral-600 dark:text-neutral-400 leading-relaxed"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.6 }}
              >
                Record Google Meet sessions and watch the full video from your recording library. Recap.AI can also generate a transcript and meeting summary.
              </motion.p>

              <motion.div
                className="mt-8 space-y-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7, duration: 0.6 }}
              >
                <div className="flex flex-col sm:flex-row gap-4 ">
                  <div className="flex-1  dark:border-neutral-700 dark:bg-neutral-900">
                    <Input
                      type="url"
                      placeholder="Enter Google Meet URL"
                      value={meetUrl}
                      onChange={(e) => setMeetUrl(e.target.value)}
                      className="h-12 text-base dark:border-neutral-700 dark:bg-neutral-900 "
                    />
                  </div>
                  <motion.button
                    className="inline-flex items-center justify-center rounded-full bg-black dark:bg-white px-8 py-3 text-white dark:text-black text-sm font-semibold hover:opacity-90 transition-all duration-300 h-12"
                    whileHover={{
                      scale: 1.05,
                      boxShadow: "0 20px 40px rgba(0,0,0,0.3)",
                      y: -2,
                    }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      handleStartBot(meetUrl)
                    }}
                  >
                    <Play className="mr-2 h-4 w-4" />
                    <span>Start Bot</span>
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </motion.button>
                </div>

              </motion.div>

              {/* Feature Pills */}
              <motion.div
                className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                variants={containerVariants}
                initial="hidden"
                animate={isHeroInView ? "visible" : "hidden"}
              >
                {[
                  {
                    icon: <Bot className="h-4 w-4" />,
                    label: "Google Meet bot",
                    color: "bg-blue-50 text-blue-700 border-blue-200",
                  },
                  {
                    icon: <Mic className="h-4 w-4" />,
                    label: "Audio transcription",
                    color: "bg-green-50 text-green-700 border-green-200",
                  },
                  {
                    icon: <Video className="h-4 w-4" />,
                    label: "HD Recording",
                    color: "bg-purple-50 text-purple-700 border-purple-200",
                  },
                  {
                    icon: <FileText className="h-4 w-4" />,
                    label: "REST API Access",
                    color: "bg-orange-50 text-orange-700 border-orange-200",
                  },
                  {
                    icon: <Globe className="h-4 w-4" />,
                    label: "Next.js Frontend",
                    color: "bg-red-50 text-red-700 border-red-200",
                  },
                  {
                    icon: <Cloud className="h-4 w-4" />,
                    label: "Cloud playback",
                    color: "bg-indigo-50 text-indigo-700 border-indigo-200",
                  },
                ].map((feature, index) => (
                  <motion.div
                    key={index}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${feature.color} transition-all duration-300 hover:shadow-md`}
                    variants={itemVariants}
                    whileHover={{ scale: 1.02, y: -1 }}
                  >
                    {feature.icon}
                    <span className="text-sm font-medium">{feature.label}</span>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>

          </motion.div>
        </div>

        {/* Scroll Indicator */}
        <motion.div
          className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2 }}
        >
          <motion.div
            className="w-6 h-10 border-2 border-neutral-300 rounded-full flex justify-center"
            animate={{ borderColor: ["#d4d4d8", "#000", "#d4d4d8"] }}
            transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY }}
          >
            <motion.div
              className="w-1 h-3 bg-neutral-600 rounded-full mt-2"
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 1.5, repeat: Number.POSITIVE_INFINITY }}
            />
          </motion.div>
        </motion.div>
      </motion.section>

      {/* Automation Features Section */}
      <motion.section
        ref={featuresRef}
        id="features"
        className="py-24 bg-neutral-50 dark:bg-neutral-900"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center mb-16"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-neutral-900 dark:text-white mb-4">
              Powerful Automation Features
            </h2>
            <motion.p
              className="text-lg text-neutral-600 dark:text-neutral-400 max-w-2xl mx-auto"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
            >
              Record meetings, review them in your library, and read the transcript when it is available.
            </motion.p>
          </motion.div>

          <motion.div
            className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-4 auto-rows-fr"
            variants={containerVariants}
            initial="hidden"
            whileInView={isFeaturesInView ? "visible" : "hidden"}
            viewport={{ once: true }}
          >
            {[
              {
                icon: <Bot className="h-6 w-6" />,
                title: "Google Meet bot",
                description:
                  "The bot uses its saved Chrome sign-in to request entry to a meeting.",
                tech: "Chrome",
                size: "md:col-span-2 lg:col-span-3",
              },
              {
                icon: <Mic className="h-6 w-6" />,
                title: "Transcripts and summaries",
                description:
                  "OpenAI transcribes recorded audio and generates a meeting summary when configured.",
                tech: "OpenAI",
                size: "md:col-span-2 lg:col-span-3",
              },
              {
                icon: <Video className="h-6 w-6" />,
                title: "HD Recording",
                description: "High-quality audio and video recording with ffmpeg processing for optimal compression.",
                tech: "FFmpeg",
                size: "md:col-span-2 lg:col-span-2",
              },
              {
                icon: <Database className="h-6 w-6" />,
                title: "Cloud playback",
                description: "Stream your saved videos from Cloudinary and seek to any part of the meeting.",
                tech: "Cloudinary",
                size: "md:col-span-2 lg:col-span-2",
              },
              {
                icon: <Globe className="h-6 w-6" />,
                title: "Next.js Frontend",
                description: "Modern React-based dashboard for real-time monitoring and transcript access.",
                tech: "Next.js + React",
                size: "md:col-span-2 lg:col-span-2",
              },
              {
                icon: <Shield className="h-6 w-6" />,
                title: "Account access",
                description: "Your recording library shows the meetings saved to your account.",
                tech: "Signed video links",
                size: "md:col-span-4 lg:col-span-6",
              },
            ].map((feature, index) => (
              <motion.div
                key={index}
                className={`group relative rounded-xl border border-neutral-200 dark:border-neutral-700 p-6 bg-white dark:bg-neutral-800 hover:shadow-lg transition-all duration-300 ${feature.size}`}
                variants={itemVariants}
                whileHover={{
                  scale: 1.01,
                  y: -2,
                }}
              >
                <motion.div
                  className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 mb-4 group-hover:scale-105 transition-transform duration-300"
                  whileHover={{ rotate: 3 }}
                >
                  {feature.icon}
                </motion.div>

                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-2 group-hover:text-black dark:group-hover:text-white transition-colors">
                  {feature.title}
                </h3>

                <p className="text-neutral-600 dark:text-neutral-400 mb-3 text-sm leading-relaxed">
                  {feature.description}
                </p>

                <div className="flex items-center justify-between">
                  <Badge variant="secondary" className="text-xs font-medium">
                    {feature.tech}
                  </Badge>
                  <motion.div className="opacity-0 group-hover:opacity-100 transition-opacity" whileHover={{ x: 3 }}>
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </motion.div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </motion.section>

      {/* Pricing Section */}
  {/* Pricing Section */}
<motion.section
  ref={pricingRef}
  id="pricing"
  className="py-24 bg-gradient-to-b from-neutral-50 to-white dark:from-neutral-900 dark:to-neutral-800 dark:border-neutral-700"
  initial={{ opacity: 0 }}
  whileInView={{ opacity: 1 }}
  viewport={{ once: true }}
  transition={{ duration: 0.8 }}
>
  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <motion.div
      className="text-center mb-16 dark:text-neutral-400"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
    >
      <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-neutral-900 mb-4 dark:text-white">
        Simple, Transparent Pricing
      </h2>
      <p className="text-lg text-neutral-600 max-w-2xl mx-auto dark:text-neutral-300">
        Choose the perfect plan for your meeting automation needs. All plans include our core features with
        scalable limits.
      </p>
    </motion.div>

    <motion.div
      className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto"
      variants={containerVariants}
      initial="hidden"
      whileInView={isPricingInView ? "visible" : "hidden"}
      viewport={{ once: true }}
    >
      {[
        {
          name: "Starter",
          price: "$29",
          period: "/month",
          description: "Perfect for small teams getting started with meeting automation",
          features: [
            "Up to 50 meetings/month",
            "Basic transcription",
            "7-day recording storage",
            "Email support",
            "REST API access",
          ],
          popular: false,
          color: "border-neutral-200 dark:border-neutral-700",
          bg: "bg-white dark:bg-neutral-850",
        },
        {
          name: "Professional",
          price: "$99",
          period: "/month",
          description: "Advanced features for growing teams and businesses",
          features: [
            "Up to 500 meetings/month",
            "Advanced AI transcription",
            "30-day recording storage",
            "Priority support",
            "Advanced analytics",
            "Custom integrations",
            "Team collaboration",
          ],
          popular: true,
          color: "border-black dark:border-neutral-600 ring-2 ring-black dark:ring-2 dark:ring-neutral-600",
          bg: "bg-white dark:bg-neutral-800",
        },
        {
          name: "Enterprise",
          price: "Custom",
          period: "",
          description: "Tailored solutions for large organizations",
          features: [
            "Unlimited meetings",
            "Custom AI models",
            "Unlimited storage",
            "24/7 dedicated support",
            "On-premise deployment",
            "Custom integrations",
            "SLA guarantees",
            "Advanced security",
          ],
          popular: false,
          color: "border-neutral-200 dark:border-neutral-700",
          bg: "bg-white dark:bg-neutral-850",
        },
      ].map((plan, index) => (
        <motion.div
          key={index}
          className={`relative rounded-2xl border ${plan.color} p-8 ${plan.bg} hover:shadow-xl transition-all duration-500  dark:border-neutral-700 dark:bg-neutral-900`}
          variants={itemVariants}
          whileHover={{
            scale: 1.02,
            y: -5,
            boxShadow: plan.popular ? "0 25px 50px rgba(0,0,0,0.2)" : "0 25px 50px rgba(0,0,0,0.08)",
          }}
        >
          {plan.popular && (
            <motion.div
              className="absolute -top-4 left-1/2 transform -translate-x-1/2"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              <Badge className="bg-black text-white px-4 py-1 dark:bg-neutral-200 dark:text-black">
                Most Popular
              </Badge>
            </motion.div>
          )}

          <div className="text-center mb-8 ">
            <h3 className="text-2xl font-bold text-neutral-900 mb-2 dark:text-white">{plan.name}</h3>
            <div className="flex items-baseline justify-center gap-1 mb-4">
              <span className="text-4xl font-black text-neutral-900 dark:text-white">{plan.price}</span>
              <span className="text-neutral-600 dark:text-neutral-400">{plan.period}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">{plan.description}</p>
          </div>

          <ul className="space-y-3 mb-8">
            {plan.features.map((feature, featureIndex) => (
              <motion.li
                key={featureIndex}
                className="flex items-center gap-3"
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: featureIndex * 0.06 }}
              >
                {/* icon color adapts in dark mode */}
                <CheckCircle className="h-5 w-5 text-green-500 dark:text-green-400 flex-shrink-0" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300">{feature}</span>
              </motion.li>
            ))}
          </ul>

          <motion.button
            className={`w-full rounded-full py-3 px-6 text-sm font-semibold transition-all duration-300 ${
              plan.popular
                ? "bg-black text-white hover:opacity-90 dark:bg-white dark:text-black"
                : "border border-neutral-300 text-neutral-900 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:bg-transparent dark:hover:bg-neutral-800"
            }`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {plan.name === "Enterprise" ? "Contact Sales" : "Start Free Trial"}
          </motion.button>
        </motion.div>
      ))}
    </motion.div>

    {/* Pricing FAQ */}
    <motion.div
      className="mt-16 max-w-3xl mx-auto"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: 0.5 }}
    >
      <h3 className="text-2xl font-bold text-center text-neutral-900 mb-8 dark:text-white">
        Frequently Asked Questions
      </h3>

      <div className="space-y-4">
        {[
          {
            question: "How does the meeting automation work?",
            answer:
              "Paste a Google Meet link in the dashboard. The bot records once it is admitted and uploads the finished video to your recording library.",
          },
          {
            question: "When is a transcript available?",
            answer:
              "When OpenAI is configured, the transcript and summary appear in the recording details after processing.",
          },
          {
            question: "Can I watch the full recording?",
            answer:
              "Yes. Select Watch when the upload is ready. The video player supports seeking and full-screen playback.",
          },
          {
            question: "Who can access my recording library?",
            answer:
              "Recap.AI requires you to sign in and checks recording ownership before issuing a playback link.",
          },
        ].map((faq, index) => (
          <motion.div
            key={index}
            className="rounded-lg border border-neutral-200 p-6 bg-white dark:bg-neutral-850 dark:border-neutral-700"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.1 }}
          >
            <h4 className="font-semibold text-neutral-900 mb-2 ">{faq.question}</h4>
            <p className="text-sm text-neutral-600 dark:text-neutral-600">{faq.answer}</p>
          </motion.div>
        ))}
      </div>
    </motion.div>
  </div>
</motion.section>


      {/* Final CTA Section */}
      <motion.section
        className="py-24 bg-black text-white relative overflow-hidden"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8 }}
      >
        {/* Animated Background */}
        <div className="absolute inset-0">
          <motion.div
            className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-600/20"
            animate={{
              background: [
                "linear-gradient(45deg, rgba(59,130,246,0.2), rgba(168,85,247,0.2))",
                "linear-gradient(45deg, rgba(168,85,247,0.2), rgba(236,72,153,0.2))",
                "linear-gradient(45deg, rgba(236,72,153,0.2), rgba(59,130,246,0.2))",
              ],
            }}
            transition={{ duration: 8, repeat: Number.POSITIVE_INFINITY }}
          />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            className="text-center"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <motion.h2
              className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight mb-6"
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
            >
              Ready to Automate Your
              <br />
              <motion.span
                className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent"
                animate={{
                  backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
                }}
                transition={{ duration: 5, repeat: Number.POSITIVE_INFINITY }}
                style={{ backgroundSize: "200% 200%" }}
              >
                Meeting Workflow?
              </motion.span>
            </motion.h2>

            <motion.p
              className="text-xl text-neutral-300 max-w-2xl mx-auto mb-10"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
            >
              Join thousands of teams already using MeetBot.ai to streamline their Google Meet sessions with intelligent
              automation and AI-powered transcription.
            </motion.p>

            <motion.div
              className="flex flex-col sm:flex-row gap-4 justify-center items-center"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.4 }}
            >
              <motion.button
                className="inline-flex items-center justify-center rounded-full bg-white text-black px-8 py-4 text-lg font-semibold hover:bg-neutral-100 transition-all duration-300"
                whileHover={{
                  scale: 1.05,
                  boxShadow: "0 20px 40px rgba(255,255,255,0.3)",
                  y: -2,
                }}
                whileTap={{ scale: 0.95 }}
              >
                <Rocket className="mr-2 h-5 w-5" />
                <span>Start Free Trial</span>
                <ArrowRight className="ml-2 h-5 w-5" />
              </motion.button>

            </motion.div>

            <motion.div
              className="mt-8 flex items-center justify-center gap-8 text-sm text-neutral-400"
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.6 }}
            >
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-400" />
                <span>No credit card required</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-400" />
                <span>Setup in 5 minutes</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-400" />
                <span>Cancel anytime</span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </motion.section>

      {/* Footer */}
      <footer className="py-16 border-t border-neutral-200 bg-white  dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            className="grid md:grid-cols-4 gap-8 mb-12"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            {/* Brand */}
            <div className="md:col-span-1">
              <motion.div className="flex items-center gap-2 mb-4" whileHover={{ scale: 1.05 }}>
                <div className="h-8 w-8 rounded-lg bg-black flex items-center justify-center">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <span className="text-xl font-black">Recap.ai</span>
              </motion.div>
              <p className="text-sm text-neutral-600 mb-4 dark:text-neutral-300">
                Google Meet recording, cloud playback, and meeting summaries.
              </p>
              <div className="flex gap-3">
                {["GitHub", "Twitter", "LinkedIn"].map((social, index) => (
                  <motion.a
                    key={social}
                    href="#"
                    className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 hover:bg-black hover:text-white transition-colors dark:text-neutral-400 dark:hover:text-white"
                    whileHover={{ scale: 1.1, y: -2 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <span className="text-xs font-bold">{social[0]}</span>
                  </motion.a>
                ))}
              </div>
            </div>

            {/* Product */}
            <div>
              <h4 className="font-semibold text-neutral-900 mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-neutral-600 dark:text-neutral-400 ">
                {["Features", "Pricing", "API Documentation", "Integrations", "Changelog"].map((item, index) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <a href="#" className="hover:text-black transition-colors">
                      {item}
                    </a>
                  </motion.li>
                ))}
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="font-semibold text-neutral-900 mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-neutral-600  dark:text-neutral-400">
                {["About Us", "Blog", "Careers", "Press", "Contact"].map((item, index) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <a href="#" className="hover:text-black transition-colors">
                      {item}
                    </a>
                  </motion.li>
                ))}
              </ul>
            </div>

            {/* Support */}
            <div>
              <h4 className="font-semibold text-neutral-900 mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-neutral-600  dark:text-neutral-400">
                {["Help Center", "Community", "Status", "Security", "Privacy"].map((item, index) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <a href="#" className="hover:text-black transition-colors">
                      {item}
                    </a>
                  </motion.li>
                ))}
              </ul>
            </div>
          </motion.div>

          {/* Bottom */}
          <motion.div
            className="flex flex-col md:flex-row items-center justify-between gap-4 pt-8 border-t border-neutral-200"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <p className="text-sm text-neutral-500">
              © {new Date().getFullYear()} MeetBot.ai — Built with ♥ for automation enthusiasts.
            </p>
            <div className="flex items-center gap-6 text-sm text-neutral-500">
              <a href="#" className="hover:text-black transition-colors">
                Terms
              </a>
              <a href="#" className="hover:text-black transition-colors">
                Privacy
              </a>
              <a href="#" className="hover:text-black transition-colors">
                Cookies
              </a>
            </div>
          </motion.div>
        </div>
      </footer>

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        mode={loginMode}
        onModeChange={setLoginMode}
        onLogin={handleLogin}
        onSignUp={handleSignup}
      />
    </div>
  )
}
