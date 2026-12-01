import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { HeartHandshake, GraduationCap, LifeBuoy, Award, ExternalLink } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { campaign } from '@/campaign';

const ICONS: Record<string, LucideIcon> = { GraduationCap, LifeBuoy, Award };

const ImpactSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const { impact } = campaign;

  return (
    <section id="impact" className="py-20 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 relative overflow-hidden">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, white 2px, transparent 2px), radial-gradient(circle at 75% 75%, white 2px, transparent 2px)', backgroundSize: '100px 100px' }} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <motion.div ref={ref} initial={{ opacity: 0, y: 50 }} animate={isInView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8 }} className="text-center mb-14">
          <div className="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-500/20 to-green-500/20 border border-blue-400/30 text-blue-300 rounded-full font-semibold mb-6">
            <HeartHandshake className="w-5 h-5 mr-2" />
            {impact.badge}
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">{impact.title}</h2>
          <p className="text-lg text-slate-300 max-w-3xl mx-auto">{impact.intro}</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {impact.items.map((item, index) => {
            const Icon = ICONS[item.icon] ?? Award;
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 40 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.2 + index * 0.15, duration: 0.7 }}
                whileHover={{ y: -8 }}
                className="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 p-8 shadow-2xl flex flex-col"
              >
                <div className="flex items-center justify-between mb-5">
                  <span className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-green-400">{item.figure}</span>
                  <span className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center"><Icon className="w-6 h-6 text-white" /></span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3">{item.title}</h3>
                <p className="text-slate-300 text-sm leading-relaxed flex-1">{item.text}</p>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center text-sm font-semibold text-blue-300 hover:text-white">
                  Reported by {item.source}
                  <ExternalLink className="w-4 h-4 ml-2" />
                </a>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default ImpactSection;
