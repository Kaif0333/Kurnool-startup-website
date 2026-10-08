export type Person = {
  name: string;
  handle: string;
  role: string;
  avatar: string;
  bio: string;
};

export type PublicEvent = {
  id?: string;
  slug: string;
  title: string;
  dateLabel: string;
  day: string;
  month: string;
  year: string;
  time: string;
  venue: string;
  location: string;
  capacity: number;
  // Registration totals are intentionally absent for live public records: attendee lists are private.
  registered: number | null;
  cover: string;
  gallery: readonly string[];
  summary: string;
  description: string;
  tags: readonly string[];
  hosts: readonly Person[];
};

export type PublicStartup = {
  slug: string;
  name: string;
  stage: string;
  category: string;
  cover: string;
  gallery: readonly string[];
  pitch: string;
  description: string;
  team: readonly Person[];
  groups: readonly string[];
};

export type PublicGroup = {
  slug: string;
  name: string;
  policy: string;
  cover: string;
  gallery: readonly string[];
  summary: string;
  description: string;
  members: readonly Person[];
  organizers: readonly Person[];
  affiliatedStartups: readonly string[];
};

export const people: Person[] = [
  { name: "Ananya Reddy", handle: "ananya-reddy", role: "Founder · Vennly", avatar: "/media/demo/avatar-ananya.jpg", bio: "Building calmer systems for the small businesses that hold a city together." },
  { name: "Rahul Verma", handle: "rahul-verma", role: "Product builder", avatar: "/media/demo/avatar-rahul.jpg", bio: "Working at the intersection of public spaces, software, and habit." },
  { name: "Nandini M", handle: "nandini-m", role: "Community host", avatar: "/media/demo/avatar-nandini.jpg", bio: "Designing rooms where people can ask sharper questions." },
  { name: "Vikram S", handle: "vikram-s", role: "Angel investor", avatar: "/media/demo/avatar-vikram.jpg", bio: "Early conviction, practical capital, and no theatre." },
];

export const demoEvents: readonly PublicEvent[] = [
  {
    slug: "kurnool-founder-circle",
    title: "Kurnool Founder Circle",
    dateLabel: "Thursday, 18 September",
    day: "18",
    month: "SEP",
    year: "2026",
    time: "6:30 PM – 8:30 PM",
    venue: "The Founders’ Table",
    location: "Kurnool, Andhra Pradesh",
    capacity: 40,
    registered: 28,
    cover: "/media/demo/event-circle.jpg",
    gallery: ["/media/demo/event-circle.jpg", "/media/demo/event-workshop.jpg", "/media/demo/event-talk.jpg"],
    summary: "A small, candid evening for people building from Kurnool.",
    description: "Bring the knot you are trying to untie, the experiment you cannot stop thinking about, or simply your curiosity. There is no stage and no pitch-deck parade—just good prompts, a close table, and time to follow the useful thread.",
    tags: ["Founders", "In person", "Conversation"],
    hosts: [people[0], people[2]],
  },
  {
    slug: "investor-office-hours",
    title: "Investor Office Hours",
    dateLabel: "Sunday, 21 September",
    day: "21",
    month: "SEP",
    year: "2026",
    time: "4:00 PM – 6:00 PM",
    venue: "WorkFlo",
    location: "Kurnool, Andhra Pradesh",
    capacity: 24,
    registered: 17,
    cover: "/media/demo/event-talk.jpg",
    gallery: ["/media/demo/event-talk.jpg", "/media/demo/event-workshop.jpg"],
    summary: "Direct feedback for founders still early enough to change the work.",
    description: "Bring a difficult decision, a messy draft, or a question that deserves more than a quick reply. Small slots, unvarnished feedback, and a little room between conversations.",
    tags: ["Founder support", "Office hours"],
    hosts: [people[3], people[0]],
  },
  {
    slug: "women-building-kurnool",
    title: "Women Building in Kurnool",
    dateLabel: "Sunday, 28 September",
    day: "28",
    month: "SEP",
    year: "2026",
    time: "5:30 PM – 7:30 PM",
    venue: "The Founders’ Table",
    location: "Kurnool, Andhra Pradesh",
    capacity: 36,
    registered: 19,
    cover: "/media/demo/event-workshop.jpg",
    gallery: ["/media/demo/event-workshop.jpg", "/media/demo/event-circle.jpg"],
    summary: "A gathering for women making their own next chapter in Kurnool.",
    description: "A focused meetup for women founders, builders, operators, and future founders. Expect generous introductions, shared context, and a room that is easier to enter than to explain.",
    tags: ["Community", "In person"],
    hosts: [people[2], people[0]],
  },
] as const;

export const demoStartups: readonly PublicStartup[] = [
  {
    slug: "vennly",
    name: "Vennly",
    stage: "Pre-seed",
    category: "Local commerce",
    cover: "/media/demo/startup-team.jpg",
    gallery: ["/media/demo/startup-team.jpg", "/media/demo/group-coffee.jpg"],
    pitch: "Making local commerce feel less like a compromise.",
    description: "Vennly helps independent local businesses hold on to the customers they already earned—through smaller, better digital moments that do not ask them to become a technology company.",
    team: [people[0], people[1]],
    groups: ["Kurnool Product Builders", "Founder Circle"],
  },
  {
    slug: "margins",
    name: "Margins",
    stage: "Idea",
    category: "Field operations",
    cover: "/media/demo/group-coffee.jpg",
    gallery: ["/media/demo/group-coffee.jpg", "/media/demo/startup-team.jpg"],
    pitch: "Quiet systems for the teams that keep a city moving.",
    description: "Margins is mapping the invisible operational work behind local services, beginning with the teams that coordinate people, stock, and uncertainty every day.",
    team: [people[1], people[3]],
    groups: ["Kurnool Product Builders"],
  },
] as const;

export const demoGroups: readonly PublicGroup[] = [
  {
    slug: "kurnool-product-builders",
    name: "Kurnool Product Builders",
    policy: "Open to join",
    cover: "/media/demo/group-builders.jpg",
    gallery: ["/media/demo/group-builders.jpg", "/media/demo/event-workshop.jpg", "/media/demo/group-coffee.jpg"],
    summary: "For people who make digital products and want more rigorous local company.",
    description: "A working group for product thinkers, designers, engineers, and founders who would rather show the messy work than perform certainty. Monthly show-and-tells, small critiques, and generous introductions.",
    members: [people[1], people[0], people[2], people[3]],
    organizers: [people[1], people[2]],
    affiliatedStartups: ["Vennly", "Margins"],
  },
  {
    slug: "founder-circle",
    name: "Founder Circle",
    policy: "Approval required",
    cover: "/media/demo/group-coffee.jpg",
    gallery: ["/media/demo/group-coffee.jpg", "/media/demo/event-circle.jpg"],
    summary: "A smaller room for founders in the middle of the work, not the announcement.",
    description: "A peer space for founders who value candour over polish. Each session begins with what is actually difficult and ends with introductions people can use.",
    members: [people[0], people[2], people[3]],
    organizers: [people[0], people[2]],
    affiliatedStartups: ["Vennly"],
  },
] as const;
