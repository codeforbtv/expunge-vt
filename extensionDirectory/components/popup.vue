<script>
import $ from 'jquery';
import { toRaw } from 'vue';
import { storeToRefs } from 'pinia';

import filingTypeSelect from './filing-type-select.vue';
import pillsRow from './pills-row.vue';

import {
  caseNumber,
  openPetitionsPage,
  confirmClearData,
  currentNotices,
  dateFormatSimple,
  detectChangesInChromeStorage,
  devLog,
  docketLink,
  getError,
  loadAll,
  maxDate,
  nl2br,
  openManagePage,
  romanNumeral,
  saveCounts,
  saveResponses,
  saveSettings,
  sinceNow,
  stringAgeInYearsAtDate,
  textWithLinks,
  todayDate,
} from '../utils';

import { ageAt } from '../eligibility.mjs';
import { defaultSettings, useDataStore } from '../store.mjs';

// Vue.config.devtools = true;

export default {
  // el: '#filing-app',
  components: {
    filingTypeSelect,
    pillsRow,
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
      notices,
      roleCoverLetterText,
      coverLetterContent,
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
    $.getJSON(
      'https://raw.githubusercontent.com/codeforbtv/expungeVT-admin/master/config/adminConfig.json',
      function (data) {
        this.countiesContact = data['countyContacts'];
        this.popupHeadline = data.expungeHeadline;
        this.notices = currentNotices(data.notices);
        this.roleCoverLetterText = data['roleText'];
        this.coverLetterContent = data['letter'];
        this.stipDef = data['stipDefinition'];
      }.bind(this)
    );
  },
  mounted() {
    this.loadAll();
    detectChangesInChromeStorage(this);

    //This is to make sure dynamically created table are unique across tab in order to avoid errors
    this.uniqueId = this._uid;
  },
  methods: {
    addAndOpenManagePage: function () {
      if (this.saved.counts.length == 0) {
        this.newCount();
        this.saved['defName'] = 'New Petitioner';
      }
      openManagePage();
    },
    addDocketCounts: async function () {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      // Chrome won't run payload.js on the extension's own pages, so read a practice docket from here
      const [page] = chrome.extension.getViews({ type: 'tab', tabId: tab.id });
      const docket = page?.document.getElementById('roa-content');
      if (docket) {
        page.chrome.runtime.sendMessage({
          domain: 'practice',
          url: page.location.href,
          rawDocket: docket.innerHTML,
        });
        return;
      }
      // TODO: consider using content_scripts instead to avoid loading payload.js every time the
      // 'Add From Page' button is clicked.
      // see: https://stackoverflow.com/a/42989406/263900
      chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: ['payload.js'] })
        .catch(() =>
          alert(
            'ExpungeVT can’t read this page. Open a docket in this tab first, then click Add From Page.'
          )
        );
    },
    // Blank until the date is filled in. While its year is being typed, the date is centuries too early.
    ageAtCompletion: function (count) {
      const age = ageAt(count.sentenceCompletedDate, this.saved.defDOB);
      return age >= 0 ? `(${age} yo)` : '';
    },
    confirmClearData: function () {
      confirmClearData(this);
    },
    newCount: function (event) {
      this.saved.counts.push({ description: 'New', filingType: '' });
    },
    nl2br: nl2br,
    openManagePage: openManagePage,
    openPetitionsPage: openPetitionsPage,
    saveSettings: function () {
      saveSettings(this.settings);
    },
    saveResponses: function () {
      saveResponses(this.responses);
    },
    saveCounts: function () {
      saveCounts(toRaw(this.saved));
    },
    loadAll: function (callback) {
      loadAll(this, callback);
    },
    loadCaseFile: async function () {
      let query = { active: true, currentWindow: true };
      function getTabUrl() {
        return new Promise((resolve, reject) => {
          try {
            chrome.tabs.query(query, function (tabs) {
              resolve(tabs[0].url);
            });
          } catch (e) {
            reject(e);
          }
        });
      }
      let url = await getTabUrl();
      if (url.split('/')[0] != 'file:') {
        alert(
          'The Load Case File function only works for expungeVT files saved on your computer. You may need to right click or ctrl+click (on Mac) on the file to open the file in Chrome. Then follow the instructions on your screen.'
        );
        return;
      }

      chrome.extension.isAllowedFileSchemeAccess(function (isAllowedAccess) {
        if (isAllowedAccess) {
          // alert for a quick demonstration, please create your own user-friendly UI
          chrome.tabs
            .query({ active: true, currentWindow: true })
            .then(([tab]) => {
              chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['payload.js'],
              });
            });
        } else {
          let goToSettings = confirm(
            'You need to grant file permissions to load a case file. Would you like to go to settings?\n\n\n\nIn settings, make sure "Allow access to file URLs" is on.'
          );
          if (goToSettings) {
            chrome.tabs.create({
              url: 'chrome://extensions/?id=' + chrome.runtime.id,
            });
          }
        }
      });
    },
    resetSettings: function (element) {
      if (confirm('Are you sure you want to reset setting to the defaults?')) {
        localStorage.removeItem(['localExpungeVTSettings']);
        this.settings = defaultSettings();
      }
    },
    stringAgeInYearsAtDate: stringAgeInYearsAtDate,
    sinceNow: sinceNow,
    dateFormatSimple: dateFormatSimple,
    caseNumber,
    docketLink,
  },
  computed: {
    petitioner: function () {
      return {
        name: this.saved.defName,
        dob: this.saved.defDOB,
        address: this.nl2br(this.saved.defAddress),
        email: this.saved.defEmail,
      };
    },
    maxDate: maxDate,
    todayDate: todayDate,
    // The standing message, then any announcements. Both are read from the expungeVT-admin repository.
    news: function () {
      return [this.popupHeadline, ...this.notices.map(({ text }) => text)]
        .filter(Boolean)
        .map(textWithLinks);
    },
    // From the manifest: version 6.0 is edition VI, and the description starts with its tagline
    edition: function () {
      const {
        version,
        version_name,
        description,
      } = chrome.runtime.getManifest();
      return {
        numeral: romanNumeral(parseInt(version)),
        tagline: description.split(':')[0],
        // "version_name" is set on test versions only; see README.md
        version: `Version ${version}${version_name ? `, ${version_name}` : ''}`,
      };
    },
  },
};
</script>

<template>
  <div id="coverDiv" class="first-screen" v-if="saved.counts.length == 0">
    <header class="dawn">
      <!-- The logo in parts, so the sun can come up behind the scales -->
      <svg class="dawn__picture" viewBox="0 34 512 406" aria-hidden="true">
        <use class="dawn__sun" href="/images/logo.svg#sun" />
        <use class="dawn__edge" href="/images/logo.svg#edge" />
        <use href="/images/logo.svg#scales" />
      </svg>
      <div class="dawn__horizon"></div>
      <h1 class="dawn__title">
        ExpungeVT <span class="dawn__numeral">{{ edition.numeral }}</span>
      </h1>
      <p class="dawn__tagline">{{ edition.tagline }}</p>
      <p class="dawn__version">{{ edition.version }}</p>
    </header>

    <div class="first-screen__actions">
      <button
        v-on:click="addDocketCounts"
        class="plate"
        :disabled="!settings.termsChecked"
      >
        <i class="fas fa-plus-circle"></i> Add From Page
      </button>
      <button
        v-on:click="loadCaseFile"
        class="plate"
        :disabled="!settings.termsChecked"
      >
        <i class="fas fa-file"></i> Load Case File
      </button>
      <button
        v-on:click="addAndOpenManagePage"
        class="plate"
        :disabled="!settings.termsChecked"
      >
        <i class="fas fa-edit"></i> Add/Edit
      </button>
    </div>

    <label class="terms" for="checkbox">
      <input
        type="checkbox"
        id="checkbox"
        v-model="settings.termsChecked"
        class="terms__input"
      />
      <span class="checkmark"></span>
      <span
        >By checking this box to enable this app, you agree to all
        <a target="_blank" href="disclaimer.html"
          >Terms &amp; Conditions.</a
        ></span
      >
    </label>

    <nav class="first-screen__links">
      <a target="_blank" href="https://portal.vtcourts.gov/Portal"
        >Go to Vermont Judiciary Public Portal
        <i class="fas fa-external-link-alt"></i
      ></a>
      <a target="_blank" href="practice.html"
        >No portal login yet? Try a practice docket
        <i class="fas fa-external-link-alt"></i
      ></a>
    </nav>

    <div v-if="news.length" id="introText">
      <p v-for="item in news">
        <template v-for="part in item"
          ><a v-if="part.href" :href="part.href" target="_blank">{{ part.text }}</a
          ><template v-else>{{ part.text }}</template></template
        >
      </p>
    </div>

    <footer class="partners">
      <div class="partners__logos">
        <span class="plate"
          ><img
            id="code4btv"
            src="/images/code4BTV-logo-300-300.png"
            alt="Code for BTV"
        /></span>
        <span class="plate"
          ><img
            id="legal-aid"
            src="/images/VLA_logo-200-97px.png"
            alt="Vermont Legal Aid"
        /></span>
        <a
          class="plate"
          href="https://www.civictechnologists.org/"
          target="_blank"
          ><img
            src="../images/ACT_logo_color.png"
            alt="Alliance of Civic Technologists"
            class="act-image"
        /></a>
      </div>
      <p class="partners__donate">
        <a href="https://www.paypal.com/paypalme/c4btv" target="_blank"
          ><i class="fas fa-hand-holding-usd"></i> Donate to Code for BTV!</a
        >
        <a href="https://opencollective.com/act-fund" target="_blank"
          ><i class="fas fa-hand-holding-usd"></i> Donate to the Alliance of
          Civic Technologists!</a
        >
      </p>
      <p class="partners__note">Code for BTV is supported in part by ACT.</p>
    </footer>
  </div>
  <div class="active-state" v-else>
    <div class="popTop">
      <div id="defendantInfo">
        <div class="pet-item">
          <p class="section-label">Petitioner Information</p>
        </div>
        <div class="pet-item">
          <p class="pet-label">Name:</p>
          <input
            type="text"
            id="petitionerName"
            class="form-control form-control-sm"
            v-model="saved.defName"
          />
        </div>
        <div class="pet-item">
          <p class="pet-label">DOB:</p>
          <input
            class="form-control form-control-sm"
            type="date"
            id="petitionerDOB"
            v-model="saved.defDOB"
            :max="maxDate"
          />
        </div>
        <div class="pet-item">
          <p class="pet-label">Address:</p>
          <textarea
            class="form-control form-control-sm"
            v-model="saved.defAddress"
            placeholder="e.g. 123 Main Street"
          ></textarea>
        </div>
        <div class="pet-item">
          <p class="pet-label">Email:</p>
          <input
            type="text"
            class="form-control form-control-sm"
            id="petitionerEmail"
            v-model="saved.defEmail"
          />
        </div>
      </div>
      <div id="logoDiv">
        <button
          v-on:click="confirmClearData"
          class="clear-data btn btn-outline-secondary"
        >
          Clear All
        </button>
        <img src="/images/code4BTV-logo-300-300.png" alt="Home" class="logos" />
        <img src="/images/VLA_logo-200-97px.png" alt="Home" class="logos" />
      </div>
    </div>
    <div class="pet-item pet-label-info">
      <span>
        <a
          class=""
          data-toggle="collapse"
          href="#bugWarning"
          role="button"
          aria-expanded="false"
          aria-controls="bugWarning"
        >
          <i class="fas fa-exclamation-triangle"></i>
          Issues and Bugs?
        </a>
      </span>
      <div class="collapse" id="bugWarning">
        <div class="card card-body">
          Closing all petition windows (without closing browser) may help stop
          unexpected behavior. Save your file in the petitions screen before
          closing the browser, and try restarting the browser. If you are still
          experiencing issues, contact
          <a href="https://codeforbtv.org/contact/" target="_blank"
            >Code for BTV for assistance.</a
          >
        </div>
      </div>
    </div>
    <div class="popTop inset text-center bottom-div">
      <div class="inset text-center button-div">
        <button v-on:click="addDocketCounts" class="btn btn-primary">
          Add From Page <i class="fas fa-plus-circle"></i>
        </button>
        <button
          v-on:click="openManagePage"
          data-edit-counts
          class="edit-counts btn btn-primary"
        >
          Add/Edit <i class="fas fa-edit"></i>
        </button>
        <button v-on:click="openPetitionsPage" class="btn btn-success">
          Petitions <i class="fas fa-external-link-alt"></i>
        </button>
      </div>
    </div>
    <p id="runningCount" class="section-label">
      Counts ({{ saved.counts.length }})
    </p>
    <div id="countCards" class="count-cards inset text-center">
      <!-- begin card -->

      <div
        class="card"
        v-bind:id="count.uid"
        v-for="(count, index) in saved.counts"
        v-bind:key="index"
      >
        <div class="card-header">
          <div class="card-header__column">
            <div class="card-header__title-row">
              <div id="description-date" class="card-header__meta-data">
                <div class="card-header__description btn btn-link btn-sm">
                  <p v-if="count.docketNum">
                    <b>
                      <a :href="docketLink(count.url)" target="_blank">
                        {{ caseNumber(count) }}</a
                      ></b
                    >
                  </p>
                  <p v-if="count.description">
                    <b>{{ count.description }}</b>
                  </p>
                </div>
              </div>
              <div class="card-header__select">
                <filing-type-select
                  v-model="count.filingType"
                  :allow-prior-law="settings.allowPriorLaw"
                  class="form-control-sm"
                ></filing-type-select>
              </div>
            </div>
            <p
              class="card-header__disposition-date"
              v-if="count.dispositionDate"
            >
              Est. Disposition:
              {{ dateFormatSimple(count.dispositionDate) }} ({{
                sinceNow(count.dispositionDate)
              }}
              ago)
            </p>
            <div class="card-header__bottom-row">
              <pills-row
                v-bind:count="count"
                v-bind:dob="saved.defDOB"
              ></pills-row>
            </div>
          </div>
        </div>

        <div class="collapse-section">
          <div class="card-body">
            <p>County:&nbsp;{{ count.county }}</p>

            <p v-if="count.titleNum || count.sectionNum">
              Statute:&nbsp;{{ count.titleNum }} V.S.A.
              <span v-if="count.sectionNum">&nbsp;&sect; {{ count.sectionNum }}</span
              >&nbsp;({{ count.offenseClass }})
            </p>
            <p>
              Disposition:&nbsp;{{ count.offenseDisposition }}
              <span v-if="!count.offenseDisposition">Check Docket Sheet</span>
            </p>
            <div class="row text-left">
              <div class="col-4">
                Offense Date:<br />
                <span v-if="!count.allegedOffenseDate">Not Entered</span>
                <span v-else-if="saved.defDOB.length === 0">{{
                  dateFormatSimple(count.allegedOffenseDate)
                }}</span>
                <span v-else
                  >{{ dateFormatSimple(count.allegedOffenseDate) }} ({{
                    stringAgeInYearsAtDate(
                      count.allegedOffenseDate,
                      saved.defDOB
                    )
                  }})</span
                >
              </div>
              <div class="col-4">
                Arrest/Citation Date:<br />
                <span v-if="!count.arrestCitationDate">Not Entered</span>
                <span v-else-if="saved.defDOB.length === 0">{{
                  dateFormatSimple(count.arrestCitationDate)
                }}</span>
                <span v-else
                  >{{ dateFormatSimple(count.arrestCitationDate) }} ({{
                    stringAgeInYearsAtDate(
                      count.arrestCitationDate,
                      saved.defDOB
                    )
                  }})</span
                >
              </div>
              <div class="col-4">
                Disposition Date:<br />
                <span v-if="!count.dispositionDate">Pending</span>
                <span v-else-if="saved.defDOB.length === 0">{{
                  dateFormatSimple(count.dispositionDate)
                }}</span>
                <span v-else
                  >{{ dateFormatSimple(count.dispositionDate) }} ({{
                    stringAgeInYearsAtDate(count.dispositionDate, saved.defDOB)
                  }})</span
                >
              </div>
            </div>
            <label class="sentence-completed">
              Sentence completed:
              <input
                class="form-control form-control-sm"
                type="date"
                v-model="count.sentenceCompletedDate"
                :max="maxDate"
              />
              <span>{{ ageAtCompletion(count) }}</span>
            </label>
          </div>
        </div>
      </div>
      <!-- end card -->
    </div>
    <div id="bottomText" class="inset text-center bottom-div">
      <p>
        ExpungeVT is a Code for BTV product developed in coordination with
        Vermont Legal Aid.
        <span class="reset-settings" v-on:click="resetSettings"
          ><b>Reset Settings</b></span
        >
      </p>
    </div>
  </div>
</template>
