import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { ListChecks, ExternalLink } from 'lucide-react';
import { campaign } from '@/campaign';

const AgendaSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  return (
    <section id="agenda" className="py-20 bg-gradient-to-br from-blue-50 via-white to-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-14"
        >
          <div className="inline-flex items-center px-6 py-3 bg-green-100 text-green-700 rounded-full font-semibold mb-6">
            <ListChecks className="w-5 h-5 mr-2" />
            Our Agenda
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            The Agenda for <span className="text-blue-600">Niger</span>
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">{campaign.agenda.intro}</p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {campaign.agenda.pillars.map((pillar, index) => (
            <motion.div
              key={pillar.title}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.2 + index * 0.1, duration: 0.6 }}
              whileHover={{ scale: 1.03, y: -5 }}
              className="bg-white p-8 rounded-3xl shadow-lg border border-gray-100"
            >
              <div className="w-14 h-14 bg-gradient-to-r from-blue-600 to-blue-500 rounded-2xl flex items-center justify-center mb-5 shadow-lg">
                <pillar.icon className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">{pillar.title}</h3>
              <p className="text-gray-600 leading-relaxed">{pillar.text}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-14 text-center">
          <p className="text-gray-600 mb-4">Get involved and help carry the message.</p>
          <div className="flex flex-wrap justify-center gap-3">
            {campaign.involve.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-5 py-3 rounded-full bg-white border border-blue-200 text-blue-700 font-semibold shadow hover:bg-blue-50 transition-colors"
              >
                {link.label}
                <ExternalLink className="w-4 h-4 ml-2" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default AgendaSection;
