# CAMT Navigator

Budget prototype for the CAMT faculty. It has four modules and one index page that links to them.

| Module | What it does | Folder or file | Runs on |
|---|---|---|---|
| Index | Entry page that links to every module | `index.html` | http://localhost:8080/index.html |
| 1. Budget Request Form | Unit requests and approvals | `module1/` (Java server) | http://localhost:8081/ |
| 2. Budget Verification | Checks and classifies requests, meeting mode | `module2/` (static HTML and JS) | http://localhost:8080/module2/index.html |
| 3. Budget Quarterly Management | Quarterly tracking, Smart Office import, overview | `Budget Quarterly Management v2.dc.html` | http://localhost:8080/Budget%20Quarterly%20Management%20v2.dc.html |
| 4. Budget Dashboard | Executive dashboard with commitments, disbursement and reports | `module4/` (React and Vite) | http://localhost:3000/ |

## Requirements

- Node.js 22 or newer and npm (Modules 4 and the root server)
- JDK 17 or newer (Module 1). Nothing to install beyond the JDK.

## Running everything

```bash
cd module4 && npm ci && cd ..   # first time only
./run-all.sh
```

Then open http://localhost:8080/index.html.

`run-all.sh` starts:
- Module 1 on port 8081
- the root server on port 8080 (index, Modules 2 and 3)
- Module 4 on port 3000

Ports that are already in use are skipped. Logs go to `.run-logs/`. Press Ctrl-C to stop the servers the script started.

## Running one module

- **Module 1:** `cd module1 && java src/BudgetServer.java 8081` (Windows: `run.bat`). The data is stored in `module1/data/db.json` and is created with sample data on the first run.
- **Module 2:** serve the folder with any static server, for example `cd module2 && python3 -m http.server 8765`. Tests: `node tests/smoke.js`.
- **Module 3:** a single HTML file. Open it through the root server (port 8080) so the page loads.
- **Module 4:** `cd module4 && npm run dev` (port 3000). Build with `npm run build`.

## Data

No module reads another module's data. Each one runs on its own seed data:
- Module 1 stores requests in `module1/data/db.json`.
- Module 2 keeps its state in browser localStorage, from `module2/js/data.js` as the seed.
- Module 3 generates its data inside the HTML file.
- Module 4 uses mock data in `module4/src/data/`.

`docs/data-flow.md` (in Thai) lists the places where the modules' keys, unit codes, fiscal years and totals don't match.

## Known gaps

- Module 1 is a Java server, so it can't run on a static host. Porting it to JavaScript is still open.
- Module 4's ERP and GFMIS connection cards on the settings page are fixed labels, not live connections.
- Module 4 has the fiscal year 2569 throughout. Module 1 uses 2570.

## Repository layout

- `index.html`: index page
- `run-all.sh`: starts the index and all four modules
- `module1/` to `module4/`: the modules (see the table above)
- `Budget Quarterly Management.dc.html`: Module 3 v1 prototype, with `WF-01` to `WF-42` screen snapshots in the root folder
- `exports/`: screenshots of the workflow screens, with `captions.tsv`
- `assets/`: CAMT logo and icons
- `support.js`: runtime for the Module 3 prototype (generated, do not edit)
- `docs/data-flow.md`: data-flow review across the modules (Thai)
- `uploads/`, `scratch/`: sample files from the mockup
