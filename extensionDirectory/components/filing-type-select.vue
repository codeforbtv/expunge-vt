<script>
import { menuGroups } from '../filing-types.mjs';

/* The menu for choosing what to file for a count. Used in the popup and on the edit page. */
export default {
  props: {
    modelValue: { type: String, default: '' },
    allowPriorLaw: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  computed: {
    choice: {
      get() {
        return this.modelValue;
      },
      set(value) {
        this.$emit('update:modelValue', value);
      },
    },
    groups() {
      return menuGroups(this.allowPriorLaw, this.modelValue);
    },
  },
};
</script>

<template>
  <select v-model="choice" class="form-control petitionSelect selectpicker">
    <option value="X">No Filing</option>
    <optgroup v-for="group in groups" :key="group.heading" :label="group.heading">
      <option v-for="option in group.options" :key="option.code" :value="option.code">
        {{ option.label }}
      </option>
    </optgroup>
  </select>
</template>
