// Single source of truth for everything specific to the candidate / campaign.
// To reuse this site for another campaign, edit this file and the images in public/campaigns/.
// Claims about the candidate are worded "reported" where they come from press or supporters.
import { Scale, Landmark, Megaphone, Flag, Shield, Users, Lightbulb, Eye, Sprout, HeartHandshake } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Img { src: string; position: string; alt: string }

/** Image in public/campaigns/niger/. `position` is the CSS object-position that keeps faces framed. */
const img = (file: string, alt: string, position = 'center 25%'): Img => ({ src: `/campaigns/niger/${file}`, position, alt });

export const campaign = {
  id: 'niger',
  demoMode: true,
  brand: {
    name: 'Ndarani Connect',
    tagline: 'Niger for Change',
    short: 'Meet Ndarani',
    logo: '/campaigns/niger/favicon.svg',
  },
  party: { name: 'Social Democratic Party', abbr: 'SDP', logo: '/campaigns/niger/sdp-logo.png' },
  candidate: {
    fullName: 'Mohammed Ndarani Mohammed, SAN',
    line1: 'Mohammed Ndarani',
    line2: 'Mohammed, SAN',
    state: 'Niger State',
    office: 'Governor',
    year: '2027',
  },
  runningMate: { name: 'Japhet Pada Samson', role: 'Deputy Governorship Candidate', photo: img('san-14.jpg', 'Japhet Pada Samson', 'center 8%') },
  hero: {
    badge: 'SDP · Niger State 2027 Campaign',
    paragraph: 'A Senior Advocate of Nigeria and the Social Democratic Party candidate for Governor of Niger State. Join a movement for unity, accountability and opportunity in every community.',
    stats: [
      { value: '₦100m', label: 'Student scholarships (reported)' },
      { value: '3', label: 'Platforms to Earn On' },
      { value: '24 hrs', label: 'Review Time' },
    ],
    slides: [
      { ...img('san-2.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center 20%'), title: 'Visionary Leadership', description: 'A brighter future for every community in Niger State' },
      { ...img('san-9.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center 20%'), title: 'Service to the People', description: 'Education and empowerment through his foundation' },
      { ...img('san-4.jpg', 'Mohammed Ndarani Mohammed, SAN, addressing a gathering', 'center 25%'), title: 'Close to the People', description: 'Listening, engaging and speaking for every community' },
      { ...img('san-5.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center 20%'), title: 'Experience You Can Trust', description: 'Legal discipline applied to public service' },
    ],
  },
  meet: {
    badge: 'Meet Ndarani',
    paragraph: 'A distinguished lawyer, philanthropist and grassroots leader, now offering himself to Niger State as the SDP candidate for Governor in 2027.',
    cards: [
      { image: img('san-2.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center 20%'), title: 'Distinguished Advocate', description: 'A Senior Advocate of Nigeria, among the most senior ranks of the Nigerian bar, with a respect for the rule of law and due process.', icon: Scale, gradient: 'from-blue-600 to-blue-800' },
      { image: img('san-11.jpg', 'The SDP ticket', 'center 30%'), title: 'A Balanced Ticket', description: 'Contesting alongside Japhet Pada Samson, the party’s candidate for Deputy Governor of Niger State.', icon: Landmark, gradient: 'from-green-600 to-green-800' },
      { image: img('san-3.jpg', 'In conversation with the press', 'center 35%'), title: 'Open and Accessible', description: 'Regularly engages the public and the press, with a campaign built on issues rather than personalities.', icon: Megaphone, gradient: 'from-purple-600 to-purple-800' },
      { image: img('san-16.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center 14%'), title: 'Candidate for 2027', description: 'Standing on the SDP platform for a brighter Niger State, with unity and inclusive development at its heart.', icon: Flag, gradient: 'from-orange-600 to-orange-800' },
    ] as { image: Img; title: string; description: string; icon: LucideIcon; gradient: string }[],
  },
  gallery: [
    { ...img('san-1.jpg', 'Mohammed Ndarani Mohammed, SAN', 'center top'), title: 'Mohammed Ndarani Mohammed, SAN', description: 'The SDP candidate for Governor of Niger State, 2027.' },
    { ...img('san-4.jpg', 'Addressing a gathering', 'center 25%'), title: 'Speaking for the People', description: 'Addressing community leaders and supporters.' },
    { ...img('san-8.jpg', 'Scholarship cheque presentation', 'center 40%'), title: 'Investing in Education', description: 'A ₦100 million scholarship fund for indigent students, presented in Bida in February 2026.' },
    { ...img('san-3.jpg', 'Press engagement', 'center 35%'), title: 'Engaging the Public', description: 'In conversation with journalists and community leaders.' },
    { ...img('san-12.jpg', 'Women supporters', 'center 40%'), title: 'Women Show Their Support', description: 'Women leaders affirm their confidence in his leadership.' },
    { ...img('san-16.jpg', 'Mohammed Ndarani Mohammed, SAN for Governor', 'center top'), title: 'For Governor of Niger State', description: 'The SDP candidate for Governor, 2027.' },
    { ...img('san-14.jpg', 'Japhet Pada Samson for Deputy Governor', 'center top'), title: 'For Deputy Governor', description: 'Japhet Pada Samson, the SDP running mate.' },
    { ...img('san-0.jpg', 'SDP Liberation 2027 campaign poster', 'center 30%'), title: 'Liberation 2027', description: 'Competence, credibility and accountability.' },
    { ...img('san-10.jpg', 'SDP campaign poster', 'center 30%'), title: 'A Brighter Niger State Is Possible', description: 'The SDP campaign message for 2027.' },
  ],
  about: {
    paragraph: 'Mohammed Ndarani Mohammed, SAN, brings the discipline of the law and a long record of community giving to the race for Government House. His campaign rests on a simple conviction: Niger State will prosper when every community is secure, every child can afford an education and every citizen is treated fairly. He offers experience, integrity and a heart for service.',
    achievements: [
      'Senior Advocate of Nigeria, one of the most senior ranks of the Nigerian bar',
      'Founder of the Mohammed Ndarani Humanitarian Foundation, which supports education, health, agriculture and the empowerment of women and youth',
      '₦100 million scholarship fund for indigent tertiary students across eight local government areas, presented in Bida in February 2026 (reported)',
      'Scholarships for 11 Niger State students, up to postgraduate level (reported)',
      '₦30 million in relief for victims of the Mokwa flood (reported)',
      'Backed by women’s and youth coalitions from across Niger State',
    ],
    footnote: 'Giving and endorsements are as reported by the press and supporters. Demo content, to be confirmed by the campaign before public use.',
    portrait: img('san-16.jpg', 'Mohammed Ndarani Mohammed, SAN, SDP candidate for Governor of Niger State', 'center top'),
    badges: [{ value: '₦100m', label: 'Education fund (reported)' }, { value: 'SDP', label: 'Governorship Candidate' }],
    visionCards: [
      { icon: Shield, title: 'Security & Peace', description: 'Safer communities across all 25 local government areas, with the protection of lives and livelihoods first.' },
      { icon: Users, title: 'Youth & Women', description: 'Real opportunity and a seat at the table for the young people and women of Niger State.' },
      { icon: Eye, title: 'Accountability', description: 'Transparent management of public resources and a government that answers to the people.' },
      { icon: Lightbulb, title: 'Inclusive Governance', description: 'Respect for every community, with leadership that listens and serves all of Niger.' },
    ] as { icon: LucideIcon; title: string; description: string }[],
  },
  agenda: {
    intro: 'Five priorities that have shaped the campaign message. A full manifesto will be published by the campaign.',
    pillars: [
      { icon: Shield, title: 'Security & Peace', text: 'Protecting lives and property in every community.' },
      { icon: Users, title: 'Youth & Women Empowerment', text: 'Opportunity, skills and a voice for young people and women.' },
      { icon: Eye, title: 'Accountability & Transparency', text: 'Open government and honest use of public resources.' },
      { icon: HeartHandshake, title: 'Inclusive Governance', text: 'Every community and culture counted and respected.' },
      { icon: Sprout, title: 'Grassroots Development', text: 'Development driven from wards and local communities upward.' },
    ] as { icon: LucideIcon; title: string; text: string }[],
  },
  runningMateBio: {
    heading: 'Meet the Running Mate',
    text: 'Japhet Pada Samson is the Social Democratic Party’s candidate for Deputy Governor of Niger State. He stands alongside Mohammed Ndarani Mohammed, SAN, on the 2027 ticket, offering a complementary partnership for the people of Niger State.',
    note: 'A fuller profile will be added once confirmed by the campaign.',
    together: { ...img('san-11.jpg', 'Mohammed Ndarani Mohammed, SAN, and Japhet Pada Samson, the SDP ticket', 'center top'), caption: 'The SDP ticket for Niger State.' },
  },
  impact: {
    badge: 'Service to the Community',
    title: 'A Record of Giving Back',
    intro: 'Education and relief support attributed to Mr Ndarani and his foundation. These figures are as reported by the press and are linked to their sources.',
    items: [
      { icon: 'GraduationCap', figure: '₦100m', title: 'Scholarships for Indigent Students', text: 'Through the Women Wing of the Mohammed Ndarani Humanitarian Foundation, a ₦100 million fund was presented in Bida in February 2026 to support tertiary students from Bida, Lavun, Edati, Mokwa, Agaie, Lapai, Katcha and Gbako. Beneficiaries were reported to receive ₦100,000 each, paid directly into their accounts.', source: 'Blueprint', url: 'https://blueprint.ng/ndarani-foundation-donates-n100m-scholarship-to-indigent-students-in-niger-south/' },
      { icon: 'LifeBuoy', figure: '₦30m', title: 'Relief for Mokwa Flood Victims', text: 'Reported to have donated ₦30 million to families affected by the Mokwa flood, in the aftermath of the May 2025 disaster.', source: 'Daily Nigerian', url: 'https://dailynigerian.com/mokwa-floods-ndarani-donates-n30m-to-victims/' },
      { icon: 'Award', figure: '11', title: 'Scholarships up to Postgraduate Level', text: 'Reported to have awarded scholarships to 11 Niger State students at various universities, with a pledge to sponsor some through postgraduate study.', source: 'News Agency of Nigeria', url: 'https://nannews.ng/scholarship/' },
    ],
  },
  highlights: {
    badge: 'Campaign Highlights',
    title: 'Momentum Across Niger State',
    items: [
      { tag: 'Education', title: 'A ₦100 Million Investment in Students', text: 'The Mohammed Ndarani Humanitarian Foundation presented a ₦100 million scholarship fund in Bida in February 2026, opening doors for indigent students across the zone.', image: img('san-8.jpg', 'Scholarship cheque presentation in Bida', 'center 45%') },
      { tag: 'Women', title: 'Women Leaders Affirm Their Confidence', text: 'Women’s groups gathered to express confidence in his leadership, pointing to his support for education, cooperatives and women’s empowerment.', image: img('san-12.jpg', 'Women supporters at a rally', 'center 45%') },
      { tag: 'Community', title: 'Listening to the People of Niger State', text: 'Out among community members and the press, he keeps the campaign open and accessible, while youth and women coalitions across the state have pledged to mobilise behind his candidacy.', image: img('san-3.jpg', 'In conversation with community members and the press', 'center 35%') },
    ],
  },
  contact: {
    phone: '+234 800 000 0000',
    phoneHref: 'tel:+2348000000000',
    email: 'info@example.com',
    office: 'Campaign Office, Minna, Niger State',
  },
  footer: {
    blurb: 'Join our movement for unity, accountability and inclusive development in Niger State. Together, we can build a better future for everyone.',
    credit: 'Powered by AI CYBER TECH',
  },
  share: {
    hashtags: ['#NdaraniForNiger', '#Niger2027', '#SDP'],
    text: 'Niger for Change! Supporting Mohammed Ndarani Mohammed, SAN, SDP candidate for Governor of Niger State, 2027.',
  },
  involve: [
    { label: 'Register to vote (INEC)', href: 'https://cvr.inecnigeria.org' },
    { label: 'INEC website', href: 'https://inecnigeria.org' },
  ],
};
export default campaign;
