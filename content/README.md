# Portfolio content registries

`projects.json` is the curated professional-project registry. It separates verified case-study content and repository provenance from React presentation components.

`research.json` stores genuine research entries and supports title, abstract, authors, release date, version, discipline, keywords, status, methodology, findings, limitations, related project, repository, dataset, DOI, external publication, interactive application, and downloadable document records. Omit fields that do not genuinely exist.

Research documents may be placed in `public/research/<research-slug>/` and referenced from the entry's `documents` array with a label, format, version, release date, and relative path. Never add private drafts or invent publication metadata.
