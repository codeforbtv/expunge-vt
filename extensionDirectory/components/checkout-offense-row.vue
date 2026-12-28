<script>
import { isStipulated } from '../filing-types.mjs';
import { caseNumber, dateFormatSimple } from '../utils';

export default {
  methods: {
    caseNumber,
    dateFormatSimple,
    isStipulated,
  },
  props: ["filing"],
};
</script>

<template>
<tr class="count-row">
    <td>
      <span v-if='isStipulated(filing.filingType)'><i class='fas fa-handshake'></i>&nbsp;</span>

      {{filing.description}}
    
      <div class='date-list'>
          <div class= 'label pill pill--rounded pill--outline-black'>Offense: {{dateFormatSimple(filing.allegedOffenseDate)}}</div>
          
          <div class= 'label pill pill--rounded pill--outline-black'>Arrest: {{dateFormatSimple(filing.arrestCitationDate)}}</div>
          
          <div class= 'label pill pill--rounded pill--outline-black'>Disposed: {{dateFormatSimple(filing.dispositionDate)}}</div>
          
      </div>
    </td>
    <td>{{filing.offenseDisposition}}</td>
    <td>{{caseNumber(filing)}}</td>
  </tr>
</template>
