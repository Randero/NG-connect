import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';
import { Flag } from 'lucide-react';
import { campaign } from '@/campaign';

const TicketSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  const people = [
    { name: campaign.candidate.fullName, role: `${campaign.party.abbr} Candidate for ${campaign.candidate.office}`, photo: campaign.about.portrait },
    { name: campaign.runningMate.name, role: campaign.runningMate.role, photo: campaign.runningMate.photo },
  ];

  return (
    <section id="ticket" className="py-20 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 50 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8 }}
          className="text-center mb-14"
        >
          <img src={campaign.party.logo} alt={`${campaign.party.name} logo`} className="h-20 w-auto mx-auto mb-6 rounded-lg shadow" />
          <div className="inline-flex items-center px-6 py-3 bg-blue-100 text-blue-600 rounded-full font-semibold mb-6">
            <Flag className="w-5 h-5 mr-2" />
            {campaign.party.abbr} Ticket · {campaign.candidate.state} {campaign.candidate.year}
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            The Ticket for <span className="text-blue-600">Niger</span>
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            The {campaign.party.name} candidates for Governor and Deputy Governor of {campaign.candidate.state}.
          </p>
        </motion.div>

        <div className="grid sm:grid-cols-2 gap-8">
          {people.map((person, index) => (
            <motion.div
              key={person.name}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.3 + index * 0.2, duration: 0.7 }}
              whileHover={{ y: -6 }}
              className="bg-gradient-to-br from-white to-gray-50 rounded-3xl shadow-lg border border-gray-100 overflow-hidden"
            >
              <img
                src={person.photo.src}
                alt={person.photo.alt}
                style={{ objectPosition: person.photo.position }}
                className="w-full h-80 object-cover"
              />
              <div className="p-6 text-center">
                <h3 className="text-xl font-bold text-gray-900">{person.name}</h3>
                <p className="text-blue-600 font-medium mt-1">{person.role}</p>
                <p className="text-sm text-gray-500 mt-2">{campaign.party.name} ({campaign.party.abbr})</p>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.7, duration: 0.8 }}
          className="mt-14 grid lg:grid-cols-2 rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900"
        >
          <div className="relative min-h-[18rem]">
            <img
              src={campaign.runningMateBio.together.src}
              alt={campaign.runningMateBio.together.alt}
              style={{ objectPosition: campaign.runningMateBio.together.position }}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-slate-900/80" />
            <p className="absolute bottom-4 left-5 right-5 text-sm text-white/90 lg:hidden">{campaign.runningMateBio.together.caption}</p>
          </div>
          <div className="p-8 md:p-10 flex flex-col justify-center">
            <p className="text-blue-300 font-semibold text-sm uppercase tracking-wide mb-2">{campaign.runningMateBio.heading}</p>
            <h3 className="text-3xl font-bold text-white mb-1">{campaign.runningMate.name}</h3>
            <p className="text-green-400 font-medium mb-4">{campaign.runningMate.role}</p>
            <p className="text-slate-300 leading-relaxed">{campaign.runningMateBio.text}</p>
            <p className="text-slate-400 text-sm mt-3">{campaign.runningMateBio.note}</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default TicketSection;
