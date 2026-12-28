<script>
import { storeToRefs } from 'pinia';
import { useDataStore } from '../../store.mjs';
import { dateFormatSimple, emailConsent, proSeFromRole } from '../../utils';

export default {
  props: {
    filing: { type: Object, required: true },
    petitioner: { type: Object, required: true },
  },
  setup() {
    const { settings, responses } = storeToRefs(useDataStore());
    return { settings, responses };
  },
  computed: { emailConsent },
  methods: {
    dateFormatSimple,
    proSeFromRole,
  },
};
</script>

<template>
  <div class="filing-body">
    <p class="indent" v-if="proSeFromRole(settings.role)">
      NOW COMES {{ petitioner.name }} (DOB: {{ dateFormatSimple(petitioner.dob)
      }}), appearing <span class="italic">pro se</span>, and hereby enters this
      notice of appearance in the above captioned action.
      <span class="email-test" v-if="emailConsent"
        ><br /><br />By signing this notice of appearance below, I hereby agree
        to the acceptance of all electronic filings at the following email
        address: <b v-if="petitioner.email">{{ petitioner.email }}</b
        ><span v-else class="blank-line"></span>.</span
      >
    </p>
    <p class="indent" v-else>
      NOW COMES <span>{{ settings['attorney'] }}</span
      >, by and on behalf of {{ petitioner.name }} (DOB:
      {{ dateFormatSimple(petitioner.dob) }}), and hereby enters this notice of
      appearance in the above captioned action.
    </p>
  </div>
</template>
