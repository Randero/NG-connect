import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Newspaper } from 'lucide-react';
import { campaign } from '@/campaign';

const HighlightsSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const { highlights } = campaign;

  return (
    <section id="highlights" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div ref={ref} initial={{ opacity: 0, y: 50 }} animate={isInView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.8 }} className="text-center mb-14">
          <div className="inline-flex items-center px-6 py-3 bg-blue-100 text-blue-600 rounded-full font-semibold mb-6">
            <Newspaper className="w-5 h-5 mr-2" />
            {highlights.badge}
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900">{highlights.title}</h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {highlights.items.map((item, index) => (
            <motion.article
              key={item.title}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.2 + index * 0.15, duration: 0.7 }}
              whileHover={{ y: -6 }}
              className="bg-gradient-to-br from-white to-gray-50 rounded-3xl shadow-lg border border-gray-100 overflow-hidden"
            >
              <div className="relative">
                <img src={item.image.src} alt={item.image.alt} style={{ objectPosition: item.image.position }} className="w-full h-64 object-cover" />
                <span className="absolute top-4 left-4 bg-blue-600 text-white text-xs font-semibold px-3 py-1 rounded-full">{item.tag}</span>
              </div>
              <div className="p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-gray-600 leading-relaxed">{item.text}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HighlightsSection;
