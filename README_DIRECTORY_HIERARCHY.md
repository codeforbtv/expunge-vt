
# Directory Hierarchy

This is a brief orientation to the most significant parts of this repo directory:

```
root/
├── clinicDocs/
├── extensionDirectory/
├── logo/
├── meeting notes/
├── sampleDocketHTML/
├── civic.json
├── README_EXTENSIONS_OVERVIEW.md
└── README.md
```

## clinicDocs/
This directory contains copies of all the blank forms that this extension replicates and populates. The court's current forms are in the `current-as-of-` folder, and older ones are in `historical/`. They are kept only as reference and not otherwise used by the extension. See clinicDocs/README.md for what each one is.

## extensionDirectory/
This directory contains the code for the ExpungeVT extension and is detailed in README_EXTENSIONS_OVERVIEW.md.

## logo/
The logo in every size, for the Chrome Web Store and anything else. These are made from the drawings in `extensionDirectory/static/images/`; see the Logo section of extensionDirectory/README.md before changing one. `chrome-web-store/store-page.md` is the record of what our store page says.

## meeting notes/
Contains meeting notes from the earliest meetings with VLA during the initial attempts to define the ExpungeVT direction & purpose. Kept around mainly due nostalgia and laziness. Kinda neat tho.

## sampleDocketHTML/
`sample1.html` is a made-up docket, so the public can try the extension without access to the court's portal. It is one of the extension's practice dockets: change it in `extensionDirectory/practice/cases.mjs`, then run `npm run make-sample`.

`docket-scrub-instructions.md` is for testing on real dockets. Those copies stay in `unchecked/`, which git ignores, and are never published.

## civic.json
Metadata for the project. See http://open.dc.gov/civic.json/

## README_EXTENSIONS_OVERVIEW.md
Brief overview of the chrome extension inside 'extensionDirectory'.

## README.md
A markdown file that generates the website at https://codeforbtv.github.io/expunge-vt/

**NOTE**: Changes to this readme file will be deployed to the public facing site as soon as they are merged into master so make sure your changes are appropriate for the general public.