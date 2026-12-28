<script>
import { storeToRefs } from 'pinia';
import { useDataStore } from '../store.mjs';
import { emailConsent, proSeFromRole } from '../utils';

export default {
  props: ["filings"],
  setup() {
    const { settings, responses } = storeToRefs(useDataStore());
    return { settings, responses };
  },
  computed: {
    emailConsent,
    hasFeeAffidavit() {
      return this.filings.some((group) => group.filings.some(({ type }) => type === 'feeWaiverAffidavit'));
    },
  },
  methods: { proSeFromRole },
};
</script>

<template>
<div class="filing-nav no-print" id="filing-nav"> 
      <label v-if="filings.length > 0 && proSeFromRole(settings.role)" class="filing-nav__option">
        <input type="checkbox" v-model="emailConsent" />
        <span>E-mail consent
          <small>The client agrees to get papers from the other side by e-mail, not mail.</small></span>
      </label>
      <label v-if="hasFeeAffidavit" class="filing-nav__option">
        <input type="checkbox" v-model="responses.notarizeFees" />
        <span>Notarize fee affidavits
          <small>Adds a notary block to each one. Only needed if a court asks.</small></span>
      </label>
      <ol>
        <li class="cover-sheet filing-nav__parent-link">
          <a href="#extra-documents">Cover Sheet</a>
          <ol>
            <li class="filing-nav__child-link">
              <a href="#clinic-checkout">Cover Letter</a>
            </li>
            <li class="filing-nav__child-link">
              <a href="#client-checkout">Checkout Sheet</a>
            </li>
          </ol>
        </li>
        <br>
        <li v-for="group in filings" class="filing-nav__parent-link">
          <a href v-bind:href="'#'+group.county">{{group.county}}</a>
          <ol>
            <li v-for="filing in group.filings" class="filing-nav__child-link" v-bind:class="'petition-type__'+filing.type">
              <a v-bind:href="'#'+filing.id" v-bind:class="'petition-type__'+filing.type">{{filing.label}}</a>
              <p class="filing-nav__counts">
                <template v-if="filing.type == 'NoA'">{{filing.docketNum}} ({{filing.numCountsString}})</template>
                <template v-else-if="filing.multipleCounts">{{filing.numCountsString}}</template>
              </p>
            </li>
          </ol>
        </li>
      </ol>
      </div>
</template>
