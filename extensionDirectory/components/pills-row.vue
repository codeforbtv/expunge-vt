<script>
import { ageAt } from '../eligibility.mjs';

export default {
  props: ["count", "dob"],
  computed: {
    // Every age rule in the statutes looks at the date of the offense
    ageAtOffense: function () {
      return ageAt(this.count.allegedOffenseDate, this.dob);
    },
  },
  methods: {
    dispositionTrimmer: function (dispo) {
      let trimmedDisp = "";
      if (dispo.length > 15) {
        trimmedDisp = dispo.substring(0, 15) + "...";
      } else {
        trimmedDisp = dispo;
      }
      return trimmedDisp;
    },
  },
};
</script>

<template>
<div class="card-header__pills-row">
            <span v-if="count.offenseClass =='mis'" class="pill pill--rounded pill--outline-green">
                    Mis
            </span>
            <span v-if="count.offenseClass == 'fel'" class="pill pill--rounded pill--outline-black">
                    Fel
            </span>
            <template v-if="count.offenseDisposition">
            <span v-if="count.isDismissed === true" class="pill pill--rounded pill--outline-green">
              {{dispositionTrimmer(count.offenseDisposition)}}
            </span>
            <span v-if="count.isDismissed === false" class="pill pill--rounded pill--outline-black">
                {{dispositionTrimmer(count.offenseDisposition)}}
            </span>
            </template>
            <span v-if="ageAtOffense !== undefined" class='pill pill--rounded' :class="ageAtOffense < 25 ? 'pill--outline-green' : 'pill--outline-black'">{{ageAtOffense}} at offense</span>
            <span v-if="count.outstandingPayment == true" class='pill pill--rounded pill--outline-black'>Surcharge</span>

        </div>
</template>
