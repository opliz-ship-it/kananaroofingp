import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LanguageWrapper from './components/LanguageWrapper';
import { LanguageProvider } from './context/LanguageContext';
import { QuoteProvider } from './context/QuoteContext';
import { SiteDataProvider } from './context/SiteDataContext';
import Layout from './components/Layout';
import Home from './pages/Home';
import About from './pages/About';
import Services from './pages/Services';
import Projects from './pages/Projects';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

const Admin = lazy(() => import('./pages/Admin'));

function AdminRouteFallback() {
  return (
    <div
      role="status"
      aria-label="Loading admin workspace"
      className="min-h-screen bg-[#14181F] flex items-center justify-center p-6"
    >
      <div className="w-8 h-8 rounded-full border-2 border-terracotta-500 border-t-transparent animate-spin" />
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <SiteDataProvider>
        <QuoteProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Navigate to="/ar" replace />} />
              <Route path="/admin" element={<Navigate to="/ar/admin" replace />} />
              <Route path="/:lang" element={<LanguageWrapper />}>
                <Route element={<Layout />}>
                  <Route index element={<Home />} />
                  <Route path="about" element={<About />} />
                  <Route path="services" element={<Services />} />
                  <Route path="projects" element={<Projects />} />
                  <Route path="contact" element={<Contact />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                <Route
                  path="admin"
                  element={
                    <Suspense fallback={<AdminRouteFallback />}>
                      <Admin />
                    </Suspense>
                  }
                />
              </Route>
            </Routes>
          </BrowserRouter>
        </QuoteProvider>
      </SiteDataProvider>
    </LanguageProvider>
  );
}

export default App;
