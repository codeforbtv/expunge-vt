/*
 * Made-up people and dockets, for trying ExpungeVT before getting a login for the court's portal.
 * pages.mjs turns each docket into a page that "Add From Page" can read, and lists them all.
 *
 * Everyone here is invented. Never base one on a real case, not even with the names taken out:
 * the dates, amounts and charges can still point to someone. Case numbers are higher than any the
 * courts have used, and Sampletown isn't a real place.
 *
 * For each docket:
 *  - oldSheet:  entries for the docket sheet from the court's old computer system. On the portal it's
 *               a PDF beside "Conversion Open", and often the only place that shows the last payment.
 *  - completed: when the sentence was finished. The person preparing the petition types it in.
 *  - file:      the suggested petition for each count, by its code in filing-types.mjs (X: none)
 * The tests check that each suggestion fits the law's waiting periods and age limits.
 */
const charges = (offenseDate, filedDate, ...list) =>
  list.map(([description, statute, degree = 'MIS']) => ({
    description,
    statute,
    degree,
    offenseDate,
    filedDate,
  }));

const disorderly = ['DISORDERLY CONDUCT', '13 VSA 1026(a)(1)'];
const trespass = ['UNLAWFUL TRESPASS', '13 VSA 3705(a)'];
const mischief = ['UNLAWFUL MISCHIEF-$250 OR LESS', '13 VSA 3701(c)'];
const assault = ['SIMPLE ASSAULT', '13 VSA 1023(a)(1)'];
const larceny = ['PETIT LARCENY-$900 OR LESS', '13 VSA 2502'];
const retailTheft = ['RETAIL THEFT-$900 OR LESS', '13 VSA 2575'];

export const people = [
  {
    name: 'Samplewood, Avery',
    dob: '03/14/1986',
    situation: 'Start here: a plea deal and an old fine',
    lesson: [
      'Avery has two dockets. Open each one and click Add From Page. ExpungeVT keeps them together under one name, and each docket gets its own petition.',
      'The first docket ended in a deal: one conviction, and one charge dismissed. Those need different petitions.',
      'The Washington docket came over from the court’s old computer system. To find out when the fine was paid, open the PDF beside “Conversion Open”. The last payment finished the sentence. On real dockets, look there for unpaid fees too.',
      'Both sentences were finished more than three years ago, which is the wait for a misdemeanor (13 V.S.A. § 7602(c)).',
    ],
    dockets: [
      {
        caseNumber: '9101-5-12 Cncr',
        county: 'Chittenden',
        counts: charges('05/12/2012', '05/15/2012', disorderly, trespass),
        pleas: [{ date: '08/16/2012', counts: { 1: 'Guilty' } }],
        dispositions: [
          { date: '08/16/2012', counts: { 1: 'Guilty' } },
          { date: '08/16/2012', counts: { 2: 'Dismissed by State' } },
        ],
        sentences: [
          {
            date: '08/16/2012',
            counts: [1],
            terms: '30 to 60 days, all suspended. Probation for one year.',
          },
        ],
        events: [
          ['05/15/2012', 'Information Filed'],
          ['06/07/2012', 'Arraignment', 'Not guilty pleas entered'],
          [
            '08/16/2012',
            'Change of Plea and Sentencing',
            'Plea agreement: guilty to count 1, count 2 dismissed',
          ],
          ['08/20/2013', 'Discharged from Probation', 'All conditions met'],
        ],
        assessed: '147.00',
        balance: '0.00',
        completed: '2013-08-20',
        file: ['SCAdult', 'SNC'],
      },
      {
        caseNumber: '9417-10-15 Wncr',
        county: 'Washington',
        counts: charges('10/03/2015', '10/08/2015', retailTheft),
        pleas: [{ date: '11/19/2015', counts: { 1: 'Guilty' } }],
        dispositions: [{ date: '11/19/2015', counts: { 1: 'Guilty' } }],
        sentences: [
          { date: '11/19/2015', counts: [1], terms: 'Fine of $200.00.' },
        ],
        events: [
          ['10/08/2015', 'Conversion Open'],
          ['11/19/2015', 'First Hearing Held', 'Hearing Type: Arraignment'],
          ['11/19/2015', 'Guilty Plea'],
          ['11/19/2015', 'Conversion Status', 'Case Status Disposed'],
        ],
        oldSheet: [
          ['10/08/15', 'Information filed.'],
          ['11/19/15', 'Arraignment. Plea of guilty entered and accepted.'],
          [
            '11/19/15',
            'Sentence: fine of $200.00 and surcharges of $147.00, to be paid by 02/19/16.',
          ],
          ['12/18/15', 'Payment received, $150.00. Balance $197.00.'],
          ['02/05/16', 'Payment received, $197.00. Balance $0.00. Paid in full.'],
        ],
        assessed: '347.00',
        balance: '0.00',
        completed: '2016-02-05',
        file: ['SCAdult'],
      },
    ],
  },
  {
    name: 'Mockingbird, Blake',
    dob: '11/28/1979',
    situation: 'A first DUI',
    lesson: [
      'A misdemeanor DUI can be sealed ten years after the sentence is finished (13 V.S.A. § 7602(e)). There is a $90 filing fee (32 V.S.A. § 1431(e)), and it is not open to anyone who holds a commercial driver’s license or permit.',
      'The negligent operation charge was dismissed, so it goes on its own petition, with no wait.',
    ],
    dockets: [
      {
        caseNumber: '9230-7-13 Rdcr',
        county: 'Rutland',
        counts: charges(
          '07/05/2013',
          '07/11/2013',
          ['DUI #1-INFLUENCE', '23 VSA 1201(a)(2)'],
          ['NEGLIGENT OPERATION', '23 VSA 1091(a)']
        ),
        pleas: [{ date: '10/21/2013', counts: { 1: 'Guilty' } }],
        dispositions: [
          {
            date: '10/21/2013',
            counts: { 1: 'Guilty', 2: 'Dismissed by State' },
          },
        ],
        sentences: [
          {
            date: '10/21/2013',
            counts: [1],
            terms: 'Fine of $500.00. Probation for one year.',
          },
        ],
        events: [
          ['07/11/2013', 'Information Filed'],
          ['07/22/2013', 'Arraignment', 'Not guilty pleas entered'],
          [
            '10/21/2013',
            'Change of Plea and Sentencing',
            'Plea agreement: guilty to count 1, count 2 dismissed',
          ],
          ['03/14/2014', 'Fine and Surcharges Paid in Full'],
          ['10/27/2014', 'Discharged from Probation', 'All conditions met'],
        ],
        assessed: '957.00',
        balance: '0.00',
        completed: '2014-10-27',
        file: ['SCAdult', 'SNC'],
      },
    ],
  },
  {
    name: 'Placeholder, Casey',
    dob: '08/02/1983',
    situation: 'A felony, with restitution still owed',
    lesson: [
      'Grand larceny is on the list of felonies that can be sealed (13 V.S.A. § 7601(5)). The wait is seven years (13 V.S.A. § 7602(d)), and it is over.',
      'The docket still shows $350 owed. Restitution has to be paid in full before the court can seal (13 V.S.A. § 7602(d)(2)), so draft the petition now and file it once the balance is zero.',
    ],
    dockets: [
      {
        caseNumber: '9308-2-14 Wrcr',
        county: 'Windsor',
        counts: charges('02/08/2014', '02/13/2014', [
          'GRAND LARCENY-OVER $900',
          '13 VSA 2501',
          'FEL',
        ]),
        pleas: [{ date: '06/17/2014', counts: { 1: 'Guilty' } }],
        dispositions: [{ date: '06/17/2014', counts: { 1: 'Guilty' } }],
        sentences: [
          {
            date: '06/17/2014',
            counts: [1],
            terms:
              'One to three years, all suspended. Probation for three years. Restitution of $1,100.00.',
          },
        ],
        events: [
          ['02/13/2014', 'Information Filed'],
          ['02/25/2014', 'Arraignment', 'Not guilty plea entered'],
          ['06/17/2014', 'Change of Plea and Sentencing'],
          [
            '06/20/2017',
            'Discharged from Probation',
            'Restitution continues as a civil judgment',
          ],
        ],
        assessed: '1,247.00',
        balance: '350.00',
        completed: '2017-06-20',
        file: ['SCAdult'],
      },
    ],
  },
  {
    name: 'Fictional, Drew',
    dob: '01/19/1995',
    situation: 'Dismissed with prejudice, and never cleared',
    lesson: [
      'Both charges were dismissed with prejudice in 2022. The law at the time told the court to expunge a case like this within 60 days unless someone objected (former 13 V.S.A. § 7603(e)). That never happened.',
      'Since July 1, 2025 the law offers sealing instead, and a petition to seal can be filed at any time (13 V.S.A. § 7603(g)).',
      'An attorney who wants to ask for the expungement that was due in 2022 can turn on “Offer prior-law expungement” in the settings, then choose Expunge Non-Conviction (prior law). Whether the old law still applies is unsettled.',
    ],
    dockets: [
      {
        caseNumber: '22-CR-90342',
        county: 'Addison',
        counts: charges('03/19/2022', '03/24/2022', assault, mischief),
        dispositions: [
          {
            date: '10/06/2022',
            counts: {
              1: 'Dismissed by State With Prejudice',
              2: 'Dismissed by State With Prejudice',
            },
          },
        ],
        events: [
          ['03/24/2022', 'Information Filed'],
          ['04/11/2022', 'Arraignment', 'Not guilty pleas entered'],
          ['10/06/2022', 'Notice of Dismissal', 'All counts, with prejudice'],
        ],
        file: ['SNC', 'SNC'],
      },
    ],
  },
  {
    name: 'Makebelieve, Emerson',
    dob: '06/07/1991',
    situation: 'A deferred sentence',
    lesson: [
      'The plea was guilty, but the sentence was deferred. When someone finishes the agreement, the court strikes the conviction and is supposed to expunge the record on its own, once any restitution is paid (13 V.S.A. § 7041(e)).',
      'This docket is still here years later, so ask for it. This is one of the cases that is still expunged, not sealed.',
    ],
    dockets: [
      {
        caseNumber: '9522-3-17 Bncr',
        county: 'Bennington',
        counts: charges('03/04/2017', '03/09/2017', larceny),
        pleas: [{ date: '05/25/2017', counts: { 1: 'Guilty' } }],
        dispositions: [{ date: '05/25/2017', counts: { 1: 'Guilty' } }],
        sentences: [
          {
            date: '05/25/2017',
            kind: 'Deferred Sentence',
            counts: [1],
            terms: 'Sentence deferred for one year, with probation.',
          },
        ],
        events: [
          ['03/09/2017', 'Information Filed'],
          ['03/27/2017', 'Arraignment', 'Not guilty plea entered'],
          ['05/25/2017', 'Change of Plea', 'Deferred sentence agreement filed'],
          [
            '05/29/2018',
            'Deferred Sentence Completed',
            'Discharged from probation. Adjudication of guilt stricken',
          ],
        ],
        assessed: '147.00',
        balance: '0.00',
        completed: '2018-05-29',
        file: ['ExDef'],
      },
    ],
  },
  {
    name: 'Pretend, Finley',
    dob: '11/02/1996',
    situation: 'Nineteen at the time',
    lesson: [
      'For a qualifying crime committed at ages 18 to 21, the wait is only 30 days after the sentence is finished (13 V.S.A. § 7609).',
      'ExpungeVT shows the age at the offense beside each count, so look for it.',
    ],
    dockets: [
      {
        caseNumber: '9611-8-16 Frcr',
        county: 'Franklin',
        counts: charges('08/06/2016', '08/11/2016', mischief),
        pleas: [{ date: '09/26/2016', counts: { 1: 'Nolo Contendere' } }],
        dispositions: [{ date: '09/26/2016', counts: { 1: 'Guilty' } }],
        sentences: [
          {
            date: '09/26/2016',
            counts: [1],
            terms: 'Probation for six months, with 25 hours of community service.',
          },
        ],
        events: [
          ['08/11/2016', 'Information Filed'],
          ['09/26/2016', 'Arraignment', 'No contest plea entered and accepted'],
          ['03/27/2017', 'Discharged from Probation', 'All conditions met'],
        ],
        assessed: '147.00',
        balance: '0.00',
        completed: '2017-03-27',
        file: ['S1821'],
      },
    ],
  },
  {
    name: 'Storybook, Gray',
    dob: '02/11/1987',
    situation: 'No longer a crime',
    lesson: [
      'The affidavit says three grams of marijuana. An adult of 21 or over can have that now (18 V.S.A. § 4230a), so the conviction can be expunged, not just sealed (13 V.S.A. § 7602(a)(1)).',
      'The court was supposed to clear these old possession cases on its own by January 1, 2022 (Act 167 of 2020, § 31). File this if one was missed.',
    ],
    dockets: [
      {
        caseNumber: '9705-6-11 Oecr',
        county: 'Orange',
        counts: charges('06/18/2011', '06/23/2011', [
          'MARIJUANA POSSESSION',
          '18 VSA 4230(a)(1)',
        ]),
        pleas: [{ date: '07/27/2011', counts: { 1: 'Guilty' } }],
        dispositions: [{ date: '07/27/2011', counts: { 1: 'Guilty' } }],
        sentences: [
          { date: '07/27/2011', counts: [1], terms: 'Fine of $150.00.' },
        ],
        events: [
          [
            '06/23/2011',
            'Information Filed',
            'Affidavit of probable cause: 3 grams',
          ],
          ['07/27/2011', 'Arraignment', 'Guilty plea entered and accepted'],
          ['08/31/2011', 'Fine and Surcharges Paid in Full'],
        ],
        assessed: '267.00',
        balance: '0.00',
        completed: '2011-08-31',
        file: ['ExNCrim'],
      },
    ],
  },
  {
    name: 'Testcase, Harper',
    dob: '04/23/1998',
    situation: 'Diversion',
    lesson: [
      'The charge was dismissed after Harper finished diversion. Two years after that, the court is supposed to expunge the record on its own, if there is no new conviction and no restitution owed (3 V.S.A. § 164(f)(5)). File this if it did not.',
      'For the date, use the day diversion was completed, not the day of the dismissal.',
    ],
    dockets: [
      {
        caseNumber: '9814-1-19 Lecr',
        county: 'Lamoille',
        counts: charges('01/05/2019', '01/10/2019', retailTheft),
        dispositions: [
          { date: '07/25/2019', counts: { 1: 'Dismissed by State' } },
        ],
        events: [
          ['01/10/2019', 'Information Filed'],
          ['01/30/2019', 'Arraignment', 'Referred to court diversion'],
          ['07/18/2019', 'Diversion Completed'],
          ['07/25/2019', 'Notice of Dismissal'],
        ],
        completed: '2019-07-18',
        file: ['ExDiv'],
      },
    ],
  },
  {
    name: 'Nobody, Indigo',
    dob: '05/30/1982',
    situation: 'Six counts, and a new charge',
    lesson: [
      'Choose a petition for each count. The four dismissed charges share one petition, because they are on the same docket.',
      'Impeding an officer is a felony that is not on the list of felonies that can be sealed (13 V.S.A. § 7601(4)), so there is nothing to file on that count. Because it stays, the case file stays open to the public even after the rest is sealed (13 V.S.A. § 7607(d)).',
      'The second docket is a new charge that has not been decided. The court cannot act on any of these petitions until it is (13 V.S.A. § 7604).',
    ],
    dockets: [
      {
        caseNumber: '9902-12-09 Oscr',
        county: 'Orleans',
        counts: [
          ...charges('11/27/2009', '12/07/2009', larceny, trespass, mischief),
          ...charges(
            '12/04/2009',
            '12/07/2009',
            ['IMPEDING A PUBLIC OFFICER', '13 VSA 3001(a)', 'FEL'],
            disorderly,
            assault
          ),
        ],
        pleas: [{ date: '03/15/2010', counts: { 1: 'Guilty', 4: 'Guilty' } }],
        dispositions: [
          {
            date: '03/15/2010',
            counts: {
              1: 'Guilty',
              2: 'Dismissed by State',
              3: 'Dismissed by State',
              4: 'Guilty',
              5: 'Dismissed by State',
              6: 'Dismissed by State',
            },
          },
        ],
        sentences: [
          {
            date: '03/15/2010',
            counts: [1, 4],
            terms: 'Six to twelve months, all suspended. Probation for two years.',
          },
        ],
        events: [
          ['12/07/2009', 'Information Filed'],
          ['12/21/2009', 'Arraignment', 'Not guilty pleas entered'],
          [
            '03/15/2010',
            'Change of Plea and Sentencing',
            'Plea agreement: guilty to counts 1 and 4, the rest dismissed',
          ],
          ['03/19/2012', 'Discharged from Probation', 'All conditions met'],
        ],
        assessed: '294.00',
        balance: '0.00',
        completed: '2012-03-19',
        file: ['SCAdult', 'SNC', 'SNC', 'X', 'SNC', 'SNC'],
      },
      {
        caseNumber: '26-CR-90456',
        county: 'Orleans',
        open: true,
        counts: charges('11/14/2026', '11/19/2026', disorderly),
        events: [
          ['11/19/2026', 'Information Filed'],
          ['12/07/2026', 'Arraignment', 'Not guilty plea entered'],
        ],
        file: ['X'],
      },
    ],
  },
];

export const iso = (date) => date.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2');

/** What ExpungeVT reads from a docket, count by count. The tests check it against what "Add From Page" saves. */
export const countsOn = ({ caseNumber, county, counts, pleas = [], dispositions = [], sentences = [], balance }) =>
  counts.map((count, i) => {
    const n = i + 1;
    const decision = dispositions.map((d) => d.counts[n]).find(Boolean);
    const plea = pleas.map((p) => p.counts[n]).find(Boolean);
    const deferred = sentences.some((s) => s.kind === 'Deferred Sentence' && s.counts.includes(n));
    const [titleNum, , sectionNum] = count.statute.split(' ');
    return {
      countNum: n,
      docketNum: caseNumber.split(' ')[0],
      county,
      description: count.description,
      titleNum,
      sectionNum,
      offenseClass: count.degree.toLowerCase(),
      allegedOffenseDate: iso(count.offenseDate),
      arrestCitationDate: iso(count.filedDate),
      ...(decision && {
        offenseDisposition: (decision === 'Guilty' ? `Plea: ${plea}` : decision) + (deferred ? ' (Deferred Sentence)' : ''),
        dispositionDate: iso(dispositions[0].date),
        isDismissed: decision.startsWith('Dismissed'),
      }),
      ...(balance && { outstandingPayment: parseFloat(balance) > 0 }),
    };
  });

/** The first person's case with the suggested petitions chosen, for the guide's "Sample petitions" button. */
export function sampleCase() {
  const [{ name, dob, dockets }] = people;
  return {
    saved: {
      defName: name.split(', ').reverse().join(' '),
      defDOB: iso(dob),
      defAddress: '100 Practice Lane\nSampletown, VT  05000',
      defEmail: 'avery@example.com',
      counts: dockets.flatMap((docket) =>
        countsOn(docket).map((count, i) => ({
          ...count,
          docketSheetNum: docket.caseNumber,
          uid: `${docket.caseNumber} ${i}`,
          guid: `${docket.caseNumber} ${i}`,
          filingType: docket.file[i],
          sentenceCompletedDate: docket.completed,
        }))
      ),
    },
    responses: { phone: '802-555-0100' },
  };
}
