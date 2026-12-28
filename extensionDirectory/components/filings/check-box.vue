<script>
/*
 * A box like the ones on the court's forms. Click it on screen; it prints the way it looks.
 * Boxes that share a v-model but have different values work like radio buttons, and clicking the
 * checked one clears it. A "fixed" box is always checked.
 */
export default {
  props: {
    modelValue: { type: [String, Boolean], default: '' },
    value: { type: [String, Boolean], default: true },
    fixed: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  computed: {
    checked() {
      return this.fixed || this.modelValue === this.value;
    },
  },
  methods: {
    toggle() {
      if (!this.fixed) this.$emit('update:modelValue', this.checked ? '' : this.value);
    },
  },
};
</script>

<template>
  <span
    class="check-box"
    :class="{ 'check-box--fixed': fixed }"
    role="checkbox"
    :aria-checked="checked"
    :aria-disabled="fixed"
    :tabindex="fixed ? -1 : 0"
    @click="toggle"
    @keydown.space.prevent="toggle"
    ><span class="check-box__mark">{{ checked ? 'X' : '' }}</span
    ><span class="check-box__label"><slot></slot></span
  ></span>
</template>
