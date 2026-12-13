## What is Sales Station?

Sales Station is a local workspace for technical sales. Use it to track customer opportunities, prepare meeting decks, and follow up after meetings.

- **Home and Pipeline** show what’s due and where each opportunity stands.
- **Projects** keeps the latest discussion, next action, owner, and due date together.
- **Decks and Success stories** let you build a customer presentation from a Master deck and insert editable example slides.
- **Boss report** brings together updates you’ve marked for your manager.

## Try it in 10 minutes

1. On GitHub, select **Code → Download ZIP**. Extract the entire ZIP to a regular folder, then open `index.html` in desktop Chrome or Edge. Keep `shared-library/`, `story-studio/` and `vendor/` alongside it.
2. Open **Knowledge → Success stories** or **Company Profile** to browse the shared slides immediately. To try the project tracker, select **KR Korea → Link folder…** and choose `andes-data-korea` inside your extracted copy. For Japan, select **JP Japan** and choose `andes-data-japan`.
3. Open **Accounts** and find **Demo Meridian KR** or **Demo Meridian JP**. Open the sample project and use **Update progress** to record a fictional next step.
4. Go to **Decks → New customer** and start from the Master deck. In **Add slide → Success stories**, preview and insert a sample page. Edit its title in your deck.
5. Open **Boss report** to see how updates marked for your manager appear in the weekly report.

## Where your data lives

AI helped build the program. This public GitHub repository contains the program, the shared slide library, and fictional tracker data. Sales Station runs on your computer. Keep real accounts and project progress in your approved local workspace folder.
# Sales Station

Run index.html in desktop Chrome or Edge. The two andes-data folders in this
checkout contain fictional test records. Use a separate browser profile and a
disposable copy of a fixture folder when testing folder writes.

Keep confidential records and backups in the separate, local-only workspace.
Connect that workspace from the application after checking the full directory
path. A browser cache is specific to its browser profile and app database.
The clean build uses a new database name for each region. Verify existing
decks and media after migration, especially images that previously depended on
assets embedded in the old program file.

For program updates in a clean checkout on main, run git pull --ff-only origin
main. The checkout and its fixture folders are separate from the confidential
workspace.

The fixture includes a fictional account, project, history event, master,
customer deck, FAE reference and success story in each workspace. Background
sync and private workspace migrations require separate on-device verification.

## Repairing images from an older local installation

Keep the original HTML and both workspace folders on the local computer.
Close the app before running the tool. With Windows PowerShell, run an audit
from the program checkout:

```powershell
.\tools\Repair-LocalImages.ps1 -PrivateRoot "$env:USERPROFILE\Desktop\Sales_station_private" -OldProgram "$env:USERPROFILE\Desktop\Sales_station_original_program_backup.html" | Format-List
```

Add `-Apply` to copy recoverable originals to the private workspace using
the existing image-record format. The tool skips existing files and does
not modify slides. Remaining IDs require their matching source images.
When both asset directories contain the same ID, the app uses the copy
in `decks/_images`. The audit reports differing copies.

### Shared slide library

Open **Decks** for the Master, or **Knowledge → FAE library / Success stories**
for the shared reference material. These work on first launch without linking a
workspace. Each region includes 97 success stories with 175 slides. The sources
are [Korea](shared-library/korea.js) and [Japan](shared-library/japan.js).
The app uses an embedded copy when a source file cannot load, so the shared
library also opens from a standalone `index.html`. Keep the full folder for
features such as PowerPoint export.

After changing a shared record in Git, bump its `publishedRevision` and run
`python tools/embed-shared-library.py` to refresh the embedded copy before
committing. Browser edits remain local drafts.

Connect your outside-the-checkout KR or JP folder for real accounts and project
progress. The bundled KR and JP example folders are for simulation. Existing
customer-specific decks can contain project progress and stay in their existing
local workspace. Neither Git pull nor the application deletes existing local
copies of the shared library.

### Success stories in PowerPoint

1. In **Knowledge → Success stories**, click **Style** to preview ten designs.
   Choose a style and use the previous and next arrows to review other pages.
   First launch uses Andes Signature. Choose **Saved design** to see the stored
   designs. Preview preferences stay on this device by region, when available.
2. Use the **PPTX** button beside the page count to export all visible pages of
   matching stories. Clear filters for the full library. For one story, use
   **⋯ → Export story file** to choose PPTX, PDF or the saved Studio JSON.
3. In a Master or customer deck, use **Add slide → Success stories → Style**.
   The selected design travels with each inserted copy. In the editor, **Style**
   applies to the previewed page or all story pages in that deck. Other pages
   keep their layouts. Use **Modules** to edit text, shapes, pictures or groups.
   **Original** removes the applied design and **Undo** reverses the last change.
4. In a story editor or on a linked copy, **PPTX** exports the current page or
   the deck's visible story pages. The editor opens the saved design. A library
   preview leaves the stored originals untouched.

All 175 supplied pages are canvas slides. PowerPoint text, lines, vector shapes,
tables and groups can be edited in the exported file. Photographs and source
bitmaps remain separate pictures. For a custom non-canvas layout the exporter
asks before inserting a full-slide picture. Keep source confidentiality marks
and check the audience before sharing. PowerPoint edits stay in the exported
file. For later editing in Sales Station, keep the Studio JSON or original deck.

Success Story connectors use small open tips and inset ends across all ten
designs. Short connectors have smaller insets, and junctions keep their
connections. The same rules apply to linked story copies in customer and
Master decks. Arrows embedded in source pictures follow the picture itself.

[Compare all ten styles in the PDF guide](https://raw.githubusercontent.com/clhsu123/Sales_station_program/refs/tags/andes-slide-designs-v3/Andes-10-Styles.pdf).
Select a design on the first page to see five examples from Company Profile
and Success Stories. The [editable PowerPoint samples and full decks](https://github.com/clhsu123/Sales_station_program/tree/andes-slide-designs-v3)
include complete Andes Signature and Night Circuit editions. To export any of
the ten styles offline, open the library, choose **Style**, then **PPTX**.
These optional downloads are separate from the application.
The complete package rebuilds 26 unavailable legacy illustrations on 20 pages
from matching modular source pages. Photo evidence and product logos remain
pictures. No tracker records are used to build the published decks.

For development, run `python tools/check-story-designs.py` with Playwright
Chromium installed to check the offline KR and JP libraries, style restoration,
undo and the structure of a PowerPoint export.

### Company Profile

Extract the full repository and open `index.html`. **Knowledge → Company Profile**
loads the [published catalog](shared-library/company-profile/catalog.js) on demand
in both KR and JP, without a linked data folder. Use **Include hidden source pages**
to browse all 357 slides, including the 25 pages hidden in the PowerPoint source.

- Use **Style** in the library or the Add Slide picker to compare ten designs.
  Page previews and PPTX exports follow the selected style.
- In a Master or customer deck, use **Add slide → Company Profile** to insert
  editable copies. Each copy stores its design, source page and catalog version.
  Use **Style** in the editor to restyle one or all Company Profile pages in the
  current deck, and use **Modules** to edit its components.
- **PPTX** exports the current page, filtered results or the catalog. Check
  **Include hidden source pages** to export the original hidden pages with their
  hidden flags. The supplied [Andes Signature PowerPoint](shared-library/company-profile/Andes-Company-Profile.pptx)
  includes all 357 pages.

The redesigned profile uses editable headings, groups, table cells and drawings.
It rebuilds 27 image placements on 25 slides as editable components, including
the AX65 diagrams and the smart speaker example. Four additional benchmark
plots on pages 344–345 use editable bars and labels. Their heights follow the
printed values. Page 345 retains the separate, unlabeled 5.50 from the source.
Page 152 preserves the original figures in its table and charts, which differ.
All 19 original data charts retain their embedded Excel workbooks. Photos, logos, screenshots and remaining original artwork stay as
individual pictures. **Open local catalog…** opens a different catalog for the
current session.

Run `python tools/check-company-profile-designs.py` with Playwright Chromium to
check profile loading, style selection and an editable PPTX export offline.
