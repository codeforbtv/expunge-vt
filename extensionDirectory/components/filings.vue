<script>
import $ from 'jquery';
import dayjs from 'dayjs';
import 'bootstrap';
import 'bootstrap4-toggle';
import { nextTick, toRaw } from 'vue';
import checkoutOffenseRow from './checkout-offense-row.vue';
import docketCaption from './docket-caption.vue';
import filingDatedCity from './filing-dated-city.vue';
import filingNav from './filing-nav.vue';
import filingNotes from './filing-notes.vue';
import pageBar from './page-bar.vue';
import noaBody from './filings/noa-body.vue';
import feeWaiverBody from './filings/fee-waiver-body.vue';
import feeWaiverAffidavitBody from './filings/fee-waiver-affidavit-body.vue';
import petitionBody from './filings/petition-body.vue';
import { storeToRefs } from 'pinia';

import {
  confirmClearData,
  confirmDeleteCount,
  createFilingsFromCounts,
  csvData,
  countyCodeFromCounty,
  dateFormatSimple,
  detectChangesInChromeStorage,
  devLog,
  getError,
  handlePrintMacro,
  initScrollDetection,
  initTextAreaAutoExpand,
  initSmoothScroll,
  linesBreaksFromArray,
  loadAll,
  loadOnlineFile,
  loadSettings,
  lowercase,
  maxDate,
  nl2br,
  openManagePage,
  openPetitionsPage,
  pluralize,
  proSeFromRole,
  saveCounts,
  saveHtml,
  saveResponses,
  saveSettings,
  setInitialExpandForTextAreas,
  sinceNow,
  slugify,
  stringAgeInYearsAtDate,
  toCountyCode,
  todayDate,
  uppercase,
} from '../utils';

import {
  findType,
  isFileable,
  isStipulated,
  petitionTypes,
} from '../filing-types.mjs';
import { sampleCase } from '../practice/cases.mjs';
import { useDataStore } from '../store.mjs';

/*
 * The guide's "Sample petitions" button opens this page as filings.html?sample. It shows a made-up
 * case instead of the one that's open. It never saves anything, so it can't touch a real case.
 */
const isSample = new URLSearchParams(location.search).has('sample');

export default {
  // el: '#filing-app',
  components: {
    checkoutOffenseRow,
    docketCaption,
    filingDatedCity,
    filingNav,
    filingNotes,
    pageBar,
    noaBody,
    feeWaiverBody,
    feeWaiverAffidavitBody,
    petitionBody,
  },
  data() {
    return ({
      settings,
      saved,
      responses,
      fees,
      fines,
      countiesContact,
      popupHeadline,
      roleCoverLetterText,
      stipDef,
    } = storeToRefs(useDataStore()));
  },
  watch: {
    responses: {
      handler() {
        this.saveResponses();
      },
      deep: true,
    },
    settings: {
      handler() {
        this.saveSettings();
        //this.$nextTick(function () {
        //vanilla js
        //});
      },
      deep: true,
    },
    saved: {
      handler() {
        devLog('counts updated - line:' + getError());
        this.saveCounts();
        //this.$nextTick(function () {
        //call any vanilla js functions after update.
        //initAfterFilingRefresh();
        //});
      },
      deep: true,
    },
  },
  beforeCreate() {
    loadOnlineFile();
  },
  mounted() {
    devLog('App mounted!');
    this.loadAll();
    if (!isSample) detectChangesInChromeStorage(this);
    handlePrintMacro(this);
    // these listen on the whole page, so once is enough
    initTextAreaAutoExpand();
    initSmoothScroll();
    // Bootstrap hides the Settings window with the focus still in it, and Chrome warns about that.
    // Bootstrap puts the focus back on the Settings button afterward.
    $('#exampleModal').on('hide.bs.modal', () => document.activeElement.blur());
    //This is to make sure dynamically created table are unique across tab in order to avoid errors
    this.uniqueId = this._uid;
  },
  updated() {
    nextTick(function () {
      // call any vanilla js functions that need to run after vue is all done setting up.
      initScrollDetection();
      setInitialExpandForTextAreas();
    });
  },
  methods: {
    saveSettings: function () {
      if (!isSample) saveSettings(this.settings);
    },
    saveResponses: function () {
      if (!isSample) saveResponses(this.responses);
    },
    saveCounts: function () {
      if (!isSample) saveCounts(toRaw(this.saved));
    },
    loadAll: function (callback) {
      if (!isSample) return loadAll(this, callback);
      loadSettings(this);
      this.settings.customNote = ''; // it was written for a real client
      Object.assign(this, sampleCase());
    },
    isFileable,
    pluralize,
    newCount: function (event) {
      this.saved.counts.push({ description: 'New', filingType: '' });
    },
    confirmDeleteCount: function (event, countId) {
      confirmDeleteCount(this, event, countId);
    },
    nl2br: nl2br,
    linesBreaksFromArray: linesBreaksFromArray,
    openPetitionsPage: openPetitionsPage,
    addAndOpenManagePage: function () {
      if (this.saved.counts.length == 0) {
        this.newCount();
        this.saved['defName'] = 'New Petitioner';
      }
      openManagePage();
    },
    openManagePage: openManagePage,
    addDocketCounts: function () {
      // TODO: consider using content_scripts instead to avoid loading payload.js every time the
      // 'Add From Page' button is clicked.
      // see: https://stackoverflow.com/a/42989406/263900
      chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['payload.js'],
        });
      });
    },
    confirmClearData: confirmClearData,
    printDocument: function () {
      window.print();
    },
    saveHtml: function () {
      saveHtml(this);
    },
    returnCountyContact: function (cty) {
      allCounties = this.countiesContact;
      devLog('Number: ' + allCounties[cty]);
      return allCounties[cty];
    },
    proSeFromRole,
    checkDocketMatch: function (longDocket, shortDocket, county) {
      if (!longDocket) return false;
      let concatDocket = shortDocket + ' ' + countyCodeFromCounty(county);

      if (concatDocket !== longDocket) {
        return false;
      } else {
        return true;
      }
    },
    getFeeWaiverStatusFromFiling: function (filingId) {
      docket =
        'NoA-' + filingId.substring(filingId.indexOf('-') + 1) + '-feeForm';
      return this.responses[docket];
    },
    numOfFeeWaiversInGroup: function (filings) {
      return filings.filter((f) => f.type == 'feeWaiver').length;
    },
    getNextNotaryDate: function () {
      let currentDate = dayjs();
      let janThisYear = dayjs(currentDate.format('YYYY') + '-01-31');

      if (currentDate.isBefore(janThisYear) && isOdd(currentDate)) {
        return janThisYear.format('MMMM DD, YYYY');
      } else if (!isOdd(currentDate)) {
        return dayjs(janThisYear).add(1, 'years').format('MMMM DD, YYYY');
      } else if (currentDate.isAfter(janThisYear) && isOdd(currentDate)) {
        return dayjs(janThisYear).add(2, 'years').format('MMMM DD, YYYY');
      }
      function isOdd(num) {
        let numInt = parseInt(num.format('YYYY'));
        return numInt % 2;
      }
    },
    stringAgeInYearsAtDate: stringAgeInYearsAtDate,
    sinceNow: sinceNow,
    dateFormatSimple: dateFormatSimple,
    toCountyCode,
    /** Takes an array of filings and figures out how many there are after omitting the NOAs
     * @param array   An array of filings
     * @return int    The number of filings that are not NOAs
     */
    numWithoutNOAs: function (filings) {
      return filings.filter((f) => {
        if (
          f.type == 'NoA' ||
          f.type == 'feeWaiver' ||
          f.type == 'feeWaiverAffidavit'
        ) {
          return false;
        } else {
          return true;
        }
      }).length;
    },
    returnFine: function (fileId) {
      //TODO Handle returning number of filings and fee waivers
      fileId = fileId.replace('Affidavit', '');
      docket = 'NoA-' + fileId.substring(fileId.indexOf('-') + 1);
      let fine = parseFloat(this.responses[docket + '-fine']).toFixed(2);
      return fine;
    },
    returnSurcharge: function (fileId) {
      //TODO Handle returning number of filings and fee waivers
      fileId = fileId.replace('Affidavit', '');
      docket = 'NoA-' + fileId.substring(fileId.indexOf('-') + 1);
      let surcharge = parseFloat(this.responses[docket + '-surcharge']).toFixed(
        2
      );
      return surcharge;
    },
  },
  computed: {
    isSample: () => isSample,
    petitioner: function () {
      return {
        name: this.saved.defName,
        dob: this.saved.defDOB,
        address: this.nl2br(this.saved.defAddress),
        email: this.saved.defEmail,
      };
    },
    /* "Filings" include the Notice of Appearance (NoA) forms */
    filings: function () {
      return createFilingsFromCounts(this.saved.counts, this.responses);
    },
    maxDate: maxDate,
    numCountsToExpungeOrSeal: function () {
      return this.saved.counts.filter((count) => isFileable(count.filingType))
        .length;
    },
    numCountsNoAction: function () {
      return this.saved.counts.length - this.numCountsToExpungeOrSeal;
    },
    numCountsStipulated: function () {
      return this.saved.counts.filter((count) => isStipulated(count.filingType))
        .length;
    },
    /* The client checkout sheet: every count, under the petition drafted for it */
    checkoutGroups: function () {
      const counts = this.saved.counts;
      return [
        ...petitionTypes.map((type) => ({
          heading: type.checkout,
          counts: counts.filter(
            (count) => findType(count.filingType)?.base === type.code
          ),
        })),
        {
          heading: 'NO ACTION TAKEN:',
          counts: counts.filter((count) => !isFileable(count.filingType)),
        },
      ].filter((group) => group.counts.length > 0);
    },
    csvData: function () {
      csvData(this);
    },
    todayDate: todayDate,
  },
  filters: {
    uppercase: uppercase,
    lowercase: lowercase,
  },
};
</script>

<template>
    <div
        class="modal fade no-print"
        id="exampleModal"
        tabindex="-1"
        role="dialog"
        aria-labelledby="exampleModalLabel"
        aria-hidden="true"
      >
        <div class="modal-dialog" role="document">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="exampleModalLabel">Settings</h5>
              <button
                type="button"
                class="close"
                data-dismiss="modal"
                aria-label="Close"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </div>
            <div class="modal-body settings">
              <label class="settings__field">
                Attorney / Preparer Name
                <input
                  class="form-control"
                  id="attorneyName"
                  v-model="settings['attorney']"
                  placeholder="Attorney Name"
                />
              </label>
              <label class="settings__field">
                Address
                <textarea
                  class="form-control"
                  rows="2"
                  v-model="settings['attorneyAddress']"
                  placeholder="Attorney Address"
                ></textarea>
              </label>
              <label class="settings__field">
                Phone
                <input
                  class="form-control"
                  id="attorneyPhone"
                  v-model="settings['attorneyPhone']"
                  placeholder="Attorney Phone Number"
                />
              </label>
              <label class="settings__field">
                Preparer Role
                <select
                  class="form-control selectpicker"
                  v-model="settings.role"
                >
                  <option value="AttyConsult">
                    Attorney: Consult only with no appearance
                  </option>
                  <option value="AttyAppear">
                    Attorney: Appearance to be entered
                  </option>
                  <option value="AdminAssist">
                    Administrative assistance only
                  </option>
                  <option value="StateAtty">
                    State's Attorney or AG Preparer
                  </option>
                </select>
              </label>
              <label class="settings__check">
                <input type="checkbox" v-model="settings.forVla" />
                VLA Logo &amp; Footer
              </label>
              <label class="settings__field" v-if="!settings.forVla">
                Custom Footer
                <input
                  class="form-control"
                  v-model="settings.footer"
                  placeholder="Office name | Phone number"
                />
              </label>
              <label class="settings__field">
                Alternative Logo URL
                <input
                  class="form-control"
                  v-model="settings['logoUrl']"
                  placeholder="https://"
                />
              </label>
              <div class="prior-law-option">
                <label class="settings__check">
                  <input type="checkbox" v-model="settings.allowPriorLaw" />
                  Offer prior-law expungement
                </label>
                <p>
                  Adds petitions to expunge under the law as it read before July
                  1, 2025. Leave this off unless you are prepared to argue that
                  the prior law still applies to your client.
                </p>
              </div>
            </div>
            <div class="modal-footer">
              <button
                type="button"
                class="plate plate--button"
                data-dismiss="modal"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- If there are filings to dispalay... -->
      <div v-if="(numCountsToExpungeOrSeal + numCountsNoAction) > 0">
        <!-- Page header & page actions -->
        <page-bar
          :title="`${isSample ? 'Sample filings' : 'Filings'}${petitioner.name ? ` for ${petitioner.name}` : ''}`"
        >
          <button
            v-on:click="printDocument"
            class="plate plate--button plate--sun"
            title="Print All"
          >
            <i class="fas fa-print"></i> <span>Print All</span>
          </button>
          <template v-if="!isSample">
            <button
              v-on:click="saveHtml"
              class="plate plate--button"
              title="Save"
            >
              <i class="fas fa-save"></i> <span>Save</span>
            </button>
            <a
              href="manage-counts.html"
              class="plate plate--button"
              title="Add/Edit Counts"
              ><i class="fas fa-edit"></i> <span>Add/Edit Counts</span></a
            >
            <button
              class="plate plate--button"
              title="Settings"
              data-toggle="modal"
              data-target="#exampleModal"
            >
              <i class="fas fa-cog"></i> <span>Settings</span>
            </button>
          </template>
        </page-bar>

        <filing-nav :filings="filings"></filing-nav>

        <!-- Cover letter & checkout sheet wrapper -->
        <table class="extra-pages">
          <thead class="page-top"><tr><td></td></tr></thead>
          <tbody>
            <tr>
              <td>
                <section class="no-print disclaimer-message">
                  <template v-if="isSample"
                    >{{ petitioner.name }} is made up. Change or print anything
                    you like: nothing here is saved. This case isn’t loaded in
                    ExpungeVT, so you won’t see it when you click the icon. To
                    load it yourself, open the
                    <a href="practice.html" target="_blank">practice dockets</a
                    >.</template
                  >
                  <template v-else
                    >Verify documents below against docket sheet to confirm
                    information is accurate and complete.</template
                  >
                  <br /><a
                    href="disclaimer.html"
                    target="_blank"
                    >Terms and Conditions.</a
                  >
                </section>

                <!-- Begin Cover Sheet -->
                <section class="extra-documents-top" id="extra-documents">
                  <!-- Client Cover Letter -->
                  <article class="page" id="clinic-checkout">
                    <div class="document-meta-data no-print">
                      <p class="document-meta-data__title">Cover Letter</p>
                      <p class="document-meta-data__body">
                        {{pluralize('count', numCountsToExpungeOrSeal)}} to file,
                        {{pluralize('count', numCountsNoAction)}} with no action taken
                      </p>
                    </div>
                    <div class="filing-document">
                      <div class="filing-body">
                        <div class="title petition__title"></div>
                        <div class="from-block">
                          <template v-if="settings.logoUrl">
                            <img
                              class="custom-logo"
                              :src="settings.logoUrl"
                              alt=""
                              v-on:load="$event.target.classList.remove('custom-logo--missing')"
                              v-on:error="$event.target.classList.add('custom-logo--missing')"
                            />
                            <p class="custom-logo__problem no-print">
                              Your logo couldn’t be loaded, so it won’t print.
                              Check its address in Settings.
                            </p>
                          </template>
                          <img
                            v-else-if="settings.forVla"
                            class="vla-logo"
                            src="images/VLA_logo-200-97px.png"
                          />
                          <img
                            v-else
                            class="generic-logo"
                            src="images/letterhead.svg"
                            alt="ExpungeVT"
                          />
                          <div class="atty-block">
                            <p
                              class="filing-closing__petitioner-address"
                              v-html="nl2br(settings['attorney']+'\n'+settings['attorneyAddress'])"
                            ></p>
                          </div>
                        </div>
                        <br />
                        <div class="to-date-block">
                          <div class="to-block">
                            <h1>{{petitioner.name}}</h1>
                            <p>
                              <span
                                class="filing-closing__petitioner-address"
                                v-html="petitioner.address"
                              ></span
                              ><span class="no-visible"
                                ><br />{{responses['phone']}}</span
                              >
                            </p>
                            <p class="no-print">
                              Phone:
                              <input
                                v-model="responses['phone']"
                                placeholder="Petitioner Phone Number"
                              />
                            </p>
                          </div>
                          <p class="date-block">{{todayDate}}</p>
                        </div>

                        <br />
                        <p>
                          <b>&emsp;&emsp;Re: Expungement/Sealing Summary</b>
                        </p>
                        <br />
                        <p>Dear {{petitioner.name}}:</p>
                        <p>
                          Thank you for meeting with me to discuss your legal
                          options for clearing your criminal record. We have
                          prepared the following
                          <span v-if="filings.length > 0">documents</span
                          ><span v-else>document</span> for you today:
                        </p>
                        <ul>
                          <li>Client Checkout Sheet</li>
                          <span v-for="group in filings">
                            <li>
                              {{numWithoutNOAs(group.filings)}}
                              <span v-if="numWithoutNOAs(group.filings) > 1"
                                >petitions</span
                              ><span v-else>petition</span> for {{group.county}}
                              County<span
                                v-if="returnCountyContact(group.county) != null && returnCountyContact(group.county) != ''"
                              >
                                ({{returnCountyContact(group.county)}})</span
                              >
                            </li>
                            <li
                              v-if="numOfFeeWaiversInGroup(group.filings) > 0"
                            >
                              <span
                                v-if="numOfFeeWaiversInGroup(group.filings) == 1"
                                >One fee waiver and supporting sworn statement
                                for {{group.county}} county.</span
                              ><span
                                v-if="numOfFeeWaiversInGroup(group.filings) > 1"
                                >{{numOfFeeWaiversInGroup(group.filings)}} fee
                                waivers for {{group.county}} county and a
                                supporting sworn statement for each.</span
                              >
                            </li>
                          </span>
                        </ul>
                        <p>
                          The client checkout sheet provides greater detail on
                          the criminal history we reviewed. We only reviewed the
                          information available to us and this may not include
                          your entire history.
                        </p>
                        <textarea
                          class="custom-note no-print"
                          v-model="settings['customNote']"
                          placeholder="Enter custom text"
                        ></textarea>
                        <p
                          class="no-visible"
                          v-html="nl2br(settings['customNote'])"
                        ></p>
                        <p
                          v-if="settings.role == 'AttyConsult'"
                          v-text="roleCoverLetterText['attyConsult']"
                        ></p>
                        <p
                          v-if="settings.role == 'AttyAppear'"
                          v-text="roleCoverLetterText['attyAppear']"
                        ></p>
                        <p
                          v-if="settings.role == 'AdminAssist'"
                          v-text="roleCoverLetterText['adminAssist']"
                        ></p>
                        <p
                          v-if="settings.role == 'StateAtty'"
                          v-text="roleCoverLetterText['stateAssist']"
                        ></p>
                        <p>
                          Please feel free to get in touch if you have any
                          questions.
                        </p>
                        <p>Sincerely,</p>
                        <p>{{settings['attorney']}}</p>
                      </div>
                    </div>
                  </article>

                  <!-- Client Checkout Sheet -->
                  <article class="page" id="client-checkout">
                    <div class="document-meta-data no-print">
                      <p class="document-meta-data__title">Checkout Sheet</p>
                      <p class="document-meta-data__body">
                        {{pluralize('count', numCountsToExpungeOrSeal)}} to file,
                        {{pluralize('count', numCountsNoAction)}} with no action taken
                      </p>
                    </div>
                    <div class="filing-document">
                      <div class="filing__title">Client Checkout Sheet</div>
                      <div class="filing-body">
                        <div class="title petition__title"></div>
                        <div class="client-checkout-header filing-header">
                          <div
                            class="client-checkout-header-left filing-header__half"
                          >
                            {{petitioner.name}}
                            <br />
                            (DOB: {{dateFormatSimple(petitioner.dob)}})
                            <br />
                            <span
                              v-if="responses['phone'] !=''"
                              class="filing-closing__phone"
                              >Phone: {{responses['phone']}}
                            </span>
                          </div>
                          <div class="client-checkout-header-right">
                            <p v-if="numCountsStipulated > 0">
                              <span
                                ><i class="fas fa-handshake"></i>&nbsp;</span
                              >
                              <span v-text="stipDef" />
                            </p>
                          </div>
                        </div>
                        <dl>
                          <table class="table summary-table">
                            <colgroup>
                              <col width="300" />
                            </colgroup>
                            <thead>
                              <tr>
                                <th scope="col">Desc.</th>
                                <th scope="col">Disposition</th>
                                <th scope="col">Docket #</th>
                              </tr>
                            </thead>
                            <tbody>
                              <template
                                v-for="group in checkoutGroups"
                                :key="group.heading"
                              >
                                <tr class="summary-table__heading">
                                  <th scope="col" colspan="3">
                                    {{group.heading}}
                                  </th>
                                </tr>
                                <checkout-offense-row
                                  v-for="count in group.counts"
                                  :key="count.uid"
                                  :filing="count"
                                ></checkout-offense-row>
                              </template>
                            </tbody>
                          </table>
                        </dl>
                      </div>
                    </div>
                  </article>
                </section>
                <!-- End Cover Sheet -->
              </td>
            </tr>
          </tbody>
          <tfoot class="page-bottom">
            <tr class="footer-space"><td></td></tr>
            <tr><td></td></tr>
          </tfoot>
        </table>
        <!-- Cover letter & checkout sheet wrapper -->

        <!-- Petition wrapper -->
        <table v-if="filings.length != 0" class="all-filings">
          <thead class="page-top"><tr><td></td></tr></thead>
          <tbody>
            <tr>
              <td>
                <section v-for="group in filings" v-bind:id="group.county">
                  <!-- Generic petition heading info -->
                  <article
                    class="page"
                    v-for="filing in group.filings"
                    v-bind:id="filing.id"
                  >
                    <div class="document-meta-data no-print">
                      <p class="document-meta-data__title">{{filing.label}}</p>
                      <p class="document-meta-data__body">
                        {{group.county}}, {{filing.docketNum}}, {{filing.numCountsString}}
                      </p>
                    </div>
                    <filing-notes
                      v-if="isFileable(filing.type)"
                      :filing="filing"
                      :dob="petitioner.dob"
                      :all-counts="saved.counts"
                      :role="settings.role"
                    ></filing-notes>
                    <div class="filing-document">
                      <div class="filing-header">
                        <div class="filing-header__title">State Of Vermont</div>

                        <div class="filing-header__half">
                          <div class="filing-header__court">
                            <p>Superior Court</p>
                            <p>{{filing.county}} Unit</p>
                          </div>
                        </div>
                        <div class="filing-header__half text-right">
          
                          <div
                            class="filing-header__docket-number docket-number"
                          >
                            <p class="docket-number__division">
                              Criminal Division
                            </p>

                            <p class="docket-number__numbers">
                              <span class="docket-number__label"
                                >Case No.&nbsp;</span
                              ><span class="docket-number__number"
                                >{{filing.caseNum}}</span
                              >
                            </p>
                          </div>
          

                          <div
                            v-if="filing.type == 'NoA'"
                            class="no-print fee-check-box"
                          >
                            <div class="form-check form-switch">
                              <div class="switch_box box_4">
                                <div class="input_wrapper">
                                  <input
                                    type="checkbox"
                                    v-model="responses[filing.id +'-feeForm']"
                                    class="switch_4"
                                  />
                                  <svg
                                    class="is_checked"
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 426.67 426.67"
                                  >
                                    <path
                                      d="M153.504 366.84c-8.657 0-17.323-3.303-23.927-9.912L9.914 237.265c-13.218-13.218-13.218-34.645 0-47.863 13.218-13.218 34.645-13.218 47.863 0l95.727 95.727 215.39-215.387c13.218-13.214 34.65-13.218 47.86 0 13.22 13.218 13.22 34.65 0 47.863L177.435 356.928c-6.61 6.605-15.27 9.91-23.932 9.91z"
                                    />
                                  </svg>
                                  <svg
                                    class="is_unchecked"
                                    xmlns="http://www.w3.org/2000/svg"
                                    viewBox="0 0 212.982 212.982"
                                  >
                                    <path
                                      d="M131.804 106.49l75.936-75.935c6.99-6.99 6.99-18.323 0-25.312-6.99-6.99-18.322-6.99-25.312 0L106.49 81.18 30.555 5.242c-6.99-6.99-18.322-6.99-25.312 0-6.99 6.99-6.99 18.323 0 25.312L81.18 106.49 5.24 182.427c-6.99 6.99-6.99 18.323 0 25.312 6.99 6.99 18.322 6.99 25.312 0L106.49 131.8l75.938 75.937c6.99 6.99 18.322 6.99 25.312 0 6.99-6.99 6.99-18.323 0-25.313l-75.936-75.936z"
                                      fill-rule="evenodd"
                                      clip-rule="evenodd"
                                    />
                                  </svg>
                                </div>
                              </div>
                              <label
                                class="form-check-label"
                                for="flexSwitchCheckChecked"
                                ><span v-if="responses[filing.id +'-feeForm']"
                                  >Fee waiver included.</span
                                ><span v-else>No Fee waiver.</span></label
                              >
                            </div>
                            <div
                              v-bind:class="[!responses[filing.id +'-feeForm'] ? 'disable-box' : '']"
                            >
                              <div class="fee-row">
                                <span class="fee-label">Fine:</span>
                                <span class="dollar">$</span
                                ><input
                                  type="number"
                                  class="no-print"
                                  :disabled="!responses[filing.id +'-feeForm']"
                                  v-model="responses[filing.id +'-fine']"
                                  v-bind:class="[!responses[filing.id +'-feeForm'] ? 'disable-box' : '']"
                                  placeholder="Type here..."
                                />
                              </div>
                              <div class="fee-row">
                                <span class="fee-label">Surcharge:</span>
                                <span class="dollar">$</span
                                ><input
                                  type="number"
                                  class="no-print"
                                  :disabled="!responses[filing.id +'-feeForm']"
                                  v-bind:class="[!responses[filing.id +'-feeForm'] ? 'disable-box' : '']"
                                  v-model="responses[filing.id +'-surcharge']"
                                  placeholder="Type here..."
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <docket-caption
        v-bind:name="petitioner.name"
        :dob="petitioner.dob"
      ></docket-caption>

                      <h1 class="filing-title">{{filing.title}}</h1>
                      <!-- End generic petition heading info -->

                      <!-- Begin Unique Portion of Filings -->

                      <!-- Notice of Appearance -->
                      <noa-body
                        v-if="filing.type == 'NoA'"
                        :filing="filing"
                        :petitioner="petitioner"
                      ></noa-body>

                      <!-- Fee Waiver -->
                      <fee-waiver-body
                        v-if="filing.type == 'feeWaiver'"
                        :filing="filing"
                        :petitioner="petitioner"
                      ></fee-waiver-body>

                      <!-- Fee waiver affidavit -->
                      <fee-waiver-affidavit-body
                        v-if="filing.type == 'feeWaiverAffidavit'"
                        :filing="filing"
                        :petitioner="petitioner"
                      ></fee-waiver-affidavit-body>

                      <!-- Every petition -->
                      <petition-body
                        v-if="isFileable(filing.type)"
                        :filing="filing"
                        :petitioner="petitioner"
                      ></petition-body>

                      <!-- End Unique Portion of Filings -->

                      <div v-if="filing.type == 'feeWaiverAffidavit'">
                        <div class="filing-body__response">
                          <p
                            class="no-visible"
                            v-html="nl2br(responses[filing.id] || '')"
                          ></p>
                          <textarea
                            class="no-print"
                            v-model="responses[filing.id]"
                            placeholder="Type here..."
                          ></textarea>
                        </div>
                      </div>

                      <!-- Begin generic footer -->
                      <div v-if="filing.type == 'feeWaiver'">
                        <div class="filing-closing">
                          <p class="filing-closing__salutation">
                            Respectfully requested,
                          </p>
                          <div class="filing-closing__signature-area">
                            <div class="filing-closing__signature-box">
                              <div v-if="proSeFromRole(settings.role)">
                                <p class="filing-closing__name">
                                  {{petitioner.name}}, Petitioner
                                </p>
                                <p
                                  class="filing-closing__petitioner-address"
                                  v-html="petitioner.address"
                                ></p>
                              </div>
                              <div v-else>
                                <p class="filing-closing__name">
                                  <span>{{settings['attorney']}}</span>
                                </p>

                                <p
                                  class="filing-closing__petitioner-address"
                                  v-html="nl2br(settings['attorneyAddress'])"
                                ></p>
                              </div>
                            </div>
                            <div class="filing-closing__date-box">
                              <p>Date</p>
                            </div>
                          </div>
                        </div>
                      </div>
                        <div class="filing-closing" v-if="filing.type == 'NoA'">
                          <filing-dated-city
                            v-if="!proSeFromRole(settings.role)"
                          ></filing-dated-city>
                          <div
                            class="filing-closing__signature-area filing-closing--align-right"
                          >
                            <div class="filing-closing__signature-box">
                              <div v-if="proSeFromRole(settings.role)">
                                <p class="filing-closing__name">
                                  {{petitioner.name}}, Petitioner
                                </p>
                                <div class="filing-closing__contact-box">
                                  <p
                                    class="filing-closing__contact-box-title bold"
                                  >
                                    Petitioner's Address &amp; Phone Number:
                                  </p>
                                  <p
                                    v-if="petitioner.address"
                                    class="filing-closing__petitioner-address"
                                    v-html="petitioner.address"
                                  ></p>
                                  <p v-else>
                                    Address:
                                    <span
                                      class="blank-line blank-line--long"
                                    ></span>
                                  </p>
                                  <p class="filing-closing__phone">
                                    Phone:
                                    <span
                                      class="no-visible"
                                      :class="{ 'blank-line': !responses['phone'] }"
                                      >{{responses['phone']}}</span
                                    >
                                    <input
                                      class="no-print"
                                      v-model="responses['phone']"
                                      placeholder="Petitioner Phone Number"
                                    />
                                  </p>
                                </div>
                              </div>
                              <div v-else>
                                <p class="filing-closing__name">
                                  <span>{{settings['attorney']}}</span>
                                </p>
                                <div class="filing-closing__contact-box">
                                  <p
                                    class="filing-closing__contact-box-title bold"
                                  >
                                    Attorney's Address &amp; Phone Number:
                                  </p>
                                  <p
                                    class="filing-closing__petitioner-address"
                                    v-html="nl2br(settings['attorney']+'\n'+settings['attorneyAddress']+'\n'+settings['attorneyPhone'])"
                                  ></p>
                                </div>
                              </div>
                            </div>
                            <div
                              v-if="proSeFromRole(settings.role)"
                              class="filing-closing__date-area-prose"
                            >
                              Date
                            </div>
                          </div>
                        </div>
                      <div v-if="filing.type == 'feeWaiverAffidavit'">
                        <div class="filing-closing">
                          <!-- 4 V.S.A. § 27b: with exactly these words, no notary is needed -->
                          I declare that the above statement is true and
                          accurate to the best of my knowledge and belief. I
                          understand that if the above statement is false, I
                          will be subject to the penalty of perjury or to other
                          sanctions in the discretion of the court.
                          <filing-dated-city
                            v-if="!proSeFromRole(settings.role)"
                          ></filing-dated-city>
                          <div
                            class="filing-closing__signature-area filing-closing--align-right"
                          >
                            <div class="filing-closing__signature-box">
                                <p class="filing-closing__name">
                                  {{petitioner.name}}, Petitioner
                                </p>
                                <p
                                  class="filing-closing__petitioner-address"
                                  v-html="petitioner.address"
                                ></p>
                            </div>
                            <div
                              v-if="proSeFromRole(settings.role)"
                              class="filing-closing__date-area-prose"
                            >
                              Date
                            </div>
                          </div>
                        </div>
                        <div class="filing-closing" v-if="responses.notarizeFees">
                            <div class="notary-block">
                              <br />
                              <p>STATE OF VERMONT</p>
                              <p>___________________ COUNTY, ss.</p>
                              <br />
                              <p>
                                Sworn to and subscribed before me this ______
                                day of ________________, _______ by
                                {{petitioner.name}}, who acknowledged the
                                execution of the foregoing AFFIDAVIT IN SUPPORT
                                OF MOTION TO WAIVE LEGAL FINANCIAL OBLIGATIONS
                                to be their own free act and deed.
                              </p>
                              <br /><br />
                              <p>_____________________________</p>
                              <p>Notary Public</p>
                              <p>
                                My Commission Expires {{getNextNotaryDate()}}.
                              </p>
                            </div>
                        </div>
                      </div>
                      <!-- End generic footer -->
                    </div>
                  </article>
                </section>
              </td>
            </tr>
          </tbody>
          <tfoot class="page-bottom">
            <tr class="footer-space"><td></td></tr>
            <tr><td></td></tr>
          </tfoot>
        </table>
        <!-- End petition wrapper -->

        <p class="footer">{{
          settings.forVla
            ? 'Vermont Legal Aid, Inc. | (800) 889-2047'
            : settings.footer
        }}</p>
      </div>

      <!-- else show default "no filings" display -->
      <div v-else>
        <page-bar title="Petitions"></page-bar>
        <div class="no-filings">
          <p>
            There are no filings to prepare.
            <span v-if="numCountsNoAction > 0"
              >Please open the ExpungeVT extension window and select a filing
              type for at least one of the loaded counts.</span
            ><span v-else
              >Please navigate to
              <a href="https://portal.vtcourts.gov/Portal"
                >the Vermont Judiciary Public Portal</a
              >
              and open the ExpungeVT extension to begin a new session.</span
            >
          </p>
          <p class="alert alert-warning">
            You may want to visit the add/edit counts section to add counts or
            check for errors.<br />
            <button
              v-on:click="addAndOpenManagePage"
              class="plate plate--button"
            >
              <i class="fas fa-edit"></i> Add/Edit
            </button>
          </p>
        </div>
      </div>
</template>
