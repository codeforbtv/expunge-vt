# Using ExpungeVT

## From docket to petition

1. **Open the docket.** Sign in to the [portal][portal] and search for the client as *Last, First*. Spellings vary, so try a `*` after the first few letters: at least three of the last name and one of the first. [Can't find a case?](#if-a-case-isnt-on-the-portal)
2. **Click the ExpungeVT icon, then Add From Page.** Do this for every docket in every county, even ones you won't file on. ExpungeVT uses them to list later charges and to warn you about pending ones. If a docket has a different name on it, ExpungeVT asks before adding it.
3. **Check what it read** against the docket: name, date of birth, address and counts. Fix mistakes in **Add/Edit**. You can also type in a whole case there.
4. **Choose a petition for each count.** They all start at "No Filing." See [Which Petition](Which-Petition.md).
5. **Type in the date each sentence was completed.** The waiting period runs from it. [Where to find it](#finding-the-completion-date-and-unpaid-fees)
6. **Click Petitions and read every page.** You can change anything in yellow. The box at the top of a petition lists things to check, and doesn't print. Each petition also lists later charges and convictions from the dockets you added, because the court's form asks for them. You can turn that list off.
7. **Check the client's e-mail consent**, at the top left of the Petitions page. [What it means](#e-mail-consent)
8. **Click Print All.** A cover letter and a checkout sheet for the client come first. Then each docket has a notice of appearance and its petitions. To make a PDF, set **Destination** to **Save as PDF**. If Chrome adds its own date and web address at the edges, open **More settings** and set **Margins** to **Default**.
9. **File each petition** with the court in the county where the case was, and send a copy to the office that prosecuted it.

**Steps 4 and 5:** two counts from one docket. The conviction and the dismissed charge need different petitions.

<img src="images/choose-petitions.png" alt="Two counts from one docket. The conviction is set to Seal Conviction and the dismissed charge to Seal Non-Conviction. Each has a Sentence completed date." width="420">

**Step 6:** a petition on screen.

<img src="images/petition.png" alt="A petition on screen, with a tinted box of things to check at the top and yellow fields that can be changed" width="700">

## If a case isn't on the portal

- **Try another name.** Search for any former last name.
- **Try "Sounds Like."** It's under **Advanced Filtering Options**, and finds similar spellings. It doesn't work together with `*`.
- **Ask the court.** Cases from before 1990 may not be online. Send the court that handled the case a [Request for Access to Court Record][records], with the rough dates. Copies are 25¢ a page, with a $1 minimum, plus $7.50 if the file is no longer kept at the courthouse.

Then type the case into **Add/Edit**.

## Finding the completion date and unpaid fees

The portal doesn't have one place that shows when a sentence was completed. Look in:

- **Case Events**, for something like a discharge from probation.
- **Financial Information**, for a balance. If money is still owed, the sentence may not be complete.
- **The PDF beside "Conversion Open."** When the courts changed computer systems in 2020 and 2021, each older case came over with a PDF of its old docket sheet. For a closed case, it may be the only document you can open. Look there for fees still owed and for when the sentence was completed, which may be the day the last fee was paid.

<img src="images/conversion-open.png" alt="The Case Events list on a docket. The oldest event is Conversion Open, with a PDF beside it." width="700">

Here is that PDF for a made-up case. The last payment, on 02/05/16, finished the sentence:

<img src="images/old-docket-sheet.png" alt="An old docket sheet listing a fine and surcharges, a partial payment, and a last payment on 02/05/16 marked Paid in full" width="700">

**Still not sure?**

- Ask the court whether the sentence is complete.
- If there was probation or jail time, call the local [Probation and Parole office][pandp].
- For unpaid fines and surcharges, call AllianceOne, [the court's collection agency][payfine], at 800-858-4506. Have the docket number ready. "CollRef" on an old docket sheet usually means the debt was sent there.
- For restitution, call the [Restitution Unit][restitution] at 802-241-4688, or 800-584-3485 within Vermont.

## If the client can't pay

A judge can waive surcharges in a sealing or expungement case if the person can't pay ([13 V.S.A. § 7282(b)][7282]), and can suspend all or part of a fine ([§ 7178][7178]). To ask, turn on the fee waiver switch on that docket's Notice of Appearance and fill in the amounts. ExpungeVT adds a motion and a sworn statement for the client to sign. This doesn't cover restitution.

**The client doesn't need a notary.** The statement ends with the words that replace one under [4 V.S.A. § 27b][27b]. If a court asks for a notary anyway, check **Notarize fee affidavits** at the top left of the Petitions page. It adds a notary block to every fee statement in the case.

## E-mail consent

The other side has to send the client a copy of everything it files. That comes by mail unless the client agrees to e-mail, and the court's petition form asks them to say yes or no.

ExpungeVT starts with yes. **Uncheck it for a client who doesn't check their e-mail,** because they could miss an objection. The answer is saved with the case. You won't see the box when an attorney has appeared, since the papers go to the attorney.

## Saving a case for later

On the Petitions page, **Save** downloads a case file. [It isn't locked](#keeping-client-information-safe), so be careful where you keep it. To pick up where you left off, open that file in Chrome, click the icon, then **Load Case File**. It replaces the case that's open, so save that one first.

Chrome has to allow this once. Go to `chrome://extensions`, click **Details** on ExpungeVT, and turn on **Allow access to file URLs**.

## Keeping client information safe

- ExpungeVT keeps the case in Chrome, on your computer, and doesn't send it anywhere. It's erased when Chrome restarts, or when you click **Clear All**.
- **Anyone who has a saved case file can open it** and see everything in it. The file is lightly scrambled, but only so the client's name is less likely to come up when someone searches the computer. It has no password. Store it the way you store the rest of the client's file.
- At a clinic, tell clients what you'll do with their documents. Then keep or delete them the way your office's policy says.

---

*ExpungeVT is for Vermont attorneys and people they supervise. This guide is general information, not legal advice, and it can be out of date or wrong. Check the statutes and cases yourself before you rely on it. The [Terms & Conditions](https://codeforbtv.github.io/expunge-vt/extensionDirectory/static/disclaimer.html) have fuller disclaimers, and they cover these pages too.*

[portal]: https://portal.vtcourts.gov/Portal
[records]: https://www.vtcourts.gov/about-vermont-judiciary/records-requests
[pandp]: https://doc.vermont.gov/probation-and-parole-offices
[27b]: https://legislature.vermont.gov/statutes/section/04/001/00027b
[payfine]: https://www.vtcourts.gov/pay-fine
[restitution]: https://www.ccvs.vermont.gov/
[7282]: https://legislature.vermont.gov/statutes/section/13/223/07282
[7178]: https://legislature.vermont.gov/statutes/section/13/223/07178
