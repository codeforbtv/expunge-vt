<script>
import { dateFormatSimple } from '../utils';

export default {
  props: ["name", "dob"],
  methods: { dateFormatSimple },
};
</script>

<template>
  <div class="docket-caption">
    <div class="docket-caption__names">
      <p class="docket-caption__party"><span class="docket-caption-label">In RE:</span> {{ name }}</p>
    </div>
    <div class="docket-caption__names">
      <p class="docket-caption__party">DOB {{ dateFormatSimple(dob) }}</p>
    </div>
  </div>
</template>
