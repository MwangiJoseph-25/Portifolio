/* ==========================================================================
   config.js — everything personal about the site lives here.
   Edit this file to change names, links, page content and integrations.

   Anything written like "[edit: ...]" is a placeholder. It shows on the site
   with a dashed outline so you can spot what still needs filling in.
   ========================================================================== */

const CONFIG = {
  /* ---------- who you are ---------- */
  name: "joseph",
  fullName: "Joseph Mwangi Njuguna",
  location: "Nairobi, Kenya",
  role: "data analyst who builds things with data",
  tagline: "A little place on the internet where I share what I build, what I think about, and the things I discover.",

  // Shown big on the homepage. Keep it short and in your own voice.
  intro:
    "Hi, I'm Joseph. I clean, check and analyse data, then turn it into dashboards, reports and small tools people can actually use. This is my corner of the internet. Make yourself at home.",

  // A short line about what you build (homepage).
  whatIBuild: [
    "Power BI dashboards",
    "SQL analyses",
    "Python data cleaning pipelines",
    "small ML experiments",
  ],

  welcomeMessage: "★ welcome, traveller! ★ you found my little corner of the internet ★ take your shoes off, look around, sign the guestbook ★",

  // Avatar: use a photo (e.g. "assets/images/me.jpg") or keep the illustration.
  avatar: "assets/images/avatar.svg",
  avatarAlt: "Illustrated avatar: a smiling retro computer",

  // Availability badge. status: "open" | "busy" | "away"
  availability: {
    status: "open",
    text: "open to data analyst roles & collabs",
  },

  /* ---------- links ---------- */
  links: {
    github: "https://github.com/MwangiJoseph-25",
    devto: "https://dev.to/joseph_mwangi_3ae1f57a132",
    linkedin: "https://www.linkedin.com/in/joseph-mwangi-845721283/",
    email: "jmwangi2288@gmail.com",
  },

  /* ---------- integrations ---------- */
  github: {
    username: "MwangiJoseph-25",
    cacheMinutes: 60,
    // Repos that never show up anywhere on the site.
    hideRepos: ["MwangiJoseph-25"],
  },

  devto: {
    username: "joseph_mwangi_3ae1f57a132",
    cacheMinutes: 60, // new articles appear after the cache expires
    homepageCount: 3,
  },

  // Supabase powers the guestbook and the visitors' notebook.
  // Only ever put the PUBLIC values here (project URL + anon / publishable key).
  // NEVER put the service_role / secret key in this file — it is public.
  supabase: {
    url: "", // e.g. "https://abcdefgh.supabase.co"
    anonKey: "", // e.g. "sb_publishable_..." or the legacy "eyJ..." anon key
  },

  // Optional contact form. Paste a Formspree (or similar) endpoint, or leave
  // empty to show a simple "write me an email" button instead.
  contactFormEndpoint: "",

  /* ---------- homepage bits ---------- */
  currentInterests: [
    "health data & HIV programme analytics",
    "SQL window functions",
    "data quality checks",
    "Power BI storytelling",
    "image classification",
    "technical writing",
  ],

  // Shown by the random thought generator. Replace with your own!
  randomThoughts: [
    "Check the data before you trust the chart.",
    "A clean dataset is a quiet kind of joy.",
    "Every null value has a story.",
    "The best dashboard is the one someone actually opens.",
    "Writing it down is how I find out what I understood.",
    "[edit: add your own random thoughts in js/config.js]",
  ],

  /* ---------- about page ---------- */
  about: {
    photo: "assets/images/avatar.svg",
    photoCaption: "[edit: a caption for your photo]",
    // Your path so far, oldest first. Taken from your CV.
    journey: [
      {
        when: "2022",
        title: "BSc Industrial Chemistry",
        place: "Dedan Kimathi University of Technology",
        text: "Studied industrial chemistry, which is where careful measurement and lab records became a habit.",
      },
      {
        when: "2024 – 2025",
        title: "Research Intern",
        place: "KEMRI",
        text: "Collected and analysed experimental data from antimicrobial assays, kept GLP-compliant records, and contributed to scientific reports and a co-authored paper in the Tropical Journal of Natural Product Research.",
      },
      {
        when: "2026 – now",
        title: "Data Analytics & AI Trainee",
        place: "LuxDev Academy",
        text: "Cleaning, transforming and analysing practice datasets in Excel, SQL and Python, and building Power BI dashboards.",
      },
      {
        when: "2026",
        title: "Data Analyst Intern",
        place: "Palladium",
        text: "Cleaned, validated and analysed HIV programme data from KHIS, the National Data Warehouse and facility EMRs, including 24M+ EMR visit records in Python and data from nearly 2,500 facilities.",
      },
    ],
    enjoyBuilding:
      "Dashboards that turn raw tables into KPIs someone can read quickly, analyses that answer one clear question, and small tools (Flask, Streamlit) that make data easier to use.",
    approach:
      "I check data quality before drawing conclusions: accuracy, completeness and consistency first, then analysis, then a write-up the team can act on.",
    motivation: "[edit: what keeps you going? why data?]",
    learning: ["Advanced SQL", "Python for analysis", "Power BI", "Deep learning basics (TensorFlow/Keras)"],
    interests: ["[edit: hobbies, music, sport, books...]"],
    funFacts: [
      "I went from titrations to data tables: industrial chemistry first, data analysis after.",
      "[edit: add a fun fact]",
      "[edit: add another fun fact]",
    ],
    toolbox: ["Excel", "Power BI", "SQL (PostgreSQL)", "Python", "Pandas", "NumPy", "Matplotlib", "Apache Superset", "Git & GitHub", "Flask", "Streamlit"],
  },

  /* ---------- now page ---------- */
  now: {
    updated: "2026-11-28",
    building: ["[edit: what are you building right now?]"],
    learning: ["[edit: what are you learning?]"],
    exploring: ["[edit: technologies you're exploring]"],
    reading: ["[edit: books or articles you're reading]"],
    interests: ["[edit: current interests]"],
    goals: ["[edit: personal goals for this season]"],
  },

  /* ---------- site ---------- */
  // Full public URL of the site, used in README / metadata docs only.
  siteUrl: "https://mwangijoseph-25.github.io/little-corner/",
  nav: [
    { href: "index.html", label: "home", page: "home" },
    { href: "about.html", label: "about", page: "about" },
    { href: "projects.html", label: "projects", page: "projects" },
    { href: "writing.html", label: "writing", page: "writing" },
    { href: "notebook.html", label: "notebook", page: "notebook" },
    { href: "guestbook.html", label: "guestbook", page: "guestbook" },
    { href: "now.html", label: "now", page: "now" },
    { href: "contact.html", label: "contact", page: "contact" },
  ],
};

export default CONFIG;
