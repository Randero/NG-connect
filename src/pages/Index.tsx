
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Navbar from '@/components/Navbar';
import HeroSection from '@/components/HeroSection';
import StatsSection from '@/components/StatsSection';
import AboutSection from '@/components/AboutSection';
import PostEarnSection from '@/components/PostEarnSection';
import MeetCandidateSection from '@/components/MeetCandidateSection';
import TicketSection from '@/components/TicketSection';
import AgendaSection from '@/components/AgendaSection';
import ImpactSection from '@/components/ImpactSection';
import HighlightsSection from '@/components/HighlightsSection';
import GallerySection from '@/components/GallerySection';
import NewsSection from '@/components/NewsSection';
import ContactSection from '@/components/ContactSection';
import Footer from '@/components/Footer';

const Index = () => {
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    setIsLoaded(true);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-gray-50">
      <Navbar />
      
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isLoaded ? 1 : 0 }}
        transition={{ duration: 0.8 }}
        className="overflow-hidden"
      >
        <HeroSection />
        <StatsSection />
        <MeetCandidateSection />
        <TicketSection />
        <ImpactSection />
        <HighlightsSection />
        <AgendaSection />
        <GallerySection />
        <NewsSection />
        <PostEarnSection />
        <AboutSection />
        <ContactSection />
        <Footer />
      </motion.div>
    </div>
  );
};

export default Index;
