import React, { useEffect, useState } from "react";
import { parseCsv } from "./dataEngine";
import { financeDemo, retailDemo } from "./demoData";
import { useStudio } from "./StudioContext";

type ProjectContext = {
  title: string;
  slug: string;
  summary: string;
  recommendedPath: string;
  recommendedLabel: string;
};

export default function StudioLanding() {
  const { setDataset } = useStudio();
  const [projectContext, setProjectContext] = useState<ProjectContext | null>(
    null,
  );

  useEffect(() => {
    const stored = sessionStorage.getItem("studio-project-context");
    if (!stored) return;
    try {
      setProjectContext(JSON.parse(stored) as ProjectContext);
    } catch {
      sessionStorage.removeItem("studio-project-context");
    }
  }, []);

  const demo = (kind: "retail" | "finance") => {
    setDataset(
      parseCsv(
        kind === "retail" ? retailDemo : financeDemo,
        `${kind}-synthetic-demo.csv`,
      ),
    );
    location.hash = "#/lab/data";
  };

  const endToEndDemo = () => {
    setDataset(parseCsv(financeDemo, "monthly-finance-synthetic-demo.csv"));
    sessionStorage.setItem("studio-guided-demo", "true");
    location.hash = "#/lab/data";
  };

  const clearContext = () => {
    sessionStorage.removeItem("studio-project-context");
    setProjectContext(null);
  };

  return (
    <main className="studio-landing">
      <header>
        <a className="studio-wordmark" href="#/">
          Donovan Kore
        </a>
        <span>2.0 · Preview</span>
        <h1>
          DECISION
          <br />
          INTELLIGENCE
          <br />
          STUDIO<em>.</em>
        </h1>
        <nav aria-label="Choose a workspace" className="studio-doors">
          <a href="#/lab/data">Analyze data</a>
          <a href="#/lab/finance">Model finances</a>
          <a href="#/lab/statistics">Explore statistics</a>
        </nav>
      </header>
      {projectContext && (
        <section className="studio-project-context" aria-live="polite">
          <div>
            <span>Connected case study</span>
            <h2>Continue from {projectContext.title}.</h2>
            <p>{projectContext.summary}</p>
          </div>
          <div>
            <a href={projectContext.recommendedPath}>
              Open {projectContext.recommendedLabel}
            </a>
            <a href={`#/work/${projectContext.slug}`}>Return to case study</a>
            <button type="button" onClick={clearContext}>
              Clear connection
            </button>
          </div>
        </section>
      )}
      <section className="studio-intro">
        <div>
          <span>Browser-native analytical software</span>
          <h2>From raw file to an inspectable decision.</h2>
        </div>
        <p>
          Import data, profile quality, clean observations, visualize
          relationships, run transparent statistics, and carry compatible
          measures into a financial model.
        </p>
      </section>
      <section className="studio-journey" aria-labelledby="studio-journey-title">
        <div className="section-heading">
          <span>One connected workflow</span>
          <h2 id="studio-journey-title">From raw file to decision pack.</h2>
          <p>
            Start with a dataset, verify its quality, make only the changes you
            approve, then carry the relevant measures into a transparent
            financial model.
          </p>
        </div>
        <ol>
          <li><span>Import</span><strong>CSV, XLSX or Parquet</strong></li>
          <li><span>Profile</span><strong>Quality, types and outliers</strong></li>
          <li><span>Prepare</span><strong>Clean with an audit trail</strong></li>
          <li><span>Model</span><strong>Map measures and test scenarios</strong></li>
          <li><span>Deliver</span><strong>Spreadsheet-ready exports</strong></li>
        </ol>
        <button type="button" onClick={endToEndDemo}>
          Run the guided end-to-end demo
        </button>
      </section>
      <section className="studio-entry">
        <a href="#/lab/data">
          <span>01 · Data Intelligence</span>
          <strong>Explore, clean and analyze a dataset.</strong>
          <b>Explore Data Intelligence</b>
        </a>
        <a href="#/lab/finance">
          <span>02 · Financial Intelligence</span>
          <strong>Model economics, scenarios and sensitivity.</strong>
          <b>Launch Financial Intelligence</b>
        </a>
        <a href="#/lab/statistics">
          <span>03 · Statistical Intelligence</span>
          <strong>Test a relationship and inspect errors.</strong>
          <b>Explore Statistical Intelligence</b>
        </a>
      </section>
      <section className="studio-privacy">
        <div>
          <span>No account required</span>
          <p>The application runs without registration.</p>
        </div>
        <div>
          <span>Local processing</span>
          <p>
            Imported dataset contents stay inside the active browser session and
            are not uploaded by this application.
          </p>
        </div>
        <div>
          <span>Clearable session</span>
          <p>
            Workspace data is held in memory and can be cleared at any time.
          </p>
        </div>
      </section>
      <section className="studio-demos">
        <div>
          <span>Synthetic demonstrations</span>
          <h2>Use the same engine before importing a file.</h2>
        </div>
        <div>
          <button onClick={() => demo("retail")}>
            Load retail quality demo
          </button>
          <button onClick={() => demo("finance")}>
            Load monthly finance demo
          </button>
        </div>
        <p>
          Both datasets are reproducible and synthetic. The retail file
          deliberately includes missing values, inconsistent category formatting
          and one duplicate row.
        </p>
      </section>
      <section className="studio-method">
        <h2>Adaptive local limits</h2>
        <p>
          CSV, XLSX and Parquet are processed locally with DuckDB-WASM and
          dedicated workers. This build is validated at 236.8 MiB, 5 million
          rows and 1,000 columns on a high-memory desktop; the adaptive safety
          cap is 250 MiB. Lower-memory and mobile devices receive smaller
          envelopes before import. Spreadsheet formulas use cached values and
          are never executed.
        </p>
        <a href="#/lab/scenarios">Open the original portfolio scenario lab</a>
      </section>
    </main>
  );
}
