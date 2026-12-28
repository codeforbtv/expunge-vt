<script>
import { isDate } from '../../eligibility.mjs';
import { dateFormatSimple, maxDate } from '../../utils';

/*
 * A date kept on each count, such as the conviction date. If every count on the petition has the
 * same date it shows once, and changing it changes them all. Otherwise each count gets its own.
 */
export default {
  props: {
    counts: { type: Array, required: true },
    field: { type: String, required: true },
  },
  computed: {
    maxDate,
    rows() {
      const allSame = this.counts.every((count) => this.dateOf(count) === this.dateOf(this.counts[0]));
      return allSame
        ? [{ counts: this.counts }]
        : this.counts.map((count, index) => ({ label: `Offense ${index + 1}: `, counts: [count] }));
    },
  },
  methods: {
    dateFormatSimple,
    dateOf(count) {
      return isDate(count[this.field]) ? count[this.field] : '';
    },
    setDate(row, value) {
      row.counts.forEach((count) => {
        count[this.field] = value;
      });
    },
  },
};
</script>

<template>
  <span v-for="row in rows" :key="row.label" class="count-dates">
    {{ row.label
    }}<span class="no-visible" :class="{ 'blank-line': !dateOf(row.counts[0]) }">{{
      dateFormatSimple(dateOf(row.counts[0]))
    }}</span>
    <input
      class="no-print"
      type="date"
      :max="maxDate"
      :value="dateOf(row.counts[0])"
      @change="setDate(row, $event.target.value)"
    />
  </span>
</template>
