import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./styles.css";
import projectRegistry from "../content/projects.json";
import researchRegistry from "../content/research.json";
import { StudioProvider } from "./studio/StudioContext";
import "./studio/studio.css";
import "./premium.css";
import "./studio/preview.css";
import "./studio/guide.css";
import { Desk } from "./parledger/Desk";
import { initial, compact } from "./parledger/ledger";
const Statistics = lazy(() => import("./studio/Statistics"));

gsap.registerPlugin(ScrollTrigger);

type Metric = { value: string; label: string; note?: string };
type Project = {
  slug: string;
  index: string;
  title: string;
  shortTitle: string;
  discipline: string;
  year: string;
  variant:
    | "parledger"
    | "consumer"
    | "brvm"
    | "bank"
    | "airline"
    | "sba"
    | "supply"
    | "pricing"
    | "fpa"
    | "amazon"
    | "kova";
  image?: string;
  evidence?: string;
  alt?: string;
  question: string;
  summary: string;
  metrics: Metric[];
  sources: string[];
  methodology: string[];
  findings: string[];
  limitations: string[];
  technologies: string;
  repo?: string;
  live?: string;
  status?: string;
};
type RegistryResource = { label: string; href: string; type: string };
type RegistryImage = { src: string; alt: string; caption: string };
type ProjectDetail = {
  slug: string;
  repository: string;
  sourceRef: string;
  categories: string[];
  keywords: string[];
  context: string[];
  data: string[];
  architecture: string[];
  methodology: string[];
  results: string[];
  validation: string[];
  implications: string[];
  limitations: string[];
  gallery: RegistryImage[];
  resources: RegistryResource[];
};
type ResearchEntry = {
  slug: string;
  title: string;
  subtitle?: string;
  abstract: string;
  authors: string[];
  releaseDate: string;
  version: string;
  discipline: string;
  keywords: string[];
  status: string;
  methodology: string;
  findings: string;
  limitations: string;
  relatedProject: string;
  repository: string;
  dataset?: string;
  citation?: string;
  sample?: string[][];
  results?: string[][];
  contributions?: string[];
  researchLimitations?: string[];
  figures?: { src: string; alt: string; caption: string }[];
  documents: { label: string; format: string; path: string }[];
};
const projectDetails = new Map(
  (projectRegistry as ProjectDetail[]).map((project) => [
    project.slug,
    project,
  ]),
);

const projects: Project[] = [
  {
    slug: "consumer-financial-stress",
    index: "01",
    title: "U.S. Consumer Financial Stress Monitor",
    shortTitle: "Consumer Stress",
    discipline: "Macroeconomic intelligence · Credit strategy",
    year: "2026",
    variant: "consumer",
    image: "./assets/consumer-stress-mall.jpg",
    evidence: "./assets/consumer-stress-dashboard.png",
    alt: "Shoppers moving through a modern multi-level retail center",
    question:
      "Is household demand still supported by income and employment—or is credit growth beginning to outrun the consumer’s capacity to absorb it?",
    summary:
      "A transparent quarterly regime monitor connecting consumer-loan delinquency, unemployment, real income, retail sales and consumer credit.",
    metrics: [
      { value: "107", label: "common quarters" },
      { value: "5", label: "public indicators" },
      {
        value: "54.1",
        label: "latest stress score",
        note: "Guarded · 2026 Q3",
      },
    ],
    sources: [
      "Federal Reserve Economic Data (FRED)",
      "Federal Reserve Board",
      "BLS, BEA and U.S. Census Bureau",
    ],
    methodology: [
      "Monthly-to-quarterly alignment",
      "Year-over-year income, sales and credit transforms",
      "Rolling 40-quarter standardization",
      "Transparent weighted regime score",
    ],
    findings: [
      "The latest common quarter scores 54.1 out of 100, at the upper edge of the Guarded regime.",
      "Consumer-loan delinquency was 2.62% and unemployment was 4.2%.",
      "Real disposable personal income grew 1.0% year over year in the aligned quarter.",
    ],
    limitations: [
      "Public releases arrive with different lags and may be revised.",
      "National aggregates can conceal household and regional differences.",
      "The score is descriptive—not a recession or default forecast.",
    ],
    technologies:
      "Python · FRED · Time-series analytics · JavaScript · Data visualization",
    repo: "https://github.com/donovankore/consumer-financial-stress-monitor",
  },
  {
    slug: "parledger",
    index: "02",
    title: "ParLedger",
    shortTitle: "ParLedger",
    discipline: "Loan operations · Position reconciliation",
    year: "2026 · Synthetic",
    variant: "parledger",
    image: "./assets/parledger.webp",
    alt: "An amber layer slips out of alignment between stacked sheets of green glass",
    question: "Both books agree. Can you sign off?",
    summary: "Rebuild settled loan positions, trace offsetting breaks and hand off a late trade.",
    metrics: [
      { value: compact(initial.gross), label: "gross principal gap" },
      { value: String(initial.open), label: "initial breaks" },
      { value: String(initial.late.length), label: "overdue trade" },
    ],
    sources: ["Synthetic loan records"],
    methodology: ["Three-way reconciliation"],
    findings: projectDetails.get("parledger")!.results,
    limitations: projectDetails.get("parledger")!.limitations,
    technologies: "TypeScript · React · Node.js tests · CSV",
    repo: "https://github.com/donovankore/donovankore.github.io/tree/main/src/parledger",
    status: "Synthetic training case",
  },
  {
    slug: "brvm-market-intelligence",
    index: "03",
    title: "BRVM Market Intelligence",
    shortTitle: "BRVM",
    discipline: "Investment research · Market analytics",
    year: "2026",
    variant: "brvm",
    image: "./assets/abidjan.jpg",
    evidence: "./assets/brvm-dashboard.jpg",
    alt: "Plateau district and Ébrié Lagoon in Abidjan, Côte d’Ivoire",
    question:
      "Which BRVM-listed companies deserve deeper research when valuation, income, trading depth and price risk are considered together?",
    summary:
      "An auditable four-factor research screen built from official West African regional exchange bulletins—and tested against what happened next.",
    metrics: [
      { value: "58", label: "official bulletins" },
      { value: "43", label: "historical ranking dates" },
      {
        value: "−1.63pp",
        label: "top-vs-bottom spread",
        note: "subsequent 3-month price return",
      },
    ],
    sources: [
      "BRVM Bulletins Officiels de la Cote",
      "Official BRVM capitalization table",
    ],
    methodology: [
      "PDF-to-table acquisition pipeline",
      "Issuer-month SQL analytical mart",
      "Valuation, income, liquidity and resilience factors",
      "Forward quartile comparison",
    ],
    findings: [
      "36 comparable equities were screened from 48 listed companies.",
      "The top quartile returned 6.01% on average versus 7.64% for the bottom quartile.",
      "The negative result rejects the score as a stand-alone short-term trading rule.",
    ],
    limitations: [
      "Price returns exclude reinvested dividends.",
      "Month-end observations miss within-month liquidity events.",
      "Illiquid securities may have stale reference prices.",
    ],
    technologies: "Python · DuckDB SQL · Financial analytics · Data validation",
    repo: "https://github.com/donovankore/brvm-market-intelligence",
    live: "https://donovankore.github.io/brvm-market-intelligence/",
  },
  {
    slug: "bank-financial-health",
    index: "04",
    title: "Bank Financial Health Intelligence",
    shortTitle: "Bank Health",
    discipline: "Risk analytics · Machine learning",
    year: "2026",
    variant: "bank",
    image: "./assets/architecture.jpg",
    evidence: "./assets/bank-dashboard.png",
    alt: "Modern institutional architecture viewed from below",
    question:
      "Which U.S. banks deserve closer analyst review—and which financial indicators explain that priority?",
    summary:
      "An explainable, time-validated early-warning system that turns public regulatory filings into an analyst review queue.",
    metrics: [
      { value: "167,128", label: "raw quarterly records" },
      { value: "0.735", label: "out-of-time ROC–AUC" },
      { value: "3.5×", label: "top-decile lift" },
    ],
    sources: ["FDIC BankFind API", "Federal Funds Rate — FRED"],
    methodology: [
      "DuckDB SQL ratio layer",
      "Asset-size peer benchmarking",
      "Forward ROA-deterioration target",
      "Out-of-time holdout: Q1 2025–Q1 2026",
    ],
    findings: [
      "The highest-risk decile reached 20.9% precision against a 6.0% base event rate.",
      "Current ROA, ROA movement and peer-relative efficiency were leading ranking signals.",
      "Scores prioritize review; they are not calibrated bank-failure probabilities.",
    ],
    limitations: [
      "Quarterly filings miss developments between reporting dates.",
      "The target is a project-specific profitability definition.",
      "Alerts require filing review and business context.",
    ],
    technologies: "Python · DuckDB SQL · Gradient boosting · Risk analytics",
    repo: "https://github.com/donovankore/bank-financial-health-intelligence",
    live: "https://donovankore.github.io/bank-financial-health-intelligence/",
  },
  {
    slug: "airline-strategic-finance",
    index: "05",
    title: "Airline Strategic Finance & Operations Intelligence",
    shortTitle: "Airline Strategy",
    discipline: "Strategic finance · Operations",
    year: "2026",
    variant: "airline",
    image: "./assets/aviation.jpg",
    evidence: "./assets/airline-2025-performance.png",
    alt: "Commercial aircraft taxiing on an airport runway",
    question:
      "Which major U.S. carriers show the strongest financial resilience, and how exposed are their margins to fuel-cost or passenger-demand changes?",
    summary:
      "An independent comparison of American, Delta, Southwest and United combining SEC financial statements with DOT operating data from 2019 through 2025.",
    metrics: [
      { value: "28", label: "carrier-year records" },
      { value: "336", label: "carrier-month records" },
      {
        value: "9.2%",
        label: "leading 2025 margin",
        note: "Delta operating margin",
      },
    ],
    sources: [
      "SEC Company Facts API",
      "DOT/BTS T-100 carrier summaries",
      "DOT/BTS average-fare data",
    ],
    methodology: [
      "Regulatory fact normalization",
      "Financial and capacity-ratio construction",
      "2019 recovery comparison",
      "Fuel-cost sensitivity analysis",
    ],
    findings: [
      "Delta led 2025 operating profitability at 9.2%.",
      "United led operating cash generation at 14.3%.",
      "A 15% fuel-cost sensitivity moves American and Southwest into operating losses before hedging or management action.",
    ],
    limitations: [
      "Public data cannot establish route-level profitability.",
      "DOT fare analysis stops at 2024 after a source-coverage break.",
      "Sensitivity cases are not company guidance.",
    ],
    technologies: "Python · SQLite · SQL · Excel · Strategic finance",
    repo: "https://github.com/donovankore/airline-strategic-finance-intelligence",
  },
  {
    slug: "sba-lending-strategy",
    index: "06",
    title: "SBA 7(a) Lending Market Strategy",
    shortTitle: "SBA 7(a)",
    discipline: "Market strategy · Portfolio analytics",
    year: "2026",
    variant: "sba",
    image: "./assets/small-business.jpg",
    evidence: "./assets/sba-dashboard.png",
    alt: "Small-business payment transaction at a counter",
    question:
      "Which state–industry segments should an SBA lender investigate first while balancing momentum, depth, historical outcomes and competition?",
    summary:
      "A decision-first market screen using official SBA data, explicit eligibility rules, and a controlled 90-day pilot frame.",
    metrics: [
      { value: "$84.24B", label: "recent approvals" },
      { value: "178,461", label: "loans screened" },
      { value: "73.4%", label: "weighted guarantee" },
    ],
    sources: ["SBA 7(a) & 504 FOIA dataset", "Official SBA data dictionary"],
    methodology: [
      "Recent-market and seasoned-outcome layers",
      "Minimum sample-size controls",
      "Four-dimension percentile scoring",
      "Scenario-based pilot sizing",
    ],
    findings: [
      "The evidence supports a controlled pilot—not a national rollout.",
      "California Other Services, Florida Health Care and California Manufacturing led the diligence list.",
      "A 1% share scenario implies $16.4M of gross originations—not revenue or profit.",
    ],
    limitations: [
      "Approvals do not measure unmet demand or application approval rates.",
      "Historical loss ratios are observed cohort outcomes, not forecasts.",
      "Public files omit borrower credit quality, pricing and profitability.",
    ],
    technologies:
      "Python · SQL · React · Portfolio segmentation · Scenario analysis",
    repo: "https://github.com/donovankore/SBA-7a-Lending-Market-Strategy",
    live: "https://donovankore.github.io/SBA-7a-Lending-Market-Strategy/",
  },
  {
    slug: "supply-chain-control-tower",
    index: "07",
    title: "Supply Chain Profitability Control Tower",
    shortTitle: "Supply Chain",
    discipline: "Operations · Profitability analytics",
    year: "2026",
    variant: "supply",
    image: "./assets/logistics.jpg",
    evidence: "./assets/supply-dashboard.png",
    alt: "Freight containers and cranes at a logistics terminal",
    question:
      "Where is supply-chain performance eroding contribution margin, and which actions should leadership fund first?",
    summary:
      "A reproducible control tower connecting supplier reliability, inventory availability, delivery performance and contribution margin.",
    metrics: [
      { value: "35,958", label: "validated order lines" },
      { value: "92.9%", label: "on-time delivery" },
      { value: "$109K", label: "modeled opportunity" },
    ],
    sources: [
      "Deterministic synthetic generator",
      "Documented KPI and scenario definitions",
    ],
    methodology: [
      "Controlled data-quality defects",
      "Python feature engineering",
      "SQL business questions",
      "Interactive recovery scenario",
    ],
    findings: [
      "Late-freight inefficiency and modeled stockout exposure drive the estimate.",
      "The proposed response is a 60-day supplier recovery sprint plus revised reorder points.",
      "The opportunity is illustrative—not realized savings.",
    ],
    limitations: [
      "The data is synthetic and deterministic.",
      "Assumptions require production calibration.",
      "A production system would integrate ERP, WMS, TMS and finance data.",
    ],
    technologies: "Python · SQL · TypeScript · React · Automated testing",
    repo: "https://github.com/donovankore/Supply-Chain-Profitability-Control-Tower",
    live: "https://donovankore.github.io/Supply-Chain-Profitability-Control-Tower/",
  },
  {
    slug: "pricing-margin-intelligence",
    index: "08",
    title: "Pricing & Margin Intelligence",
    shortTitle: "Pricing & Margin",
    discipline: "Commercial strategy · Revenue analytics",
    year: "2026 · Synthetic",
    variant: "pricing",
    image: "./assets/pricing-operations.jpg",
    evidence: "./assets/pricing-dashboard.png",
    alt: "Green barcode scanner in a controlled commercial operations setting",
    question:
      "Where is commercial discounting eroding contribution margin, and which accounts or product families should Finance and Revenue Operations review first?",
    summary:
      "An auditable pricing-control system connecting realized discount, product cost, freight, customer profitability and a controlled recovery scenario.",
    metrics: [
      { value: "48,000", label: "validated order lines" },
      { value: "34.4%", label: "contribution margin" },
      {
        value: "$1.38M",
        label: "modeled recovery",
        note: "synthetic scenario",
      },
    ],
    sources: [
      "Deterministic synthetic order-line generator",
      "Documented segment guardrails and cost definitions",
    ],
    methodology: [
      "Realized-price and contribution-margin construction",
      "Segment-specific discount guardrails",
      "Price-volume-mix decomposition",
      "Ranked commercial review queue",
    ],
    findings: [
      "40.2% of synthetic revenue sits on lines above the stated discount guardrail.",
      "The Partner channel and Automation category carry the largest modeled recovery opportunity.",
      "The conservative 55% recovery case sizes $1.38M for review—not guaranteed savings.",
    ],
    limitations: [
      "All organizations, prices, costs and transactions are synthetic.",
      "The scenario excludes demand elasticity, churn and competitive response.",
      "The output prioritizes analyst review; it does not automate price changes.",
    ],
    technologies:
      "Python · Commercial analytics · Price-volume-mix · Automated testing",
    repo: "https://github.com/donovankore/pricing-margin-intelligence",
    live: "https://donovankore.com/pricing-margin-intelligence/",
    status: "Synthetic-data case study",
  },
  {
    slug: "fpa-saas-forecast",
    index: "09",
    title: "FP&A SaaS Budget, Forecast & Variance",
    shortTitle: "FP&A SaaS",
    discipline: "FP&A · Driver-based planning",
    year: "2026 · Synthetic",
    variant: "fpa",
    evidence: "./assets/fpa-executive-summary.png",
    question:
      "Which operating drivers explain the gap between budget, actual performance and the six-month outlook?",
    summary:
      "An auditable operating model linking customers, churn, revenue per account, gross margin, headcount and expenses across actual, forecast and scenario views.",
    metrics: [
      { value: "$440K", label: "revenue shortfall" },
      { value: "$760K", label: "EBITDA shortfall" },
      { value: "6 mo.", label: "forecast horizon" },
    ],
    sources: [
      "Synthetic SaaS operating data",
      "Documented budget and forecast assumptions",
    ],
    methodology: [
      "Driver-based revenue bridge",
      "Headcount and expense schedule",
      "Base/downside scenario comparison",
      "Independent Python variance check",
    ],
    findings: [
      "FY2026 revenue is forecast at $10.18M.",
      "YTD EBITDA was $310.8K below plan.",
      "Recommendations focus on retention, hiring timing and gross-margin recovery.",
    ],
    limitations: [
      "All company names and figures are synthetic.",
      "Modeled gaps are not realized company results.",
    ],
    technologies: "Excel · Python · FP&A · Forecasting · Variance analysis",
    repo: "https://github.com/donovankore/fpa-saas-budget-forecast",
    status: "Synthetic-data case study",
  },
  {
    slug: "amazon-sales-analysis",
    index: "10",
    title: "Amazon Sales Analysis",
    shortTitle: "Sales Analysis",
    discipline: "Commercial analytics · Excel",
    year: "Selected work",
    variant: "amazon",
    image: "./assets/logistics.jpg",
    evidence: "./assets/amazon-revenue.png",
    alt: "Freight and fulfillment infrastructure",
    question:
      "What patterns in time, category, region, quantity and discounting explain the supplied sales dataset?",
    summary:
      "An exploratory spreadsheet analysis of more than 50,000 Kaggle sales records. “Amazon” describes the dataset theme; no employment or official affiliation is implied.",
    metrics: [
      { value: "50K+", label: "sales records" },
      { value: "5", label: "analytical lenses" },
      { value: "Excel", label: "primary tool" },
    ],
    sources: [
      "Kaggle sales dataset",
      "Repository workbook and exported charts",
    ],
    methodology: [
      "Data cleaning",
      "Pivot-table analysis",
      "Monthly, category and regional views",
      "Discount and quantity comparison",
    ],
    findings: [
      "Revenue remained relatively stable over time.",
      "Category and regional performance were comparatively balanced.",
      "Higher discounts were associated with lower total revenue in the supplied dataset.",
    ],
    limitations: [
      "Exploratory association does not establish causation.",
      "The project does not imply an Amazon affiliation.",
    ],
    technologies: "Excel · Google Sheets · Pivot tables · Data visualization",
    repo: "https://github.com/donovankore/amazon-sales-analysis",
  },
  {
    slug: "kova-event-platform",
    index: "11",
    title: "KOVA Event Discovery & Ticketing",
    shortTitle: "KOVA",
    discipline: "Product design · Front-end development",
    year: "Active development",
    variant: "kova",
    evidence: "./assets/kova-dashboard.png",
    question:
      "How can event discovery, cultural context and creator publishing become one premium mobile-first experience for Abidjan?",
    summary:
      "An independent product prototype for discovering cultural events and managing multi-ticket publishing experiences across Abidjan and, ultimately, West Africa.",
    metrics: [
      { value: "Mobile", label: "product priority" },
      { value: "2 modes", label: "discovery + creator" },
      { value: "Live", label: "public prototype" },
    ],
    sources: [
      "Public prototype",
      "Open repository and documented product vision",
    ],
    methodology: [
      "Mobile-first interaction design",
      "Immersive event and artist pages",
      "Creator-mode publishing flow",
      "Responsive usability iteration",
    ],
    findings: [
      "The public prototype is the active visual and functional reference.",
      "The product combines discovery, cultural context and transaction flow in one interface.",
    ],
    limitations: [
      "The platform is in active development.",
      "Authentication, production payments and data infrastructure are planned—not claimed as complete.",
    ],
    technologies: "HTML · CSS · JavaScript · Responsive UX · Product design",
    repo: "https://github.com/donovankore/kova-event-discovery-platform",
    live: "https://donovankore.github.io/kova-event-discovery-platform/",
    status: "Active development",
  },
];

const nav = [
  ["Studio", "#/lab"],
  ["Work", "#/work"],
  ["Capabilities", "#/capabilities"],
  ["Research", "#/research"],
  ["About", "#/about"],
  ["Contact", "#/contact"],
];

const capabilityGroups = [
  {
    name: "Financial planning & performance",
    description:
      "Forecast economics, isolate operating drivers and make scenario tradeoffs reviewable.",
    methods: "FP&A · forecasting · variance analysis · unit economics",
    projects: [
      "pricing-margin-intelligence",
      "fpa-saas-forecast",
      "airline-strategic-finance",
      "sba-lending-strategy",
    ],
  },
  {
    name: "Risk & credit intelligence",
    description:
      "Prioritize review through transparent indicators, temporal validation and explicit boundaries.",
    methods:
      "Credit strategy · explainable ML · stress monitoring · validation",
    projects: [
      "bank-financial-health",
      "consumer-financial-stress",
      "sba-lending-strategy",
    ],
  },
  {
    name: "Market & investment research",
    description:
      "Turn fragmented public evidence into traceable screens, signals and research queues.",
    methods:
      "Factor research · macro indicators · ranking systems · backtesting",
    projects: ["brvm-market-intelligence", "consumer-financial-stress"],
  },
  {
    name: "Operations & supply chain",
    description:
      "Connect operational variation to cost, service and resource-allocation decisions.",
    methods:
      "Control towers · profitability · operating drivers · scenario design",
    projects: ["parledger", "supply-chain-control-tower", "airline-strategic-finance"],
  },
  {
    name: "Commercial & product analytics",
    description:
      "Reveal demand patterns and translate them into usable product and commercial decisions.",
    methods:
      "Revenue analysis · segmentation · product UX · executive reporting",
    projects: [
      "pricing-margin-intelligence",
      "amazon-sales-analysis",
      "kova-event-platform",
    ],
  },
];

function projectBriefPath(project: Project) {
  return `./files/case-studies/${project.slug}-executive-brief.pdf`;
}

function studioRouteFor(project: Project) {
  const financeProjects = new Set([
    "parledger",
    "fpa-saas-forecast",
    "airline-strategic-finance",
    "sba-lending-strategy",
    "bank-financial-health",
    "consumer-financial-stress",
    "pricing-margin-intelligence",
  ]);
  return financeProjects.has(project.slug)
    ? { href: "#/lab/finance", label: "Financial Intelligence" }
    : { href: "#/lab/data", label: "Data Intelligence" };
}

function rememberStudioContext(project: Project) {
  const route = studioRouteFor(project);
  sessionStorage.setItem(
    "studio-project-context",
    JSON.stringify({
      title: project.title,
      slug: project.slug,
      summary: project.summary,
      recommendedPath: route.href,
      recommendedLabel: route.label,
    }),
  );
}
function useRoute() {
  const [route, setRoute] = useState(location.hash || "#/");
  useEffect(() => {
    const update = () => {
      setRoute(location.hash || "#/");
      window.scrollTo(0, 0);
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  return route.replace(/^#/, "");
}

type SearchEntry = {
  title: string;
  description: string;
  href: string;
  type: string;
  keywords: string;
};

function GlobalSearch({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const entries = useMemo<SearchEntry[]>(
    () => [
      ...projects.map((project) => {
        const detail = projectDetails.get(project.slug);
        return {
          title: project.title,
          description: project.summary,
          href: `#/work/${project.slug}`,
          type: "Project",
          keywords: [
            project.discipline,
            project.technologies,
            ...(detail?.categories || []),
            ...(detail?.keywords || []),
          ].join(" "),
        };
      }),
      ...capabilityGroups.map((capability) => ({
        title: capability.name,
        description: capability.description,
        href: "#/capabilities",
        type: "Capability",
        keywords: capability.methods,
      })),
      ...(researchRegistry as ResearchEntry[]).map((entry) => ({
        title: entry.title,
        description: entry.abstract,
        href: `#/research/${entry.slug}`,
        type: "Research",
        keywords: [
          entry.discipline,
          entry.status,
          entry.authors.join(" "),
          ...entry.keywords,
        ].join(" "),
      })),
      {
        title: "Decision Intelligence Studio",
        description: "Browser-native data analysis and financial modeling.",
        href: "#/lab",
        type: "Studio",
        keywords: "data finance scenario simulation CSV XLSX parquet",
      },
      {
        title: "Recruiter view",
        description: "A concise profile, proof points and selected work.",
        href: "#/recruiter",
        type: "Profile",
        keywords: "resume experience education skills",
      },
    ],
    [],
  );
  const normalized = query.trim().toLowerCase();
  const queryTerms = normalized.split(/\s+/).filter(Boolean);
  const results = entries
    .filter((entry) => {
      const haystack =
        `${entry.title} ${entry.description} ${entry.keywords}`.toLowerCase();
      return queryTerms.every((term) => haystack.includes(term));
    })
    .slice(0, 8);

  useEffect(() => {
    input.current?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <div
      className="search-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-title"
    >
      <button
        className="search-backdrop"
        type="button"
        onClick={onClose}
        aria-label="Close search"
      />
      <section className="search-panel">
        <div className="search-heading">
          <div>
            <span>Portfolio search</span>
            <h2 id="search-title">Find the relevant evidence.</h2>
          </div>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <label htmlFor="portfolio-search">
          Project, capability or technology
        </label>
        <input
          ref={input}
          id="portfolio-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try financial modeling, SQL or credit risk"
        />
        <div className="search-results" aria-live="polite">
          {results.length ? (
            results.map((entry) => (
              <a
                key={`${entry.type}-${entry.title}`}
                href={entry.href}
                onClick={onClose}
              >
                <span>{entry.type}</span>
                <strong>{entry.title}</strong>
                <p>{entry.description}</p>
              </a>
            ))
          ) : (
            <p className="search-empty">No matching project or capability.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const closeOverlays = () => {
      setOpen(false);
      setSearchOpen(false);
    };
    addEventListener("hashchange", closeOverlays);
    return () => removeEventListener("hashchange", closeOverlays);
  }, []);
  useEffect(() => {
    const openSearch = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      const target = event.target as HTMLElement | null;
      const editing = target?.matches(
        "input, textarea, select, [contenteditable='true']",
      );
      if (editing) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    addEventListener("keydown", openSearch);
    return () => removeEventListener("keydown", openSearch);
  }, []);
  return (
    <>
      <header className="site-header">
        <a className="site-name" href="#/" onClick={() => setOpen(false)}>
          Donovan Kore
        </a>
        <button
          className="menu-button"
          aria-expanded={open}
          aria-controls="nav"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <nav
          id="nav"
          className={open ? "open" : ""}
          aria-label="Primary navigation"
        >
          {nav.map(([label, href]) => (
            <a key={label} href={href} aria-current={location.hash.split("/")[1] === href.slice(2) ? "page" : undefined} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <button
            className="site-search-button"
            type="button"
            onClick={() => {
              setOpen(false);
              setSearchOpen(true);
            }}
            aria-label="Search portfolio"
          >
            Search <kbd>⌘K</kbd>
          </button>
        </nav>
      </header>
      {searchOpen && <GlobalSearch onClose={() => setSearchOpen(false)} />}
    </>
  );
}

function Hero() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !root.current)
      return;
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: "power4.out" } })
        .from(".hero-name span", {
          yPercent: 14, opacity: 0,
          duration: 0.72,
          stagger: 0.12,
        })
        .from(
          ".hero-cutout",
          { opacity: 0, y: 15, duration: 0.86 },
          0.08,
        )
        .from(
          ".hero-meta > *",
          { opacity: 0, y: 10, duration: 0.65, stagger: 0.08 },
          0.22,
        );
    }, root.current);
    return () => ctx.revert();
  }, []);
  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  return (
    <section className="hero-v2" ref={root} aria-labelledby="hero-title">
      <div className="hero-topline">
        <span>Business analytics · Financial intelligence</span>
        <span>Dallas, TX</span>
      </div>
      <h1 id="hero-title" className="hero-name">
        <span>
          <i>DONOVAN</i>
        </span>
        <span>
          <i>KORE<em>.</em></i>
        </span>
      </h1>
      <div className="hero-portrait-stage">
        <div className="halo" aria-hidden="true"></div>
        <img
          className="hero-cutout"
          src="./assets/donovan-cutout.png"
          alt="Donovan Kore in graduation regalia, isolated against black"
          fetchPriority="high"
        />
      </div>
      <div className="hero-meta">
        <p>
          I build tools for financial decisions. Try them with your own data.
        </p>
        <div className="hero-actions">
          <button type="button" onClick={() => scrollTo("studio")}>
            Explore the Studio
          </button>
          <button type="button" onClick={() => scrollTo("selected-work")}>
            View my work
          </button>
          <button type="button" onClick={() => (location.hash = "#/recruiter")}>
            Recruiter view
          </button>
        </div>
        <span className="scroll-cue">
          Scroll<b></b>
        </span>
      </div>
    </section>
  );
}

function MobileScrollNavigator() {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const available = Math.max(
          0,
          document.documentElement.scrollHeight - innerHeight,
        );
        const nextProgress = available ? Math.min(1, scrollY / available) : 0;
        setProgress(nextProgress);
        const desk = document.getElementById("desk")?.getBoundingClientRect();
        const overDesk = desk && desk.top < innerHeight && desk.bottom > 0;
        setVisible(!overDesk && scrollY > 48 && available > innerHeight * 0.35);
        setAtEnd(
          available > 0 &&
            available - scrollY < Math.min(220, innerHeight * 0.28),
        );
      });
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);

  const move = () => {
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth";
    if (atEnd) {
      scrollTo({ top: 0, behavior });
      return;
    }
    const current = scrollY + innerHeight * 0.28;
    const stops = Array.from(
      document.querySelectorAll<HTMLElement>("main > section, footer"),
    );
    const next = stops.find((stop) => stop.getBoundingClientRect().top + scrollY > current + 24);
    if (next) {
      next.scrollIntoView({ behavior, block: "start" });
      return;
    }
    scrollTo({ top: document.documentElement.scrollHeight, behavior });
  };

  return (
    <button
      className={`mobile-scroll-nav${visible ? " is-visible" : ""}`}
      type="button"
      disabled={!visible} onClick={move}
      aria-label={atEnd ? "Return to the top" : "Go to the next section"}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle className="mobile-scroll-track" cx="24" cy="24" r="21" />
        <circle
          className="mobile-scroll-progress"
          cx="24"
          cy="24"
          r="21"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - progress}
        />
      </svg>
      <span>{atEnd ? "Top" : "Next"}</span>
    </button>
  );
}

function StudioShowcase() {
  return (
    <section
      className="home-studio"
      id="studio"
      aria-labelledby="studio-home-title"
    >
      <header className="studio-home-heading">
        <div>
          <span>Browser-native analytical software</span>
          <h2 id="studio-home-title">
            DECISION
            <br />
            INTELLIGENCE
            <br />
            <i>STUDIO.</i>
          </h2>
        </div>
        <div>
          <p className="studio-home-lead">
            What changes if your assumptions do?
          </p>
          <p>
            Start with a file or try a sample. Explore the numbers and test a financial decision in your browser.
          </p>
          <a className="studio-overview-link" href="#/lab">
            Explore the Studio
          </a>
        </div>
      </header>
      <div
        className="studio-product-canvas"
        aria-label="Actual Decision Intelligence Studio interfaces"
      >
        <a className="studio-shot studio-shot-data" href="#/lab/data">
          <img src="./assets/studio-data-intelligence.png" alt="" loading="lazy" width="1200" height="834" />
          <h3>Data Intelligence</h3>
          <p>Check the quality of Excel, CSV or Parquet files, build charts and export your results.</p>
          <span>Start Data Analysis</span>
        </a>
        <a className="studio-shot studio-shot-finance" href="#/lab/finance">
          <img src="./assets/studio-financial-intelligence.png" alt="" loading="lazy" width="1200" height="834" />
          <h3>Financial Intelligence</h3>
          <p>Model profitability, adjust costs and compare scenarios before committing resources.</p>
          <span>Start Financial Simulation</span>
        </a>
      </div>
      <div className="studio-trust">
        <p>
          <strong>No account.</strong> Open the workspace and begin.
        </p>
        <p>
          <strong>Local processing.</strong> Imported data stays in the active
          browser session.
        </p>
        <p>
          <strong>Free to use.</strong> No subscription or paid backend is
          required.
        </p>
      </div>
    </section>
  );
}

function useHomeMotion(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !root.current)
      return;
    const ctx = gsap.context(() => {
      gsap.from(".studio-home-heading > *", {
        y: 28,
        opacity: 0,
        duration: 0.72,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: ".home-studio", start: "top 72%" },
      });
      gsap.from(".studio-shot", {
        y: 28,
        opacity: 0,
        duration: 0.72,
        stagger: 0.09,
        ease: "power3.out",
        scrollTrigger: { trigger: ".studio-product-canvas", start: "top 78%" },
      });
      const allowParallax = matchMedia("(min-width: 769px)").matches;
      gsap.utils.toArray<HTMLElement>(".project-scene").forEach((scene) => {
        const title = scene.querySelector(".scene-title");
        const image = scene.querySelector(".scene-photo img");
        if (title)
          gsap.from(title, {
            y: 32,
            opacity: 0,
            duration: 0.75,
            ease: "power3.out",
            scrollTrigger: { trigger: scene, start: "top 72%" },
          });
        if (image && allowParallax)
          gsap.fromTo(
            image,
            { scale: 1.055 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: scene,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
      });
    }, root.current);
    return () => ctx.revert();
  }, [root]);
}

function EditorialScene({ project }: { project: Project }) {
  if (project.variant === "parledger") return <ParCover project={project} />;
  if (project.variant === "consumer")
    return (
      <section className="project-scene scene-consumer">
        <a
          className="scene-photo"
          href={`#/work/${project.slug}`}
          aria-label={`Explore ${project.title}`}
        >
          <img src={project.image} alt={project.alt} loading="lazy" />
        </a>
        <div className="scene-label">
          <span>{project.index}</span>
          <p>{project.discipline}</p>
        </div>
        <h2 className="scene-title">
          <a href={`#/work/${project.slug}`}>
            CONSUMER
            <br />
            <i>UNDER</i>
            <br />
            PRESSURE
          </a>
        </h2>
        <div className="consumer-score">
          <strong>54.1</strong>
          <span>Guarded stress · 2026 Q3</span>
        </div>
        <div className="scene-evidence">
          <img
            src={project.evidence}
            alt="Consumer financial stress monitor dashboard preview"
            loading="lazy"
          />
        </div>
        <a className="scene-link project-cta" href={`#/work/${project.slug}`}>
          Explore case study
        </a>
      </section>
    );
  if (project.variant === "brvm")
    return (
      <section className="project-scene scene-brvm">
        <div className="scene-label">
          <span>{project.index}</span>
          <p>{project.discipline}</p>
        </div>
        <a
          className="scene-photo"
          href={`#/work/${project.slug}`}
          aria-label={`Explore ${project.title}`}
        >
          <img src={project.image} alt={project.alt} loading="lazy" />
        </a>
        <h2 className="scene-title">
          <a href={`#/work/${project.slug}`}>
            BRVM
            <br />
            <em>Market</em>
            <br />
            Intelligence
          </a>
        </h2>
        <div className="scene-evidence">
          <img
            src={project.evidence}
            alt="BRVM market dashboard preview"
            loading="lazy"
          />
        </div>
        <div className="scene-copy">
          <strong>{project.metrics[2].value}</strong>
          <p>
            The score’s top quartile underperformed the bottom quartile. The
            negative result stays visible.
          </p>
          <a className="project-cta" href={`#/work/${project.slug}`}>
            Explore case study
          </a>
        </div>
      </section>
    );
  if (project.variant === "bank")
    return (
      <section className="project-scene scene-bank">
        <a
          className="scene-photo"
          href={`#/work/${project.slug}`}
          aria-label={`Explore ${project.title}`}
        >
          <img src={project.image} alt={project.alt} loading="lazy" />
        </a>
        <div className="scene-label">
          <span>{project.index}</span>
          <p>{project.discipline}</p>
        </div>
        <h2 className="scene-title">
          <a href={`#/work/${project.slug}`}>
            BANK
            <br />
            FINANCIAL
            <br />
            HEALTH
          </a>
        </h2>
        <div className="bank-figure">
          <strong>0.735</strong>
          <span>out-of-time ROC–AUC</span>
        </div>
        <div className="scene-evidence">
          <img
            src={project.evidence}
            alt="Bank Financial Health dashboard preview"
            loading="lazy"
          />
        </div>
        <a className="scene-link project-cta" href={`#/work/${project.slug}`}>
          Explore case study
        </a>
      </section>
    );
  if (project.variant === "airline")
    return (
      <section className="project-scene scene-airline">
        <div className="scene-label">
          <span>{project.index}</span>
          <p>{project.discipline}</p>
        </div>
        <h2 className="scene-title">
          <a href={`#/work/${project.slug}`}>
            AIRLINE
            <br />
            <i>STRATEGIC</i>
            <br />
            FINANCE
          </a>
        </h2>
        <a
          className="scene-photo"
          href={`#/work/${project.slug}`}
          aria-label={`Explore ${project.title}`}
        >
          <img src={project.image} alt={project.alt} loading="lazy" />
        </a>
        <p className="airline-note">
          Financial comparison.
          <br />
          Operating drivers.
          <br />
          Scenario sensitivity.
        </p>
        <div className="scene-evidence">
          <img
            src={project.evidence}
            alt="Airline strategic finance dashboard preview"
            loading="lazy"
          />
        </div>
        <a className="scene-link project-cta" href={`#/work/${project.slug}`}>
          Explore case study
        </a>
      </section>
    );
  if (project.variant === "sba")
    return (
      <section className="project-scene scene-sba">
        <div className="scene-label">
          <span>{project.index}</span>
          <p>{project.discipline}</p>
        </div>
        <h2 className="scene-title">
          <a href={`#/work/${project.slug}`}>
            SBA 7(a)
            <br />
            <i>LENDING</i>
            <br />
            STRATEGY
          </a>
        </h2>
        <a
          className="scene-photo"
          href={`#/work/${project.slug}`}
          aria-label={`Explore ${project.title}`}
        >
          <img src={project.image} alt={project.alt} loading="lazy" />
        </a>
        <div className="sba-stats">
          <strong>$84.24B</strong>
          <span>FY2023–FY2025 non-cancelled approvals</span>
        </div>
        <div className="scene-evidence">
          <img
            src={project.evidence}
            alt="SBA lending strategy dashboard preview"
            loading="lazy"
          />
        </div>
        <a className="scene-link project-cta" href={`#/work/${project.slug}`}>
          Explore case study
        </a>
      </section>
    );
  return (
    <section className="project-scene scene-supply">
      <a
        className="scene-photo"
        href={`#/work/${project.slug}`}
        aria-label={`Explore ${project.title}`}
      >
        <img src={project.image} alt={project.alt} loading="lazy" />
      </a>
      <div className="scene-label">
        <span>{project.index}</span>
        <p>{project.discipline}</p>
      </div>
      <h2 className="scene-title">
        <a href={`#/work/${project.slug}`}>
          SUPPLY
          <br />
          CHAIN
          <br />
          <i>CONTROL</i>
        </a>
      </h2>
      <div className="supply-disclosure">
        Synthetic data.
        <br />
        Real analytical discipline.
      </div>
      <div className="scene-evidence">
        <img
          src={project.evidence}
          alt="Supply chain control tower dashboard preview"
          loading="lazy"
        />
      </div>
      <a className="scene-link project-cta" href={`#/work/${project.slug}`}>
        Explore case study
      </a>
    </section>
  );
}

function MoreWork() {
  return (
    <section className="more-work">
      <div className="more-heading">
        <span>Additional selected work</span>
        <h2>
          Four more systems.
          <br />
          Four different questions.
        </h2>
      </div>
      <article className="more-pricing">
        <a
          className="more-pricing-photo"
          href="#/work/pricing-margin-intelligence"
          aria-label="Explore Pricing and Margin Intelligence"
        >
          <img
            src="./assets/pricing-operations.jpg"
            alt="Green barcode scanner in a controlled commercial operations setting"
            loading="lazy"
            decoding="async"
          />
        </a>
        <div className="more-pricing-copy">
          <span>08 · Commercial strategy</span>
          <h3>
            PRICING
            <br />
            &amp; MARGIN
          </h3>
          <p>
            Trace discount leakage, customer profitability and the
            price-volume-mix bridge before changing a commercial policy.
          </p>
          <a className="project-cta" href="#/work/pricing-margin-intelligence">
            Explore case study
          </a>
        </div>
        <a
          className="more-pricing-evidence"
          href="#/work/pricing-margin-intelligence"
          aria-label="Explore the Pricing and Margin dashboard"
        >
          <img
            src="./assets/pricing-dashboard.png"
            alt="Pricing and margin executive dashboard"
            loading="eager"
            decoding="async"
          />
        </a>
      </article>
      <article className="more-fpa">
        <div>
          <span>09 · FP&A</span>
          <h3>$440K</h3>
          <p>
            Revenue gap traced through customers, churn, pricing, margin,
            headcount and expenses.
          </p>
          <a className="project-cta" href="#/work/fpa-saas-forecast">
            Explore case study
          </a>
        </div>
        <div className="fpa-lines" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </article>
      <article className="more-amazon">
        <a
          className="more-amazon-photo"
          href="#/work/amazon-sales-analysis"
          aria-label="Explore Amazon Sales Analysis"
        >
          <img
            src="./assets/logistics.jpg"
            alt="Fulfillment warehouse with inventory and distribution shelves"
            loading="lazy"
          />
        </a>
        <div>
          <span>10 · Commercial analytics</span>
          <h3>
            50K+
            <br />
            SALES RECORDS
          </h3>
          <a className="project-cta" href="#/work/amazon-sales-analysis">
            Explore case study
          </a>
        </div>
        <a
          className="more-amazon-evidence"
          href="#/work/amazon-sales-analysis"
          aria-label="Explore Amazon Sales Analysis"
        >
          <img
            src="./assets/amazon-revenue.png"
            alt="Monthly revenue chart from the Amazon-themed sales analysis"
            loading="lazy"
          />
        </a>
      </article>
      <article className="more-kova">
        <a
          href="#/work/kova-event-platform"
          aria-label="Explore KOVA Event Discovery and Ticketing"
        >
          <img
            src="./assets/kova-dashboard.png"
            alt="KOVA event discovery platform interface"
            loading="lazy"
          />
        </a>
        <div>
          <span>11 · Active product</span>
          <h3>KOVA</h3>
          <p>Event discovery, culture and creator publishing for Abidjan.</p>
          <a className="project-cta" href="#/work/kova-event-platform">
            Explore case study
          </a>
        </div>
      </article>
      <div className="complete-index">
        <span>Complete work index</span>
        {projects.map((p) => (
          <a key={p.slug} href={`#/work/${p.slug}`}>
            <b>{p.index}</b>
            <strong>{p.title}</strong>
            <em>{p.year}</em>
          </a>
        ))}
      </div>
    </section>
  );
}

function Home() {
  const root = useRef<HTMLElement>(null);
  useHomeMotion(root);
  return (
    <main ref={root}>
      <Hero />
      <StudioShowcase />
      <section className="manifesto work-intro" id="selected-work">
        <div className="work-entry-marker">
          <span>Selected portfolio</span>
          <p>Finance, markets, operations and strategy.</p>
        </div>
        <h2>
          Start with the decision.
          <br />
          Build backward from the evidence.
        </h2>
        <a className="index-link" href="#/work">Browse all projects</a>
      </section>
      {projects.slice(0, 7).map((p) => (
        <EditorialScene key={p.slug} project={p} />
      ))}
      <MoreWork />
      <AboutStrip />
      <ResearchStrip />
    </main>
  );
}
function Work() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = [
    "All",
    ...Array.from(
      new Set(
        (projectRegistry as ProjectDetail[]).flatMap((p) => p.categories),
      ),
    ),
  ];
  const visible = projects.filter((project) => {
    const detail = projectDetails.get(project.slug);
    const haystack = [
      project.title,
      project.discipline,
      project.summary,
      project.technologies,
      ...(detail?.keywords || []),
      ...(detail?.categories || []),
    ]
      .join(" ")
      .toLowerCase();
    return (
      haystack.includes(query.toLowerCase()) &&
      (category === "All" || detail?.categories.includes(category))
    );
  });
  return (
    <main className="work-page">
      <header className="work-hero">
        <span>
          Complete index · {projects.length.toString().padStart(2, "0")}{" "}
          projects
        </span>
        <h1>
          PROJECT
          <br />
          INDEX.
        </h1>
        <p>
          Financial intelligence, market research, operational analytics and
          product systems. Every public claim remains tied to source evidence.
        </p>
      </header>
      <section
        className="work-discovery"
        aria-label="Project search and filters"
      >
        <label htmlFor="project-search">Search the work</label>
        <input
          id="project-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Title, industry, method or technology"
        />
        <div className="filter-list" aria-label="Filter projects by discipline">
          {categories.map((value) => (
            <button
              key={value}
              className={category === value ? "active" : ""}
              onClick={() => setCategory(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <p aria-live="polite">
          {visible.length} project{visible.length === 1 ? "" : "s"} shown
        </p>
      </section>
      <div className="work-list">
        {visible.map((p) => (
          <a
            className={`work-row ${p.variant}`}
            key={p.slug}
            href={`#/work/${p.slug}`}
          >
            <span>{p.index}</span>
            {p.image ? <img src={p.image} alt="" loading="lazy" /> : <span />}
            <h2>{p.title}</h2>
            <p>{p.discipline}</p>
            <em>Explore case study</em>
          </a>
        ))}
      </div>
    </main>
  );
}

function InteractiveEvidence({ project }: { project: Project }) {
  const [scenario, setScenario] = useState(1);
  const [amazonView, setAmazonView] = useState<
    "revenue" | "region" | "category"
  >("revenue");
  if (project.variant === "consumer")
    return (
      <div className="evidence-interactive consumer-evidence">
        <p>Latest common quarter · 2026 Q3</p>
        <div className="consumer-gauge">
          <strong>54.1</strong>
          <span>Guarded</span>
        </div>
        <div className="consumer-signals">
          <label>
            <span>Consumer-loan delinquency</span>
            <b>2.62%</b>
          </label>
          <label>
            <span>Unemployment</span>
            <b>4.20%</b>
          </label>
          <label>
            <span>Real disposable income · YoY</span>
            <b>+0.96%</b>
          </label>
        </div>
        <small>
          Composite regime signal—not a recession, default or market-timing
          forecast.
        </small>
      </div>
    );
  if (project.variant === "bank")
    return (
      <div className="evidence-interactive">
        <p>Review concentration</p>
        <div className="risk-bars">
          <label>
            Base event rate <i style={{ width: "24%" }} />
            <b>6.0%</b>
          </label>
          <label>
            Highest-risk decile <i style={{ width: "83.6%" }} />
            <b>20.9%</b>
          </label>
        </div>
        <small>
          3.5× concentration lift. Screening signal—not failure probability.
        </small>
      </div>
    );
  if (project.variant === "brvm")
    return (
      <div className="evidence-interactive">
        <p>Subsequent 3-month price return</p>
        <div className="return-bars">
          <label>
            <i style={{ height: "60.1%" }} />
            <b>6.01%</b>
            <span>Top score quartile</span>
          </label>
          <label>
            <i style={{ height: "76.4%" }} />
            <b>7.64%</b>
            <span>Bottom quartile</span>
          </label>
        </div>
        <small>Observed spread: −1.63 percentage points.</small>
      </div>
    );
  if (project.variant === "sba")
    return (
      <div className="evidence-interactive">
        <label className="range-label" htmlFor="share">
          <span>Illustrative FY2025 share</span>
          <b>{scenario.toFixed(1)}%</b>
        </label>
        <input
          id="share"
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={scenario}
          onChange={(e) => setScenario(+e.target.value)}
        />
        <div className="scenario-numbers">
          <strong>
            ${(16.4 * scenario).toFixed(1)}M <small>gross originations</small>
          </strong>
          <strong>
            ${(4.2 * scenario).toFixed(1)}M <small>uncovered exposure</small>
          </strong>
        </div>
        <small>Sizing only—not revenue, profit or a loss forecast.</small>
      </div>
    );
  if (project.variant === "supply")
    return (
      <div className="evidence-interactive">
        <label className="range-label" htmlFor="recovery">
          <span>Recovery assumption</span>
          <b>{Math.round(22 * scenario)}%</b>
        </label>
        <input
          id="recovery"
          type="range"
          min=".5"
          max="1.8"
          step=".1"
          value={scenario}
          onChange={(e) => setScenario(+e.target.value)}
        />
        <div className="scenario-numbers">
          <strong>
            ${Math.round(109 * scenario)}K <small>modeled opportunity</small>
          </strong>
          <strong>
            60 days <small>supplier sprint</small>
          </strong>
        </div>
        <small>Synthetic-data scenario—not realized savings.</small>
      </div>
    );
  if (project.variant === "pricing")
    return (
      <div className="evidence-interactive pricing-evidence">
        <p>Modeled recovery by product category</p>
        <div className="pricing-bars">
          {[
            ["Automation", 646.9, 100],
            ["Electrical", 377.3, 58.3],
            ["Maintenance", 237.2, 36.7],
            ["Safety", 123.3, 19.1],
          ].map(([label, value, width]) => (
            <label key={label}>
              <span>{label}</span>
              <i style={{ width: `${width}%` }} />
              <b>${value}K</b>
            </label>
          ))}
        </div>
        <small>
          Synthetic 55% recovery scenario on excess discount only—not realized
          savings.
        </small>
      </div>
    );
  if (project.variant === "fpa")
    return (
      <div className="evidence-interactive fpa-bridge">
        <p>Modeled variance bridge</p>
        <div>
          <span>Revenue gap</span>
          <i style={{ width: "58%" }} />
          <b>$440K</b>
        </div>
        <div>
          <span>EBITDA gap</span>
          <i style={{ width: "100%" }} />
          <b>$760K</b>
        </div>
        <small>Synthetic case-study values versus budget.</small>
      </div>
    );
  if (project.variant === "amazon") {
    const map = {
      revenue: "./assets/amazon-revenue.png",
      region: "./assets/amazon-region.png",
      category: "./assets/amazon-categories.png",
    };
    return (
      <div className="evidence-interactive amazon-switcher">
        <div>
          {(["revenue", "region", "category"] as const).map((x) => (
            <button
              className={amazonView === x ? "active" : ""}
              onClick={() => setAmazonView(x)}
              key={x}
            >
              {x}
            </button>
          ))}
        </div>
        <img
          src={map[amazonView]}
          alt={`Amazon-themed sales analysis: ${amazonView} view`}
        />
      </div>
    );
  }
  return (
    <div className="evidence-interactive text-evidence">
      <p>{project.status || "Project dossier"}</p>
      <strong>{project.summary}</strong>
    </div>
  );
}

function CaseSection({
  id,
  label,
  title,
  items,
}: {
  id: string;
  label: string;
  title: string;
  items: string[];
}) {
  return (
    <section className="case-long-section" id={id}>
      <div>
        <span>{label}</span>
        <h2>{title}</h2>
      </div>
      <div>
        {items.map((item) => (
          <p key={item}>{item}</p>
        ))}
      </div>
    </section>
  );
}
function Architecture({ steps }: { steps: string[] }) {
  return (
    <ol className="architecture-flow">
      {steps.map((step, index) => (
        <li key={step}>
          <b>{String(index + 1).padStart(2, "0")}</b>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

function ExecutiveSnapshot({
  project,
  detail,
}: {
  project: Project;
  detail: ProjectDetail;
}) {
  const rows = [
    ["Decision", project.question],
    ["Evidence", detail.data[0]],
    ["Result", detail.results[0]],
    ["Recommended use", detail.implications[0]],
    ["Boundary", detail.limitations[0]],
  ];
  return (
    <section className="executive-snapshot" id="snapshot">
      <div>
        <span>Executive snapshot</span>
        <h2>The decision in one screen.</h2>
        <p>
          A concise reading layer for hiring managers and decision-makers. The
          full method and evidence remain below.
        </p>
      </div>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CaseProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const available = document.documentElement.scrollHeight - innerHeight;
        setProgress(available > 0 ? Math.min(1, scrollY / available) : 0);
      });
    };
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
    };
  }, []);
  return (
    <div className="case-progress" aria-hidden="true">
      <span style={{ transform: `scaleX(${progress})` }} />
    </div>
  );
}

function ParCover({project,run}:{project:Project;run?:()=>void}) {
 const Title=run?"h1":"h2";
 return <section id={run?"overview":undefined} className={run?"pl-cover":"pl-cover project-scene"}>
  <div className="scene-photo"><img src={project.image} alt={project.alt} loading={run?"eager":"lazy"} /></div>
  <div className="pl-copy">
    <span className="pl-tag">{project.index}　/　Loan operations　·　Synthetic</span>
    <Title>{run?project.title:<a href="#/work/parledger">{project.title}</a>}</Title>
    <p>Both totals agree.<br/> <em>{compact(initial.gross)} in gaps.</em></p>
    <div>{project.summary}</div>
    {run?<button className="pl-primary" onClick={run}>Run the reconciliation</button>:<a className="pl-primary" href="#/work/parledger">Explore case study</a>}
  </div>
 </section>
}

function CaseStudy({ project }: { project: Project }) {
  useEffect(() => {
    document.title = `${project.title} — Donovan Kore`;
    return () => {
      document.title = "Donovan Kore — Business & Financial Analytics";
    };
  }, [project]);
  const previous =
    projects[
      (projects.indexOf(project) - 1 + projects.length) % projects.length
    ];
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const detail = projectDetails.get(project.slug)!;
  const jump = (id: string) =>
    document.getElementById(id)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  return (
    <main className={`case-page case-${project.variant}`}>
      <CaseProgress />
      {project.variant === "parledger" ? <><ParCover project={project} run={()=>jump("desk")}/><Desk /></> : <header className="case-hero-v2" id="overview">
        <div className="case-kicker">
          <span>{project.index}</span>
          <p>
            {project.discipline}
            <br />
            {project.year}
          </p>
        </div>
        <h1>{project.title}</h1>
        <p className="case-question">{project.question}</p>
        {project.image && (
          <figure>
            <img
              src={project.image}
              alt={project.alt}
              decoding="async"
              fetchPriority="high"
            />
          </figure>
        )}
        <div className="case-links">
          {project.live && (
            <a href={project.live} target="_blank" rel="noreferrer">
              Live experience
            </a>
          )}
          {project.repo && (
            <a href={project.repo} target="_blank" rel="noreferrer">
              Source repository
            </a>
          )}
          <a href={projectBriefPath(project)} download>
            Download executive brief
          </a>
          <a href="#/lab" onClick={() => rememberStudioContext(project)}>
            Continue in {studioRouteFor(project).label}
          </a>
          {project.status && <span>{project.status}</span>}
        </div>
      </header>}
      <nav className="case-toc" aria-label="Case study sections">
        {[
          ["Overview", "overview"],
          ...(project.variant === "parledger" ? [["Demo", "desk"]] : []),
          ["Snapshot", "snapshot"],
          ["Context", "context"],
          ["Data", "data"],
          ["Methodology", "methodology"],
          ["Results", "results"],
          ["Validation", "validation"],
          ["Limitations", "limitations"],
          ["Resources", "resources"],
        ].map(([label, id]) => (
          <button key={id} onClick={() => jump(id)}>
            {label}
          </button>
        ))}
      </nav>
      {project.variant !== "parledger" && <>
      <section className="case-thesis">
        <span>Case-study overview</span>
        <h2>{project.summary}</h2>
      </section>
      <section className="case-metrics">
        {project.metrics.map((m) => (
          <div key={m.label}>
            <strong>{m.value}</strong>
            <span>{m.label}</span>
            {m.note && <small>{m.note}</small>}
          </div>
        ))}
      </section>
      </>}
      <ExecutiveSnapshot project={project} detail={detail} />
      <CaseSection
        id="context"
        label="Problem and decision context"
        title="Why this question matters."
        items={detail.context}
      />
      <CaseSection
        id="data"
        label="Dataset overview"
        title="The evidence base."
        items={detail.data}
      />
      <section
        className="case-architecture"
        aria-labelledby="architecture-title"
      >
        <div>
          <span>Analytical architecture</span>
          <h2 id="architecture-title">From source to decision output.</h2>
        </div>
        <Architecture steps={detail.architecture} />
      </section>
      <CaseSection
        id="methodology"
        label="Methodology"
        title="How the analysis works."
        items={detail.methodology}
      />
      {project.variant !== "parledger" && <>
      <section className="case-evidence">
        <div>
          <span>Interactive evidence</span>
          <h2>A result with its boundary still attached.</h2>
        </div>
        <InteractiveEvidence project={project} />
      </section>
      <section
        className="case-gallery"
        aria-label={`${project.title} analytical figures`}
      >
        {detail.gallery.map((image, index) => (
          <figure key={image.src} className={index === 0 ? "featured" : ""}>
            <button
              type="button"
              onClick={() =>
                window.open(image.src, "_blank", "noopener,noreferrer")
              }
              aria-label={`Open full-size figure: ${image.alt}`}
            >
              <img
                src={image.src}
                alt={image.alt}
                loading="lazy"
                decoding="async"
              />
            </button>
            <figcaption>{image.caption}</figcaption>
          </figure>
        ))}
      </section>
      </>}
      <CaseSection
        id="results"
        label="Results"
        title="What the evidence shows."
        items={detail.results}
      />
      <CaseSection
        id="validation"
        label="Validation and robustness"
        title="What was tested—and what was not."
        items={detail.validation}
      />
      <CaseSection
        id="implications"
        label="Business implications"
        title="How the analysis informs action."
        items={detail.implications}
      />
      <CaseSection
        id="limitations"
        label="Limitations and future development"
        title="The boundary remains visible."
        items={detail.limitations}
      />
      <section className="case-resources" id="resources">
        <div>
          <span>Technical implementation</span>
          <h2>{project.technologies}</h2>
          <p>
            Registry source:{" "}
            <code>
              {detail.repository}@{detail.sourceRef.slice(0, 7)}
            </code>
          </p>
        </div>
        <div>
          <a href={projectBriefPath(project)} download>
            <span>PDF · Executive brief</span>
            <strong>Download the two-page decision brief</strong>
          </a>
          <a href="#/lab" onClick={() => rememberStudioContext(project)}>
            <span>Interactive workspace</span>
            <strong>Continue in {studioRouteFor(project).label}</strong>
          </a>
          {detail.resources.map((resource) => (
            <a
              key={resource.href}
              href={resource.href}
              target="_blank"
              rel="noreferrer"
            >
              <span>{resource.type}</span>
              <strong>{resource.label}</strong>
            </a>
          ))}
        </div>
      </section>
      <nav className="case-navigation" aria-label="Adjacent case studies">
        {[previous, next].map((item, index) => (
          <a key={item.slug} href={`#/work/${item.slug}`}>
            {item.image && (
              <img src={item.image} alt="" loading="lazy" decoding="async" />
            )}
            <span>{index === 0 ? "Previous project" : "Next project"}</span>
            <strong>{item.shortTitle}</strong>
            <small>{item.discipline}</small>
          </a>
        ))}
      </nav>
    </main>
  );
}

function Capabilities() {
  return (
    <main className="capabilities-page">
      <header>
        <span>Capabilities · Evidence mapped</span>
        <h1>
          CAPABILITY
          <br />
          PROVEN
          <br />
          IN WORK.
        </h1>
        <p>
          A practical view of the decisions I can support, the methods I use and
          the published work that demonstrates each capability.
        </p>
      </header>
      <section className="capability-grid" aria-label="Capability map">
        {capabilityGroups.map((capability, index) => (
          <article key={capability.name}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <h2>{capability.name}</h2>
            <p>{capability.description}</p>
            <small>{capability.methods}</small>
            <div>
              {capability.projects.map((slug) => {
                const project = projects.find((item) => item.slug === slug)!;
                return (
                  <a key={slug} href={`#/work/${slug}`}>
                    <b>{project.shortTitle}</b>
                    <em>{project.metrics[0]?.value}</em>
                  </a>
                );
              })}
            </div>
          </article>
        ))}
      </section>
      <section className="capabilities-cta">
        <div>
          <span>Need the condensed version?</span>
          <h2>See the complete profile in about three minutes.</h2>
        </div>
        <a href="#/recruiter">Open recruiter view</a>
        <a href="#/lab">Explore the Studio</a>
      </section>
    </main>
  );
}

function RecruiterView() {
  const featuredSlugs = [
    "consumer-financial-stress",
    "parledger",
    "bank-financial-health",
    "sba-lending-strategy",
    "supply-chain-control-tower",
  ];
  const featured = featuredSlugs.map((slug) =>
    projects.find((project) => project.slug === slug)!,
  );
  return (
    <main className="recruiter-page">
      <header className="recruiter-hero">
        <div>
          <span>Recruiter view · Approximately 3 minutes</span>
          <h1>
            WHAT I CAN DO.
            <br />
            WHAT PROVES IT.
          </h1>
        </div>
        <div>
          <p>
            Donovan Kore is a Dallas-based business and financial analytics
            professional who turns complex evidence into inspectable models,
            decision tools and executive recommendations.
          </p>
          <div className="recruiter-actions">
            <a href="./files/donovan-kore-resume.pdf" download>
              Download résumé
            </a>
            <button type="button" onClick={() => window.print()}>
              Print this view
            </button>
            <a href="mailto:donovankore9@gmail.com">Contact Donovan</a>
          </div>
        </div>
      </header>
      <section className="recruiter-proof" aria-label="Portfolio proof points">
        {[
          [String(projects.length), "portfolio projects"],
          ["167,128", "bank records modeled"],
          ["178,461", "SBA loans analyzed"],
          ["0.735", "out-of-time ROC-AUC"],
        ].map(([value, label]) => (
          <div key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </section>
      <section className="recruiter-capabilities">
        <div>
          <span>Capability summary</span>
          <h2>Built for consequential analytical work.</h2>
        </div>
        <div>
          {capabilityGroups.map((capability) => (
            <article key={capability.name}>
              <h3>{capability.name}</h3>
              <p>{capability.description}</p>
              <small>{capability.methods}</small>
            </article>
          ))}
        </div>
      </section>
      <section className="recruiter-projects">
        <header>
          <span>Selected evidence</span>
          <h2>Five projects. Five different decision contexts.</h2>
        </header>
        <div className="recruiter-project-grid">
          {featured.map((project) => (
            <article key={project.slug}>
              {project.image && (
                <img
                  src={project.image}
                  alt={project.alt}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div>
                <span>{project.discipline}</span>
                <h3>{project.title}</h3>
                <p>{project.summary}</p>
                <strong>
                  {project.metrics[0].value} · {project.metrics[0].label}
                </strong>
                <div>
                  <a href={`#/work/${project.slug}`}>Read case study</a>
                  <a href={projectBriefPath(project)} download>
                    PDF brief
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="recruiter-experience">
        <div>
          <span>Experience</span>
          <h3>Operations & Data Analyst</h3>
          <p>East Texas A&M University · Sep 2024–May 2026</p>
          <h3>Technology Services Assistant</h3>
          <p>University of Central Arkansas · Sep 2023–May 2024</p>
        </div>
        <div>
          <span>Education</span>
          <h3>MS, Business Analytics</h3>
          <p>East Texas A&M University · 2026 · GPA 3.8</p>
          <h3>BBA</h3>
          <p>University of Central Arkansas · 2024 · GPA 3.54</p>
        </div>
        <div>
          <span>Core toolkit</span>
          <p>
            SQL · Python · Excel · Power BI · Tableau · financial modeling ·
            forecasting · scenario analysis · predictive modeling · executive
            reporting
          </p>
          <a href="#/capabilities">View the evidence map</a>
        </div>
      </section>
      <section className="recruiter-contact">
        <span>
          Available for analytical roles and substantive conversations
        </span>
        <h2>Let’s make the decision clearer.</h2>
        <a href="mailto:donovankore9@gmail.com">donovankore9@gmail.com</a>
      </section>
    </main>
  );
}

function AboutStrip() {
  return (
    <section className="about-strip">
      <img
        src="./assets/donovan-campus-wide.jpg"
        alt="Donovan Kore in graduation regalia on campus"
        loading="lazy"
        decoding="async"
      />
      <div>
        <span>Profile</span>
        <h2>
          Analytical depth.
          <br />
          Business impact.
        </h2>
        <p>
          I turn financial and operational data into models, decision tools and
          recommendations that can be examined—not merely admired.
        </p>
        <a href="#/about">About Donovan</a>
      </div>
    </section>
  );
}
function ResearchStrip() {
  return (
    <section className="research-strip">
      <span>Independent research</span>
      <h2>
        Rigor includes the result
        <br />
        you hoped not to find.
      </h2>
      <p>
        The research practice keeps definitions, validation, negative evidence
        and limitations visible.
      </p>
      <a href="#/research">Research approach</a>
    </section>
  );
}
function About() {
  return (
    <main className="editorial-page about-page">
      <header>
        <span>About · 2026</span>
        <h1>
          ABOUT
          <br />
          DONOVAN.
        </h1>
      </header>
      <section className="about-portrait">
        <img
          src="./assets/donovan-campus-portrait.jpg"
          alt="Donovan Kore in graduation regalia outdoors"
          loading="lazy"
          decoding="async"
        />
        <p>
          Jean Michel Donovan Kore is a business and financial analytics
          professional based in Dallas. His work connects analytical method,
          decision context and clear communication.
        </p>
      </section>
      <section className="about-columns">
        <div>
          <span>Approach</span>
          <p>
            Define the decision first. Build a traceable data layer. Choose
            methods that fit the evidence. Validate across time when the
            question demands it. Explain what the result means—and what it
            cannot support.
          </p>
        </div>
        <div>
          <span>Education</span>
          <h3>MS, Business Analytics</h3>
          <p>East Texas A&M University · 2026 · GPA 3.8</p>
          <h3>BBA</h3>
          <p>University of Central Arkansas · 2024 · GPA 3.54</p>
        </div>
        <div>
          <span>Experience</span>
          <h3>Operations & Data Analyst</h3>
          <p>East Texas A&M University · Sep 2024–May 2026</p>
          <h3>Technology Services Assistant</h3>
          <p>University of Central Arkansas · Sep 2023–May 2024</p>
        </div>
        <div>
          <span>Capabilities</span>
          <p>
            SQL · Python · Excel · Power BI · Tableau · financial modeling ·
            forecasting · scenario analysis · predictive modeling · executive
            reporting
          </p>
        </div>
      </section>
      <a
        className="resume-link"
        href="./files/donovan-kore-resume.pdf"
        download
      >
        Download public résumé
      </a>
    </main>
  );
}
function Research() {
  const entries = researchRegistry as ResearchEntry[];
  return (
    <main className="editorial-page research-page">
      <header>
        <span>
          Research library · {entries.length.toString().padStart(2, "0")}{" "}
          verified entry
        </span>
        <h1>
          EVIDENCE
          <br />
          WITHOUT
          <br />
          THEATER.
        </h1>
        <p>
          Independent studies, working papers and future publications remain
          explicitly classified. No peer-reviewed paper is claimed.
        </p>
      </header>
      <section className="research-library" aria-label="Research library">
        {entries.map((entry) => (
          <article key={entry.slug}>
            <div>
              <span>
                {entry.status} · v{entry.version}
              </span>
              <time dateTime={entry.releaseDate}>{entry.releaseDate}</time>
            </div>
            <h2>{entry.title}</h2>
            <p className="abstract">{entry.abstract}</p>
            <dl>
              <div>
                <dt>Method</dt>
                <dd>{entry.methodology}</dd>
              </div>
              <div>
                <dt>Finding</dt>
                <dd>{entry.findings}</dd>
              </div>
              <div>
                <dt>Limitations</dt>
                <dd>{entry.limitations}</dd>
              </div>
            </dl>
            <div className="research-links">
              <a className="research-primary-link" href={`#/research/${entry.slug}`}>
                Read publication
              </a>
              <a href={`#/work/${entry.relatedProject}`}>
                Read connected case study
              </a>
              <a href={entry.repository} target="_blank" rel="noreferrer">
                Source repository
              </a>
              {entry.dataset && (
                <a href={entry.dataset} target="_blank" rel="noreferrer">
                  Source dataset
                </a>
              )}
              {entry.documents.map((document) => (
                <a key={document.path} href={document.path} target="_blank" rel="noreferrer">
                  {document.label}
                </a>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section className="research-principles">
        {[
          [
            "Traceability",
            "Source URLs, dates, definitions and transformations remain visible.",
          ],
          [
            "Time awareness",
            "Future periods do not leak into model development.",
          ],
          [
            "Boundary clarity",
            "Observed facts, scenarios and forecasts stay distinct.",
          ],
          [
            "Negative evidence",
            "Disconfirming results remain part of the decision.",
          ],
        ].map(([h, p], i) => (
          <div key={h}>
            <span>0{i + 1}</span>
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <section className="future-research">
        <span>Extensible publication architecture</span>
        <h2>
          Structured metadata now supports papers, versions, datasets, software,
          supplementary files and genuine publication links—without
          manufacturing placeholder research.
        </h2>
      </section>
    </main>
  );
}
function ResearchPublication({ entry }: { entry: ResearchEntry }) {
  const [copied, setCopied] = useState(false);
  const copyCitation = async () => {
    if (!entry.citation) return;
    await navigator.clipboard.writeText(entry.citation);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  return (
    <main className="publication-page">
      <section className="publication-hero">
        <div className="publication-kicker">
          <span>Independent Working Paper 001</span>
          <span>Version {entry.version} · {entry.releaseDate}</span>
        </div>
        <p className="publication-status">{entry.status}</p>
        <h1>{entry.title}</h1>
        {entry.subtitle && <p className="publication-subtitle">{entry.subtitle}</p>}
        <div className="publication-byline">
          <p>{entry.authors.join(", ")}</p>
          <p>MSc Business Analytics · Independent Researcher</p>
        </div>
        <div className="publication-actions">
          {entry.documents.map((document) => (
            <a key={document.path} href={document.path} target="_blank" rel="noreferrer">
              {document.label}<small>{document.format}</small>
            </a>
          ))}
          <a href={entry.repository} target="_blank" rel="noreferrer">
            Reproduce the analysis<small>Code · data · tests</small>
          </a>
        </div>
      </section>

      <section className="publication-claim">
        <span>Central finding</span>
        <h2>The score organizes research. It did not predict higher returns.</h2>
        <p>{entry.findings}</p>
      </section>

      <section className="publication-metrics">
        <div>
          <span>Evidence base</span>
          {(entry.sample || []).map(([label, value]) => (
            <p key={label}><strong>{value}</strong>{label}</p>
          ))}
        </div>
        <div>
          <span>Validation result</span>
          {(entry.results || []).map(([label, value]) => (
            <p key={label}><strong>{value}</strong>{label}</p>
          ))}
        </div>
      </section>

      <section className="publication-abstract">
        <span>Abstract</span>
        <p>{entry.abstract}</p>
      </section>

      {(entry.figures || []).map((figure, index) => (
        <figure className={`publication-figure publication-figure-${index + 1}`} key={figure.src}>
          <div><span>Figure {index + 1}</span><span>Empirical evidence</span></div>
          <img src={figure.src} alt={figure.alt} />
          <figcaption>{figure.caption}</figcaption>
        </figure>
      ))}

      <section className="publication-two-column">
        <article>
          <span>What this work contributes</span>
          <ol>
            {(entry.contributions || []).map((item) => <li key={item}>{item}</li>)}
          </ol>
        </article>
        <article>
          <span>What the evidence cannot claim</span>
          <ol>
            {(entry.researchLimitations || []).map((item) => <li key={item}>{item}</li>)}
          </ol>
        </article>
      </section>

      <section className="publication-method">
        <span>Method in one paragraph</span>
        <p>{entry.methodology}</p>
        <div>
          <a href={`#/work/${entry.relatedProject}`}>Explore connected case study</a>
          <a href={entry.dataset} target="_blank" rel="noreferrer">Inspect official source data</a>
        </div>
      </section>

      <section className="publication-citation">
        <span>Cite this working paper</span>
        <p>{entry.citation}</p>
        <button type="button" onClick={copyCitation}>{copied ? "Citation copied" : "Copy citation"}</button>
      </section>
    </main>
  );
}
function ScenarioLab() {
  const [share, setShare] = useState(1);
  const [recovery, setRecovery] = useState(1);
  return (
    <main className="editorial-page lab-page">
      <header>
        <a className="index-link" href="#/lab">Back to Decision Intelligence Studio</a>
        <h1>
          CHANGE
          <br />
          THE
          <br />
          ASSUMPTION.
        </h1>
        <p>
          Existing, documented project scenarios are exposed here as client-side
          decision tools. No data is uploaded or stored.
        </p>
      </header>
      <section className="lab-grid">
        <article className="lab-tool sba-tool">
          <span>SBA 7(a) · market sizing</span>
          <h2>Illustrative share scenario</h2>
          <p>
            Applies a share assumption to the documented FY2025 activity across
            five leading screened segments.
          </p>
          <label htmlFor="lab-share">
            Market share <b>{share.toFixed(1)}%</b>
          </label>
          <input
            id="lab-share"
            type="range"
            min=".5"
            max="2"
            step=".1"
            value={share}
            onChange={(event) => setShare(+event.target.value)}
          />
          <div>
            <strong>
              ${(16.442291 * share).toFixed(1)}M
              <small>gross originations</small>
            </strong>
            <strong>
              ${(4.2033 * share).toFixed(1)}M<small>uncovered exposure</small>
            </strong>
          </div>
          <p className="lab-boundary">
            Portfolio sizing only—not revenue, profit, approval-rate or loss
            forecasting.
          </p>
          <a href="#/work/sba-lending-strategy">Read methodology</a>
        </article>
        <article className="lab-tool supply-tool">
          <span>Supply chain · recovery sensitivity</span>
          <h2>Illustrative recovery scenario</h2>
          <p>
            Scales the documented synthetic-data recovery opportunity without
            changing the underlying operational model.
          </p>
          <label htmlFor="lab-recovery">
            Recovery multiplier <b>{recovery.toFixed(1)}×</b>
          </label>
          <input
            id="lab-recovery"
            type="range"
            min=".5"
            max="1.8"
            step=".1"
            value={recovery}
            onChange={(event) => setRecovery(+event.target.value)}
          />
          <div>
            <strong>
              ${Math.round(109.13455 * recovery)}K
              <small>modeled opportunity</small>
            </strong>
            <strong>
              60 days<small>supplier sprint</small>
            </strong>
          </div>
          <p className="lab-boundary">
            Synthetic dataset and illustrative assumptions—not realized savings.
          </p>
          <a href="#/work/supply-chain-control-tower">Read methodology</a>
        </article>
      </section>
      <section className="future-research">
        <span>Future lab policy</span>
        <h2>
          New tools appear only when a real model, documented assumptions and
          tested interaction already exist.
        </h2>
      </section>
    </main>
  );
}
function Contact() {
  return (
    <main className="contact-page">
      <span>Contact · Dallas, Texas</span>
      <h1>
        MAKE THE
        <br />
        DECISION
        <br />
        CLEARER.
      </h1>
      <p>
        Recruiting, research collaboration, or a substantive professional
        conversation.
      </p>
      <div>
        {[
          ["Email", "mailto:donovankore9@gmail.com"],
          ["LinkedIn", "https://www.linkedin.com/in/donovankore"],
          ["GitHub", "https://github.com/donovankore"],
          ["Résumé", "./files/donovan-kore-resume.pdf"],
        ].map(([label, href]) => (
          <a
            key={label}
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel="noreferrer"
          >
            {label}
          </a>
        ))}
      </div>
    </main>
  );
}
function Footer() {
  return (
    <footer>
      <div>
        <span>Donovan Kore</span>
        <p>Business analytics · Financial intelligence · Applied research</p>
      </div>
      <div>
        <a href="mailto:donovankore9@gmail.com">Email</a>
        <a
          href="https://www.linkedin.com/in/donovankore"
          target="_blank"
          rel="noreferrer"
        >
          LinkedIn
        </a>
        <a
          href="https://github.com/donovankore"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
      </div>
      <nav aria-label="Explore"><a href="#/lab">Studio</a><a href="#/work">Work</a><a href="#/research">Research</a></nav>
      <small>© 2026 · Dallas, Texas</small>
    </footer>
  );
}
function NotFound() {
  return (
    <main className="contact-page">
      <span>404</span>
      <h1>
        NOT IN
        <br />
        THE MODEL.
      </h1>
      <a href="#/">Return home</a>
    </main>
  );
}
const StudioLanding = lazy(() => import("./studio/StudioLanding"));
const DataWorkspace = lazy(() => import("./studio/DataWorkspace"));
const FinancialWorkspace = lazy(() => import("./studio/FinancialWorkspace"));
const StudioLoading = () => (
  <main className="studio-loading" role="status">
    <span>Applied Intelligence Lab</span>
    <strong>Loading analytical workspace…</strong>
  </main>
);
function App() {
  const route = useRoute();
  const page = useMemo(() => {
    if (route === "/" || route === "") return <Home />;
    if (route === "/work") return <Work />;
    if (route === "/capabilities") return <Capabilities />;
    if (route === "/recruiter") return <RecruiterView />;
    if (route === "/about") return <About />;
    if (route === "/research") return <Research />;
    if (route.startsWith("/research/")) {
      const entry = (researchRegistry as ResearchEntry[]).find((item) => item.slug === route.split("/")[2]);
      return entry ? <ResearchPublication entry={entry} /> : <NotFound />;
    }
    if (route === "/lab") return <StudioLanding />;
    if (route === "/lab/data") return <DataWorkspace />;
    if (route === "/lab/statistics") return <Statistics />;
    if (route === "/lab/finance") return <FinancialWorkspace />;
    if (route === "/lab/scenarios") return <ScenarioLab />;
    if (route === "/contact") return <Contact />;
    if (route.startsWith("/work/")) {
      const p = projects.find((x) => x.slug === route.split("/")[2]);
      return p ? <CaseStudy project={p} /> : <NotFound />;
    }
    return <NotFound />;
  }, [route]);
  return (
    <>
      <a className="skip-link" href="#main-content" onClick={e => {e.preventDefault(); document.getElementById("main-content")?.focus()}}>
        Skip to content
      </a>
      {!route.startsWith("/lab") && <Header />}
      <div id="main-content" tabIndex={-1}>
        <Suspense fallback={<StudioLoading />}>{page}</Suspense>
      </div>
      {!route.startsWith("/lab") && <MobileScrollNavigator key={route} />}
      <Footer />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <StudioProvider>
      <App />
    </StudioProvider>
  </React.StrictMode>,
);
