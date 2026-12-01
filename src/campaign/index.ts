// Single source of truth for everything specific to the candidate / campaign.
// To reuse this site for another campaign, edit this file and the images in public/campaigns/.
// NOTE: photos and the party logo below are PLACEHOLDERS until the real files are supplied.
import { Scale, Landmark, Megaphone, Flag, Shield, Users, Lightbulb, Eye, Sprout, HeartHandshake } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Img { src: string; position: string; alt: string }

const p = (n: number, alt: string, position = 'center 30%'): Img => ({ src: `/campaigns/niger/portrait-${n}.svg`, position, alt });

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
  runningMate: { name: 'Japhet Pada Samson', role: 'Deputy Governorship Candidate', photo: p(2, 'Japhet Pada Samson', 'center 25%') },
  hero: {
    badge: 'SDP · Niger State 2027 Campaign',
    paragraph: 'Senior Advocate of Nigeria and the Social Democratic Party candidate for Governor of Niger State in 2027. Join the movement for a united, accountable and inclusive Niger.',
    stats: [
      { value: 'SAN', label: 'Senior Advocate of Nigeria' },
      { value: '3', label: 'Platforms to Earn On' },
      { value: '24 hrs', label: 'Review Time' },
    ],
    slides: [
      { ...p(1, 'Mohammed Ndarani Mohammed, SAN', 'center 25%'), title: 'Accountability', description: 'Open, answerable leadership for Niger State' },
      { ...p(3, 'Campaign rally', 'center 30%'), title: 'Unity', description: 'One Niger, across every community' },
      { ...p(4, 'Youth and women', 'center 35%'), title: 'Opportunity', description: 'Youth and women at the heart of the plan' },
    ],
  },
  meet: {
    badge: 'Meet Ndarani',
    paragraph: 'A lawyer and Senior Advocate of Nigeria, now the SDP candidate asking Niger State for its mandate in 2027.',
    cards: [
      { image: p(1, 'Lawyer', 'center 20%'), title: 'Senior Advocate of Nigeria', description: 'A leading member of the Nigerian bar, bringing legal discipline and a respect for due process to public life.', icon: Scale, gradient: 'from-blue-600 to-blue-800' },
      { image: p(2, 'Ticket', 'center 25%'), title: 'The SDP Ticket', description: 'Running for Governor with Japhet Pada Samson as deputy governorship candidate.', icon: Landmark, gradient: 'from-green-600 to-green-800' },
      { image: p(3, 'Grassroots', 'center 20%'), title: 'Grassroots Mobilisation', description: 'A campaign built from the ground up: wards, communities and local government areas.', icon: Megaphone, gradient: 'from-purple-600 to-purple-800' },
      { image: p(4, 'Candidate', 'center 20%'), title: 'Candidate for 2027', description: 'Standing for the SDP in the 2027 Niger State governorship election, with issue-based politics.', icon: Flag, gradient: 'from-orange-600 to-orange-800' },
    ] as { image: Img; title: string; description: string; icon: LucideIcon; gradient: string }[],
  },
  gallery: [
    { ...p(1, 'Candidate'), title: 'Mohammed Ndarani Mohammed, SAN', description: 'Niger State 2027 campaign (placeholder photo).' },
    { ...p(3, 'Rally'), title: 'On the Campaign Trail', description: 'Placeholder, to be replaced with campaign photos.' },
    { ...p(2, 'Ticket'), title: 'The SDP Ticket', description: 'Placeholder, to be replaced with campaign photos.' },
    { ...p(4, 'Community'), title: 'With the Community', description: 'Placeholder, to be replaced with campaign photos.' },
  ],
  about: {
    paragraph: 'Mohammed Ndarani Mohammed, SAN, is a Senior Advocate of Nigeria and the Social Democratic Party candidate for Governor of Niger State. His campaign is built on grassroots mobilisation, issue-based politics, unity, accountability and inclusiveness, with the aim of a Niger State where every community and every citizen has a stake.',
    achievements: [
      'Senior Advocate of Nigeria (SAN)',
      'Social Democratic Party candidate for Governor of Niger State, 2027',
      'Running with Japhet Pada Samson as deputy governorship candidate',
      'Campaign themes: unity, accountability, transparency and inclusiveness',
      'Committed to empowering the youth and women of Niger State',
    ],
    footnote: 'Demo content. Biography details are to be confirmed with the campaign before public use.',
    portrait: p(1, 'Mohammed Ndarani Mohammed, SAN', 'center 25%'),
    badges: [{ value: 'SAN', label: 'Senior Advocate of Nigeria' }, { value: 'SDP', label: 'Governorship Candidate' }],
    visionCards: [
      { icon: Shield, title: 'Security & Peace', description: 'Safer communities across all 25 local government areas, with the safety of lives and livelihoods first.' },
      { icon: Users, title: 'Youth & Women', description: 'Real opportunity and a seat at the table for the young people and women of Niger State.' },
      { icon: Eye, title: 'Accountability', description: 'Transparent management of public resources and a government that answers to the people.' },
      { icon: Lightbulb, title: 'Inclusive Governance', description: 'Respect for every community, with leadership that listens and serves all of Niger.' },
    ] as { icon: LucideIcon; title: string; description: string }[],
  },
  agenda: {
    intro: 'Five themes the campaign has put forward. A full manifesto will be published by the campaign.',
    pillars: [
      { icon: Shield, title: 'Security & Peace', text: 'Protecting lives and property in every community.' },
      { icon: Users, title: 'Youth & Women Empowerment', text: 'Opportunity, skills and a voice for young people and women.' },
      { icon: Eye, title: 'Accountability & Transparency', text: 'Open government and honest use of public resources.' },
      { icon: HeartHandshake, title: 'Inclusive Governance', text: 'Every community and culture counted and respected.' },
      { icon: Sprout, title: 'Grassroots Development', text: 'Development driven from wards and local communities upward.' },
    ] as { icon: LucideIcon; title: string; text: string }[],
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
