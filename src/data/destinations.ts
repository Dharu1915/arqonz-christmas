/**
 * Destination content and links. One source for both the 3D world and the UI.
 * Every URL was taken from the navigation of https://www.arqonz.com.
 */
export type DestinationId = 'designiq' | 'procurement' | 'aqiq' | 'vastuiq' | 'skillpro' | 'marketplace' | 'agentic' | 'land'

export interface ShowcaseStep {
  label: string
  text: string
  link?: { label: string; href: string }
}

export interface Destination {
  id: DestinationId
  place: string // name on the map
  title: string // feature title
  short: string // map card description
  headline?: string
  copy: string
  steps: ShowcaseStep[]
  note?: string // honesty note for simulated content
  link?: { label: string; href: string; note?: string }
  /** Shown as COMING SOON and never linked: these are not launched products. */
  upcoming?: boolean
  /** What is inside this place's gift. */
  gift: { name: string; line: string }
  santa: string // what he says on arrival
  accent: string
}

const site = (path: string) => `https://www.arqonz.com/${path}/`

/** The six main destinations. Progress counts only these. */
export const DESTINATIONS: Destination[] = [
  {
    id: 'designiq',
    place: 'Architectural Design Studio',
    title: 'DesignIQ',
    short: 'A glass studio where a blueprint becomes a building.',
    headline: 'Great creations begin with great ideas.',
    copy: 'Turn concepts into build-ready designs with AI-powered planning, visualization, material selection and design intelligence.',
    steps: [
      { label: '2D plan', text: 'An idea, drawn to scale.' },
      { label: '3D building', text: 'Walls rise straight from the drawing.' },
      { label: 'Completed space', text: 'Materials, light and furniture bring it to life.' },
    ],
    link: { label: 'Explore DesignIQ', href: site('designiq') },
    gift: { name: 'A drafting star', line: 'May your boldest idea leave the paper.' },
    santa: 'Here is a blueprint. Watch it grow!',
    accent: '#00b9ae',
  },
  {
    id: 'procurement',
    place: 'Procurement Station',
    title: 'e-Negotiation',
    short: 'A market hall of tiles, steel, lighting and suppliers.',
    headline: 'The right materials. The right suppliers. Smarter connections.',
    copy: 'Connect procurement with the right suppliers, negotiate smarter and streamline purchasing.',
    steps: [
      { label: 'Product discovery', text: 'Find the materials your project needs.' },
      { label: 'Supplier connection', text: 'Reach the suppliers who stock them.' },
      { label: 'Quotation', text: 'Bring their quotations side by side.' },
      { label: 'e-Negotiation', text: 'Agree terms that work for both sides.' },
    ],
    note: 'Illustrative products and quotations.',
    link: { label: 'Open e-Negotiation', href: site('dashboard/rfqs'), note: 'You may need to sign in to Arqonz.' },
    gift: { name: 'A golden handshake', line: 'May every deal feel fair on both sides.' },
    santa: 'Let us see what is in the golden box!',
    accent: '#d9b77a',
  },
  {
    id: 'aqiq',
    place: 'AQIQ Intelligence Lab',
    title: 'AQIQ',
    short: 'A crystal-lit lab that answers construction questions.',
    copy: 'Explore intelligent assistance for construction-related queries.',
    steps: [
      { label: 'Ask', text: 'Type a question in plain language.' },
      { label: 'Think', text: 'The crystal gathers what is relevant.' },
      { label: 'Answer', text: 'The reply arrives clear and structured.' },
    ],
    note: 'Simulated demo with a sample reply. It is not connected to AQIQ.',
    link: { label: 'Try AQIQ', href: site('aqiq') },
    gift: { name: 'A spark of crystal', line: 'May the right answer find you quickly.' },
    santa: 'Ask the crystal anything!',
    accent: '#37e0d4',
  },
  {
    id: 'vastuiq',
    place: 'VastuIQ Observatory',
    title: 'VastuIQ',
    short: 'A hilltop observatory that maps a home into 16 zones.',
    copy: 'Explore your space through AI-guided Vastu insights.',
    steps: [
      { label: 'Floor plan', text: 'Start with the plan of your space.' },
      { label: '16 Vastu zones', text: 'Sixteen directions light up around it.' },
      { label: 'AI-guided insights', text: 'VastuIQ guides you zone by zone.' },
    ],
    note: 'Illustration only. No Vastu reading is calculated here.',
    link: { label: 'Explore VastuIQ', href: site('vastuiq') },
    gift: { name: 'A lantern for your doorway', line: 'May your home be full of light.' },
    santa: 'Every home has sixteen directions.',
    accent: '#8fd6a8',
  },
  {
    id: 'skillpro',
    place: 'SkillPro Talent Village',
    title: 'SkillPro',
    short: 'A cosy village for learning, jobs and talent.',
    copy: 'Learn, upskill, discover opportunities and connect with construction talent.',
    steps: [
      { label: 'Badges', text: 'Skills earned, one badge at a time.' },
      { label: 'Profiles', text: 'Each badge becomes a professional profile.' },
      { label: 'Connections', text: 'Learners, professionals and employers meet.' },
    ],
    note: 'Illustrative roles, not real profiles.',
    link: { label: 'Explore SkillPro', href: site('courses') },
    gift: { name: 'A badge of courage', line: 'May your skills open every door.' },
    santa: 'So many talented people in one village!',
    accent: '#ffb466',
  },
  {
    id: 'marketplace',
    place: 'Marketplace City',
    title: 'One connected ecosystem',
    short: 'A miniature city. Tap its buildings to look around.',
    copy: 'Discover products, professionals, projects and opportunities across the construction industry.',
    steps: [
      { label: 'Products', text: 'Showrooms and material marketplaces.', link: { label: 'Browse products', href: site('products') } },
      { label: 'Professionals', text: 'Architect studios and professional workspaces.', link: { label: 'Meet professionals', href: site('experts-and-suppliers') } },
      { label: 'Projects', text: 'Construction projects taking shape.' },
      { label: 'Properties', text: 'Homes, plots and property developments.', link: { label: 'View properties', href: site('properties') } },
      { label: 'Services', text: 'Suppliers and services for every stage.', link: { label: 'Find services', href: site('services') } },
    ],
    link: { label: 'Explore Arqonz', href: 'https://www.arqonz.com/' },
    gift: { name: 'A key to the city', line: 'May you always find your people.' },
    santa: 'A whole city, all connected!',
    accent: '#00b9ae',
  },
]

/** Previews that arrive once all six destinations have been visited. */
export const UPCOMING: Destination[] = [
  {
    id: 'agentic',
    place: 'Agentic AI Automation',
    title: 'Agentic AI Automation',
    short: 'A preview of conversations that carry themselves forward.',
    copy: 'A glimpse of what Arqonz is working on: AI that helps construction businesses keep every conversation moving.',
    steps: [
      { label: 'Voice', text: 'AI voice conversations.' },
      { label: 'WhatsApp', text: 'WhatsApp automation.' },
      { label: 'Email', text: 'Email communication.' },
      { label: 'Leads', text: 'Lead engagement.' },
      { label: 'Follow-ups', text: 'Automated follow-ups.' },
    ],
    note: 'Simulated preview. This is not available yet.',
    upcoming: true,
    gift: { name: 'A silver bell', line: 'May every call find its answer.' },
    santa: 'Shh! This one is still being wrapped.',
    accent: '#5ff0e4',
  },
  {
    id: 'land',
    place: 'Land Intelligence',
    title: 'Land Intelligence',
    short: 'A preview of land, mapped in light.',
    copy: 'A glimpse of what Arqonz is working on: a clearer way to see land, plots and opportunity.',
    steps: [
      { label: 'Plots', text: 'Land plots.' },
      { label: 'Site maps', text: 'Site maps, layer by layer.' },
      { label: 'Outlines', text: 'Property outlines.' },
      { label: 'Spatial data', text: 'Spatial data visualization.' },
      { label: 'Opportunities', text: 'Land opportunity indicators.' },
    ],
    note: 'Simulated preview with invented terrain. This is not available yet.',
    upcoming: true,
    gift: { name: 'A golden compass', line: 'May you always find solid ground.' },
    santa: 'A little peek at next season!',
    accent: '#d9b77a',
  },
]
export const ALL_DESTINATIONS = [...DESTINATIONS, ...UPCOMING]

export const destinationById = (id: DestinationId) => ALL_DESTINATIONS.find((d) => d.id === id)!
