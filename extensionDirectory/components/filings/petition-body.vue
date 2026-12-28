<script>
import { storeToRefs } from 'pinia';
import { useDataStore } from '../../store.mjs';
import { ageAt, isDate, isMotorVehicleOffense, laterCounts } from '../../eligibility.mjs';
import { findType } from '../../filing-types.mjs';
import { dateFormatSimple, emailConsent, proSeFromRole } from '../../utils';
import filingFooter from '../filing-footer.vue';
import checkBox from './check-box.vue';
import countDates from './count-dates.vue';
import writeIn from './write-in.vue';

/*
 * Every petition, laid out like the court's own forms: 200-00129 (expunge) and 200-00130 (seal).
 * The questions, their order and most of the wording come from those forms, in
 * clinicDocs/current-as-of-*. Lettered lines after "c" are added where a statute asks for more.
 *
 * What's typed or checked here is kept in `responses` under "<filing id>-<question>". The reasons
 * in question 4 stay under the bare filing id, where earlier versions put them.
 */
export default {
  components: { checkBox, countDates, filingFooter, writeIn },
  props: {
    filing: { type: Object, required: true },
    petitioner: { type: Object, required: true },
  },
  setup() {
    const { settings, saved, responses } = storeToRefs(useDataStore());
    return { settings, saved, responses };
  },
  computed: {
    emailConsent,
    type() {
      return findType(this.filing.type);
    },
    // Keep "§" on the same line as its number
    cite() {
      return this.type.cite.replace(/§ /g, '§\u00a0');
    },
    proSe() {
      return proSeFromRole(this.settings.role);
    },
    // The court's forms are written for someone filing for themselves. With counsel, "I" won't do.
    who() {
      return this.proSe
        ? { I: 'I', my: 'my', am: 'I am', was: 'I was', have: 'I have', hold: 'I hold', ask: 'I ask', meet: 'I meet', believe: 'I believe' }
        : {
            I: 'Defendant',
            my: 'Defendant’s',
            am: 'Defendant is',
            was: 'Defendant was',
            have: 'Defendant has',
            hold: 'Defendant holds',
            ask: 'Defendant asks',
            meet: 'Defendant meets',
            believe: 'Defendant believes',
          };
    },
    offenses() {
      return this.filing.multipleCounts ? 'offenses' : 'offense';
    },
    done() {
      return this.type.relief === 'seal' ? 'sealed' : 'expunged';
    },
    clearing() {
      return this.type.relief === 'seal' ? 'sealing' : 'expungement';
    },
    ages() {
      const ages = this.filing.counts.map((count) => ageAt(count.allegedOffenseDate, this.petitioner.dob));
      if (ages.includes(undefined)) return '';
      const [youngest, oldest] = [Math.min(...ages), Math.max(...ages)];
      return youngest === oldest ? ` (age ${youngest})` : ` (ages ${youngest} to ${oldest})`;
    },
    asksAboutCommercialLicense() {
      return ['SCAdult', 'S1821'].includes(this.type.base) && this.filing.counts.some(isMotorVehicleOffense);
    },
    completed: {
      get() {
        const allDated = this.filing.counts.every((count) => isDate(count.sentenceCompletedDate));
        return this.answer('completed', allDated ? 'yes' : '');
      },
      set(value) {
        this.setAnswer('completed', value);
      },
    },
    // How a case without a conviction ended, read from the docket until someone chooses
    outcome: {
      get() {
        const { counts } = this.filing;
        const all = (pattern) => counts.every((count) => pattern.test(count.offenseDisposition || ''));
        let fromDocket = counts.every((count) => count.isDismissed) ? 'dismissed' : '';
        if (all(/acquit|not guilty/i)) fromDocket = 'acquitted';
        if (all(/no probable cause/i)) fromDocket = 'noProbableCause';
        return this.answer('outcome', fromDocket);
      },
      set(value) {
        this.setAnswer('outcome', value);
      },
    },
    showLater: {
      get() {
        return !this.answer('hideLater', false);
      },
      set(value) {
        this.setAnswer('hideLater', !value);
      },
    },
    later() {
      return laterCounts(this.filing.counts, this.saved.counts);
    },
    reasons: {
      get() {
        return this.responses[this.filing.id] || '';
      },
      set(value) {
        this.responses[this.filing.id] = value;
      },
    },
    priorLawBasis: {
      get() {
        return this.answer('priorLaw', this.usualPriorLawBasis);
      },
      set(value) {
        this.setAnswer('priorLaw', value);
      },
    },
    usualPriorLawBasis() {
      const section = this.type.base === 'ExC' ? '7602' : '7603';
      // Expungement began on July 1, 2012, so only say it was the law at the time if it was
      const lawAtTheTime = this.filing.counts.every(
        (count) => isDate(count.dispositionDate) && count.dispositionDate >= '2012-07-01'
      );
      const when = lawAtTheTime
        ? 'When this case was decided, and until July 1, 2025,'
        : 'Until July 1, 2025,';
      return (
        `${when} 13 V.S.A. §\u00a0${section} allowed a person to petition to expunge this record. ` +
        '2025, No. 60 then amended that section. The amendment of a statute does not affect any right or privilege ' +
        'acquired or accrued before the amendment took effect. 1 V.S.A. §\u00a0214(b)(2). ' +
        `${this.who.ask} the Court to decide this petition under the law as it read before July 1, 2025.`
      );
    },
  },
  methods: {
    dateFormatSimple,
    answer(question, otherwise = '') {
      const answer = this.responses[`${this.filing.id}-${question}`];
      return answer === undefined ? otherwise : answer;
    },
    setAnswer(question, value) {
      this.responses[`${this.filing.id}-${question}`] = value;
    },
    yearOf(count) {
      return isDate(count.allegedOffenseDate) ? count.allegedOffenseDate.slice(0, 4) : '';
    },
    dateOrBlank(value) {
      return isDate(value) ? dateFormatSimple(value) : '';
    },
    // For the "Date of Conviction" column. A later charge may not have ended in one.
    convictionOrOutcome(count) {
      if (count.isDismissed) return count.offenseDisposition || 'Dismissed';
      return this.dateOrBlank(count.dispositionDate) || count.offenseDisposition || 'Pending';
    },
  },
};
</script>

<template>
  <div class="filing-body court-form">
    <p v-if="type.base === 'ExNCrim'">
      A person may file a petition with the court requesting expungement of a criminal history record
      related to a conviction if the person was convicted of an offense for which the underlying
      conduct is no longer prohibited by law or designated as a criminal offense.
    </p>
    <p>
      The above-named Defendant<template v-if="!proSe">, through counsel {{ settings.attorney }},</template>
      hereby requests that the Court order that Defendant’s criminal history record for the
      {{ offenses }} below be {{ done }}, pursuant to {{ cite }}. As grounds for the request,
      Defendant hereby states as follows:
    </p>

    <ol class="court-form__questions">
      <li>
        <b>Charges:</b> {{ who.am }} requesting that the criminal records for the following
        {{ offenses }} be {{ done }}:
        <table class="form-table">
          <thead>
            <tr>
              <th scope="col" class="form-table__number"></th>
              <th scope="col">Description of Offense</th>
              <th scope="col" class="form-table__short">Year</th>
              <th scope="col" class="form-table__short">Docket Number</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(count, index) in filing.counts" :key="count.uid" class="count-item">
              <td class="form-table__number">{{ index + 1 }}.</td>
              <td class="count-item__description">
                <span class="no-visible">{{ count.description }}</span>
                <textarea
                  rows="1"
                  class="no-print count-item__textarea"
                  v-model="count.description"
                ></textarea>
              </td>
              <td class="form-table__short">{{ yearOf(count) }}</td>
              <td class="form-table__short">{{ filing.caseNum }}</td>
            </tr>
          </tbody>
        </table>
      </li>

      <li>
        <b>Record of Convictions:</b>

        <!-- The case ended in a conviction -->
        <template v-if="type.convicted">
          <p>
            <check-box fixed
              ><template v-if="type.base === 'ExDef'">{{ who.I }} received a deferred sentence for the {{ offenses }}.</template
              ><template v-else>{{ who.was }} convicted of the {{ offenses }}.</template></check-box
            >
          </p>
          <ol type="a">
            <li>
              Date of {{ type.base === 'ExDef' ? 'deferred sentence' : 'conviction' }}:
              <count-dates :counts="filing.counts" field="dispositionDate"></count-dates>
            </li>
            <li>
              <template v-if="type.base === 'ExDef'"
                >{{ who.I }} fulfilled the terms of probation and of the deferred sentence agreement:</template
              ><template v-else
                >{{ who.I }} completed all of the terms and conditions of {{ who.my }} sentence, including
                any probation:</template
              >
              <div class="court-form__answers">
                <span>
                  <check-box v-model="completed" value="yes">Yes – Date of Completion:</check-box>
                  <count-dates :counts="filing.counts" field="sentenceCompletedDate"></count-dates>
                </span>
                <check-box v-model="completed" value="no">No</check-box>
              </div>
            </li>
            <li>
              Any restitution ordered by the Court has been paid:
              <div class="court-form__answers">
                <check-box v-model="responses[filing.id + '-restitution']" value="yes">Yes</check-box>
                <check-box v-model="responses[filing.id + '-restitution']" value="no">No</check-box>
                <check-box v-model="responses[filing.id + '-restitution']" value="none"
                  >Restitution was not ordered</check-box
                >
              </div>
            </li>
            <li v-if="type.base === 'ExNCrim'">
              The {{ offenses }} {{ filing.multipleCounts ? 'are' : 'is' }} no longer prohibited by law:
              <div class="court-form__answers">
                <check-box
                  :model-value="answer('noLongerCrime', 'yes')"
                  @update:model-value="setAnswer('noLongerCrime', $event)"
                  value="yes"
                  >Yes</check-box
                >
                <check-box
                  :model-value="answer('noLongerCrime', 'yes')"
                  @update:model-value="setAnswer('noLongerCrime', $event)"
                  value="no"
                  >No</check-box
                >
              </div>
            </li>
            <li v-if="type.base === 'S1821'">
              {{ who.was }} between 18 and 21 years of age at the time of the {{ offenses }}{{ ages }}.
            </li>
            <template v-if="type.base === 'SC'">
              <li>{{ who.was }} under 25 years of age at the time of the {{ offenses }}{{ ages }}.</li>
              <li>
                <check-box v-model="responses[filing.id + '-noListedCrime']"
                  >{{ who.have }} not been convicted of a listed crime (13 V.S.A. §&nbsp;5301), or adjudicated
                  delinquent for one, in the last 10 years, and no new proceeding seeking one is
                  pending.</check-box
                >
              </li>
            </template>
            <li v-if="asksAboutCommercialLicense">
              {{ who.hold }} a commercial driver’s license or permit:
              <div class="court-form__answers">
                <check-box v-model="responses[filing.id + '-commercialLicense']" value="yes">Yes</check-box>
                <check-box v-model="responses[filing.id + '-commercialLicense']" value="no">No</check-box>
              </div>
            </li>
            <li v-if="type.base === 'ExC'">
              {{ who.meet }} the conditions that the prior law set for expungement:
              <p>
                <check-box v-model="responses[filing.id + '-priorLawTest']" value="fiveYears"
                  >At least five years have passed since {{ who.I }} completed the sentence, and
                  {{ who.have }} not been convicted of a crime arising out of a new incident since this
                  conviction. Former 13 V.S.A. §&nbsp;7602(b)(1).</check-box
                >
              </p>
              <p>
                <check-box v-model="responses[filing.id + '-priorLawTest']" value="tenYears"
                  >At least ten years have passed since {{ who.I }} completed the sentence, and
                  {{ who.have }} not been convicted of a felony in the last seven years or a misdemeanor
                  in the last five. Former 13 V.S.A. §&nbsp;7602(c)(1).</check-box
                >
              </p>
            </li>
          </ol>
        </template>

        <!-- The case went to diversion -->
        <template v-else-if="type.base === 'ExDiv'">
          <p>
            <check-box fixed>{{ who.I }} completed adult diversion for the {{ offenses }}.</check-box>
          </p>
          <ol type="a">
            <li>
              Date diversion was completed:
              <count-dates :counts="filing.counts" field="sentenceCompletedDate"></count-dates>
            </li>
            <li>
              <check-box v-model="responses[filing.id + '-noNewConviction']"
                >{{ who.was }} not convicted of a felony or misdemeanor in the two years after completing
                diversion, and no proceeding seeking such a conviction is pending.</check-box
              >
            </li>
            <li>
              <check-box v-model="responses[filing.id + '-noRestitutionOwed']"
                >{{ who.I }} {{ proSe ? 'do' : 'does' }} not owe restitution related to the case.</check-box
              >
            </li>
          </ol>
        </template>

        <!-- The case ended some other way without a conviction -->
        <template v-else>
          <p><check-box fixed>{{ who.was }} not convicted of the {{ offenses }} listed above.</check-box></p>
          <div class="court-form__choices">
            <p>
              <check-box v-model="outcome" value="neverCharged"
                >{{ who.was }} cited or arrested, but a charge was never filed with the Court.</check-box
              >
              <span :class="{ 'no-print': outcome !== 'neverCharged' }">
                Arrested or cited by:
                <span class="no-visible" :class="{ 'blank-line': !answer('agency') }">{{ answer('agency') }}</span>
                <input
                  class="no-print"
                  v-model="responses[filing.id + '-agency']"
                  placeholder="Police department or agency"
                />
              </span>
            </p>
            <p>
              <check-box v-model="outcome" value="noProbableCause"
                >A charge was filed, but the Court did not find probable cause.</check-box
              >
            </p>
            <p>
              <check-box v-model="outcome" value="dismissed"
                >A charge was filed and later dismissed.</check-box
              >
            </p>
            <p><check-box v-model="outcome" value="acquitted">{{ who.was }} acquitted.</check-box></p>
            <p v-if="outcome !== 'neverCharged'">
              Date the case ended:
              <count-dates :counts="filing.counts" field="dispositionDate"></count-dates>
            </p>
          </div>
        </template>
      </li>

      <li class="court-form__option no-print">
        <label>
          <input type="checkbox" v-model="showLater" />
          Show later charges and convictions on this petition
        </label>
      </li>
      <li v-if="showLater">
        <div class="court-form__heading">
          New charges or convictions since the date of the offense listed in question 1:
        </div>
        <table class="form-table form-table--later">
          <thead>
            <tr>
              <th scope="col">Offense</th>
              <th scope="col" class="form-table__short">Date of Offense</th>
              <th scope="col" class="form-table__short">Date of Charge</th>
              <th scope="col" class="form-table__short">Date of Conviction</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="count in later" :key="count.uid">
              <td>{{ count.description }}</td>
              <td class="form-table__short">{{ dateOrBlank(count.allegedOffenseDate) }}</td>
              <td class="form-table__short">{{ dateOrBlank(count.arrestCitationDate) }}</td>
              <td class="form-table__short">{{ convictionOrOutcome(count) }}</td>
            </tr>
            <template v-if="later.length === 0">
              <tr v-if="answer('noneLater')">
                <td colspan="4">None</td>
              </tr>
              <template v-else>
                <tr v-for="n in 3" :key="n" class="form-table__blank">
                  <td v-for="column in 4" :key="column">&nbsp;</td>
                </tr>
              </template>
            </template>
          </tbody>
        </table>
        <p v-if="later.length === 0" class="no-print">
          <check-box v-model="responses[filing.id + '-noneLater']"
            >There are none. (Otherwise this prints blank lines. Only dockets loaded here are listed.)</check-box
          >
        </p>
      </li>

      <li v-if="type.base === 'ExDef'">
        The record of a deferred sentence is to be expunged when the person is discharged from probation,
        absent a finding of good cause by the court. 13 V.S.A. §&nbsp;7041(e). {{ who.ask }} the Court to issue
        that order.
        <write-in v-model="reasons" :blank-lines="0" placeholder="Other facts for the Court (optional)"></write-in>
      </li>
      <li v-else-if="type.base === 'ExDiv'">
        The record of a completed diversion is to be expunged once two years have passed and the conditions
        above are met. 3 V.S.A. §&nbsp;164(f)(5), (9). {{ who.ask }} the Court to issue that order.
        <write-in v-model="reasons" :blank-lines="0" placeholder="Other facts for the Court (optional)"></write-in>
      </li>
      <li v-else>
        <template v-if="type.base === 'SC'"
          >{{ who.have }} been rehabilitated, as shown by the following:</template
        ><template v-else
          >{{ who.believe }} that {{ clearing }} of {{ who.my }} criminal history is in the interests of
          justice because:</template
        >
        <template v-if="type.base === 'ExNC'">
          <p :class="{ 'no-print': !answer('shouldHaveBeenExpunged') }">
            <check-box v-model="responses[filing.id + '-shouldHaveBeenExpunged']"
              >The case ended in an acquittal or a dismissal with prejudice between July 1, 2018 and June 30,
              2025. The law then directed the Court to expunge the record unless a party objected, and the
              record was not expunged. Former 13 V.S.A. §&nbsp;7603(e).</check-box
            >
          </p>
          <p :class="{ 'no-print': !answer('partOfDeal') }">
            <check-box v-model="responses[filing.id + '-partOfDeal']"
              >The charge was dismissed as part of a plea agreement made while the prior law was in
              effect.</check-box
            >
          </p>
        </template>
        <p v-if="type.base === 'ExC'" :class="{ 'no-print': !answer('pleaUnderPriorLaw') }">
          <check-box v-model="responses[filing.id + '-pleaUnderPriorLaw']"
            >The {{ filing.multipleCounts ? 'convictions' : 'conviction' }} came from a plea entered while the
            prior law was in effect.</check-box
          >
        </p>
        <write-in v-model="reasons"></write-in>
      </li>

      <li v-if="type.priorLaw">
        <div class="court-form__heading"><b>Prior law:</b></div>
        <write-in v-model="priorLawBasis"></write-in>
      </li>

      <li>
        If the petition is granted, the court will send a copy of the order to the defendant, the
        defendant’s attorney, the prosecuting attorney’s office, the Vermont Crime Information Center, the
        arresting agency, the Restitution Unit of the Vermont Center for Crime Victim Services, and the
        Department of Motor Vehicles if pertaining to a motor vehicle charge. Other state entities the
        court should notify (agency name and address):
        <write-in v-model="responses[filing.id + '-agencies']" :blank-lines="2"></write-in>
      </li>
    </ol>

    <div v-if="proSe" class="court-form__consent">
      <p><b>Documents from Other Parties in the Case</b></p>
      <p>
        I understand that the other parties in the case are required to provide me with a copy of all
        documents they file with the court. If I consent, the other parties may send me documents by email
        instead of by mail. I consent to receive documents from the other parties at the email provided
        below:
        <span class="court-form__yes-no">
          <check-box v-model="emailConsent" :value="true">YES</check-box>
          <check-box :model-value="!emailConsent" @update:model-value="emailConsent = false"
            >NO</check-box
          >
        </span>
      </p>
    </div>

    <div class="filing-closing">
      <div class="filing-closing__signature-area">
        <div class="filing-closing__date-box court-form__date"><p>Date of Signature</p></div>
        <div class="filing-closing__signature-box">
          <template v-if="proSe">
            <p>Signature of Defendant</p>
            <p class="court-form__name">{{ petitioner.name }}</p>
            <p
              v-if="petitioner.address"
              class="filing-closing__petitioner-address"
              v-html="petitioner.address"
            ></p>
            <p v-else>Address: <span class="blank-line blank-line--long"></span></p>
            <p>
              Phone: <template v-if="responses.phone">{{ responses.phone }}</template
              ><span v-else class="blank-line"></span>
            </p>
            <p>
              Email: <template v-if="petitioner.email">{{ petitioner.email }}</template
              ><span v-else class="blank-line blank-line--long"></span>
            </p>
          </template>
          <template v-else>
            <p>Signature of Attorney for Defendant</p>
            <p class="court-form__name">{{ settings.attorney }}</p>
            <p class="write-in__text">{{ settings.attorneyAddress }}</p>
            <p>Phone: {{ settings.attorneyPhone }}</p>
          </template>
        </div>
      </div>
      <p class="court-form__copy">cc: State’s Attorney or Attorney General’s Office</p>
      <filing-footer :stipulated="filing.isStipulated"></filing-footer>
    </div>
  </div>
</template>
