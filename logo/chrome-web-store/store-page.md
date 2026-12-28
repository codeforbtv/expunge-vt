# The Chrome Web Store page

This is the record of what [our store page](https://chromewebstore.google.com/detail/expungevt/bndjmgbfmpnnhbnogclggdbnmfijfnho) says. Change it here first, then paste it into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). The [store's API](https://developer.chrome.com/docs/webstore/api) can upload and publish the extension, but it can't change this text or the pictures.

| Part of the page | Where it comes from |
| --- | --- |
| Name | `name` in `extensionDirectory/static/manifest.json`. Goes out with each upload |
| One-line summary | `description` in the same file, 132 characters at most. Goes out with each upload |
| Description | Below. Pasted by hand |
| Category | Workflow & Planning |
| Icon | `store-icon-128x128.png` in this folder |
| Promo pictures | `small-promo-440x280.png` and `marquee-promo-1400x560.png` in this folder |
| Screenshots | 1 to 5, each 1280x800 or 640x400. Take them from the practice dockets, never a real case |
| Homepage link | Now https://codeforbtv.github.io/expunge-vt/. For 6.0, the guide: https://codeforbtv.github.io/expunge-vt/guide/ |
| Support link | For 6.0: https://github.com/codeforbtv/expunge-vt/issues |

## Proposed for version 6.0

> ExpungeVT drafts petitions to seal or expunge Vermont criminal records. It's free, and it's made for Vermont attorneys and people they supervise.
>
> Open a criminal docket on the Vermont Judiciary Public Portal and click the icon. ExpungeVT reads the charges, dates and outcomes, then drafts a petition for each docket, laid out like the court's own form. You check it, fill in the rest and print it.
>
> NEW IN VERSION 6
>
> • Follows Act 60 of 2025, which made sealing the usual way to clear a Vermont record
> • Covers convictions, dismissed charges, offenses before age 25, deferred sentences and diversion
> • Puts waiting periods, age limits and other guidance right where you need them, so clinics move faster
> • Has practice dockets with made-up people, so you can try it before you have a portal login
> • Can draft expungements under the law before July 1, 2025, for attorneys ready to argue that it still applies
>
> IT ALSO
>
> • Brings together cases from more than one docket and county
> • Prints a letter and checklist for the client, a notice of appearance, and a fee waiver if they need one
> • Keeps case information on your computer and erases it when Chrome restarts
>
> ExpungeVT doesn't replace an attorney. It doesn't decide whether an offense qualifies, and it only reads court records you can already open.
>
> How to use it: https://codeforbtv.github.io/expunge-vt/guide/
>
> Code for BTV first made ExpungeVT with Vermont Legal Aid. It now maintains it, with insight from Vermont attorneys, including attorneys at Vermont Legal Aid and the Vermont Attorney General's Office. Code for BTV is a project of The Big Heavy World Foundation, Inc. and a member of the Alliance of Civic Technologists.

## On the store now: version 5.1.3, October 4, 2024

Four screenshots, and this description:

> A New Manifest. The latest version of ExpungeVT is now using google's preferred Manifest 3 version for added security and faster updates. With new features, ExpungeVT is now handling more petitions and current docket number styles. ExpungeVT is a simple tool that allows attorneys with access to Vermont's criminal database to automatically generate printable expungement petitions. The extension can parse dockets on either VT Courts Online or the Vermont Judiciary Public Portal, or counts can be manually added. Petitions can then be viewed, edited and printed for submission. ExpungeVT is a project by Code for BTV, a member of the Alliance of Civic Technologists.
