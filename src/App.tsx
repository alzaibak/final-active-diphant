import "@fontsource/outfit/300.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/outfit/800.css";
import "./i18n";

import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Toaster } from "./components/ui/toaster";
import { Toaster as Sonner } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  useNavigate,
  Outlet,
} from "react-router-dom"; // ← added useNavigate
import ScrollToTop from "./components/ScrollToTop";
import Index from "./pages/Index";
import Projects from "./pages/Projects";
import ProjectDetail from "./pages/ProjectDetail";
import Contact from "./pages/Contact";
import Services from "./pages/Services";
import Team from "./pages/Team";
import NotFound from "./pages/NotFound";
import Legal from "./pages/Legal";
import Navbar from "./components/Navbar";

const queryClient = new QueryClient();
const supportedLangs = ["en", "fr", "ar"];

function getDefaultLanguage(): string {
  const stored = localStorage.getItem("userLang");
  if (stored && supportedLangs.includes(stored)) return stored;
  const browserLang = navigator.language.split("-")[0];
  return supportedLangs.includes(browserLang) ? browserLang : "en";
}

// Component that reads language from URL and synchronises i18n
function LanguageWrapper() {
  const { lang } = useParams<{ lang: string }>();
  const { i18n } = useTranslation();
  const navigate = useNavigate(); // ← now defined

  useEffect(() => {
    // If language is not supported, redirect to a valid default
    if (lang && !supportedLangs.includes(lang)) {
      navigate(`/${getDefaultLanguage()}/`, { replace: true });
      return;
    }

    // Sync i18n language with URL
    if (lang && lang !== i18n.language) {
      i18n.changeLanguage(lang);
    }

    // Set document direction (RTL for Arabic)
    document.documentElement.dir = i18n.language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = i18n.language;
  }, [lang, i18n, navigate]);

  return (
    <>
      <Navbar />
      <ScrollToTop />
      <Outlet />
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Redirect root to user's preferred language */}
            <Route
              path="/"
              element={<Navigate to={`/${getDefaultLanguage()}/`} replace />}
            />
            {/* Language‑aware routes */}
            <Route path="/:lang" element={<LanguageWrapper />}>
              <Route index element={<Index />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="services" element={<Services />} />
              <Route path="team" element={<Team />} />
              <Route path="contact" element={<Contact />} />
              <Route path="privacy" element={<Legal kind="privacy" />} />
              <Route path="terms" element={<Legal kind="terms" />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;