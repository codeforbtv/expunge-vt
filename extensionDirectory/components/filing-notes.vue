<script>
import { petitionNotes } from '../eligibility.mjs';

/* Things for the attorney to check about one petition. Shown on screen, never printed. */
export default {
  props: {
    filing: { type: Object, required: true },
    dob: { type: String, default: '' },
    allCounts: { type: Array, required: true },
    role: { type: String, default: '' },
  },
  computed: {
    notes() {
      return petitionNotes(this.filing.counts, this.dob, this.allCounts, this.role);
    },
  },
};
</script>

<template>
  <aside v-if="notes.length > 0" class="filing-notes no-print">
    <p class="filing-notes__title">Check before filing (this box does not print)</p>
    <ul>
      <li v-for="note in notes" :key="note">{{ note }}</li>
    </ul>
  </aside>
</template>
