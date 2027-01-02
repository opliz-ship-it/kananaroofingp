import React from 'react';
import { Outlet } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import ExpoBanner from './ExpoBanner';
import Navbar from './Navbar';
import Footer from './Footer';
import FloatingWhatsApp from './FloatingWhatsApp';
import QuoteModal from './QuoteModal';
import VisitCounter from './VisitCounter';

const Layout: React.FC = () => {
    const { language } = useLanguage();

    return (
        <div className="flex flex-col min-h-screen bg-industrial-light">
            <ExpoBanner language={language} />
            <Navbar />
            <main className="flex-1 w-full">
                <Outlet />
            </main>
            <Footer />
            <FloatingWhatsApp />
            <QuoteModal />
            <VisitCounter />
        </div>
    );
};

export default Layout;
